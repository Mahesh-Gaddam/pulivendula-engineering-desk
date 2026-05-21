const http = require("http");
const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

const root = __dirname;
const dbPath = path.join(root, "complaints.db");
const port = Number(process.env.PORT || 4174);

const stages = ["Registered", "AE Review", "Assigned", "Work in Progress", "Resolved", "Feedback Closed"];

const seedComplaints = [
  {
    id: "PME-2026-001",
    category: "Water Supply",
    ward: "Ward 07",
    location: "Near Gandhi Circle",
    priority: "High",
    title: "Low pressure in morning water supply",
    description: "Residents reported very low pressure for the last three days. Valve inspection may be required.",
    reportedBy: "Assistant to Junior Engineer",
    contact: "9876543210",
    createdAt: "2026-05-20 09:15",
    statusIndex: 2,
    aeOfficer: "AE Water Supply",
    assignee: "Line Inspector Team A",
    targetDate: "2026-05-21",
    remarks: "Assigned for valve chamber inspection and leakage check.",
    rating: 0,
    attachments: [{ name: "valve-location-photo.jpg", type: "image/jpeg", size: 742000 }],
    notifications: ["Complaint accepted by AE Water Supply.", "Team A assigned for field inspection."],
    chat: [
      { from: "Complainant", text: "Pressure is lowest between 6 AM and 8 AM.", official: false },
      { from: "AE Water Supply", text: "Team will inspect the valve chamber before next supply cycle.", official: true },
    ],
  },
  {
    id: "PME-2026-002",
    category: "Street Lighting",
    ward: "Ward 14",
    location: "YSR Colony 3rd Line",
    priority: "Normal",
    title: "Three streetlights not glowing",
    description: "Pole numbers 14/33 to 14/35 are not working, causing poor visibility at night.",
    reportedBy: "Municipal Engineering Assistant",
    contact: "9876501122",
    createdAt: "2026-05-20 10:40",
    statusIndex: 3,
    aeOfficer: "AE Electrical",
    assignee: "Electrical Maintenance Crew",
    targetDate: "2026-05-20",
    remarks: "Materials issued. Crew is replacing damaged connectors.",
    rating: 0,
    attachments: [{ name: "streetlight-video.mp4", type: "video/mp4", size: 3100000 }],
    notifications: ["Complaint moved to work progress.", "Electrical crew acknowledged the site."],
    chat: [{ from: "AE Electrical", text: "Please confirm whether all three poles are on the same feeder.", official: true }],
  },
  {
    id: "PME-2026-003",
    category: "UGD",
    ward: "Ward 03",
    location: "RTC Bus Stand back road",
    priority: "Emergency",
    title: "UGD manhole overflow",
    description: "Overflow observed near the bus stand back road. Immediate desilting is needed to avoid public inconvenience.",
    reportedBy: "Assistant to Junior Engineer",
    contact: "9876512345",
    createdAt: "2026-05-20 11:05",
    statusIndex: 1,
    aeOfficer: "AE Sanitation/UGD",
    assignee: "Not assigned",
    targetDate: "2026-05-20",
    remarks: "Under AE review due to emergency priority.",
    rating: 0,
    attachments: [],
    notifications: ["Emergency complaint registered and marked for AE review."],
    chat: [],
  },
];

const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

// Initialize SQLite database
function initializeDb() {
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL"); // Enable write-ahead logging for reliability
  
  // Create table if it doesn't exist
  db.exec(`
    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL
    );
  `);
  
  // Seed database if empty
  const count = db.prepare("SELECT COUNT(*) as count FROM complaints").get().count;
  if (count === 0) {
    const insert = db.prepare("INSERT INTO complaints (id, data) VALUES (?, ?)");
    for (const complaint of seedComplaints) {
      insert.run(complaint.id, JSON.stringify(complaint));
    }
    console.log(`✓ Database seeded with ${seedComplaints.length} sample complaints`);
  }
  
  return db;
}

// Get database instance (lazy initialization)
let dbInstance = null;
function getDb() {
  if (!dbInstance) {
    dbInstance = initializeDb();
  }
  return dbInstance;
}

// Read all complaints from database
function readDb() {
  const db = getDb();
  const rows = db.prepare("SELECT data FROM complaints ORDER BY rowid DESC").all();
  return rows.map(row => JSON.parse(row.data));
}

// Write all complaints to database
function writeDb(complaints) {
  const db = getDb();
  db.exec("DELETE FROM complaints"); // Clear all
  const insert = db.prepare("INSERT INTO complaints (id, data) VALUES (?, ?)");
  for (const complaint of complaints) {
    insert.run(complaint.id, JSON.stringify(complaint));
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 2_000_000) reject(new Error("Request body too large"));
    });
    req.on("end", () => resolve(body ? JSON.parse(body) : {}));
    req.on("error", reject);
  });
}

function addAudit(complaint, actor, role, text) {
  const name = actor || "Municipal User";
  complaint.notifications.unshift(`${new Date().toLocaleString("en-IN")}: ${name} (${role || "user"}) - ${text}`);
}

function nextId(complaints) {
  const max = complaints.reduce((highest, item) => {
    const number = Number(String(item.id).split("-").pop());
    return Number.isFinite(number) ? Math.max(highest, number) : highest;
  }, 0);
  return `PME-2026-${String(max + 1).padStart(3, "0")}`;
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/complaints") {
    const complaints = readDb();
    sendJson(res, 200, complaints);
    return true;
  }

  if (req.method === "POST" && url.pathname === "/api/complaints") {
    const complaints = readDb();
    const payload = await readBody(req);
    const complaint = {
      id: nextId(complaints),
      category: payload.category,
      ward: payload.ward,
      location: payload.location,
      priority: payload.priority,
      title: payload.title,
      description: payload.description,
      reportedBy: payload.reportedBy,
      contact: payload.contact,
      createdAt: new Date().toLocaleString("en-IN"),
      statusIndex: 1,
      aeOfficer: "To be allotted by Engineering Section",
      assignee: "Not assigned",
      targetDate: new Date().toISOString().slice(0, 10),
      remarks: "Complaint submitted to AE for technical review.",
      rating: 0,
      attachments: payload.attachments || [],
      notifications: [],
      chat: [],
    };
    addAudit(complaint, payload.actor, payload.role, "Complaint registered and forwarded to AE review.");
    complaints.unshift(complaint);
    writeDb(complaints);
    sendJson(res, 201, complaint);
    return true;
  }

  const match = url.pathname.match(/^\/api\/complaints\/([^/]+)$/);
  if (req.method === "PATCH" && match) {
    const complaints = readDb();
    const complaint = complaints.find((item) => item.id === match[1]);
    if (!complaint) {
      sendJson(res, 404, { error: "Complaint not found" });
      return true;
    }

    const payload = await readBody(req);
    for (const field of ["aeOfficer", "assignee", "targetDate", "remarks", "rating"]) {
      if (Object.hasOwn(payload, field)) complaint[field] = payload[field];
    }
    if (Object.hasOwn(payload, "statusIndex")) {
      complaint.statusIndex = Math.max(0, Math.min(stages.length - 1, Number(payload.statusIndex)));
      addAudit(complaint, payload.actor, payload.role, `Status changed to ${stages[complaint.statusIndex]}.`);
    }
    if (payload.chatMessage) {
      complaint.chat.push({ from: payload.actor || "Municipal User", text: payload.chatMessage, official: payload.role !== "assistant" });
      addAudit(complaint, payload.actor, payload.role, "New secure chat message added.");
    }
    if (payload.notice) addAudit(complaint, payload.actor, payload.role, payload.notice);
    if (!payload.chatMessage && !payload.notice && !Object.hasOwn(payload, "statusIndex")) {
      addAudit(complaint, payload.actor, payload.role, "Complaint details updated.");
    }

    writeDb(complaints);
    sendJson(res, 200, complaint);
    return true;
  }

  return false;
}

async function serveStatic(req, res, url) {
  const requested = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const safePath = path.normalize(requested).replace(/^([/\\])+/, "");
  const filePath = path.join(root, safePath);
  if (!filePath.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  try {
    const data = fs.readFileSync(filePath);
    res.writeHead(200, { "content-type": mime[path.extname(filePath)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith("/api/") && (await handleApi(req, res, url))) return;
    await serveStatic(req, res, url);
  } catch (error) {
    sendJson(res, 500, { error: error.message });
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`✓ Pulivendula Engineering Desk running on http://0.0.0.0:${port}`);
  console.log(`✓ Database: ${dbPath}`);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("Shutting down gracefully...");
  if (dbInstance) {
    dbInstance.close();
  }
  server.close(() => {
    console.log("Server closed");
    process.exit(0);
  });
});
