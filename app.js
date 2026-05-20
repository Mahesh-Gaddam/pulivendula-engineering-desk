const categories = ["All", "Water Supply", "CC Roads", "Street Lighting", "UGD"];
const stages = ["Registered", "AE Review", "Assigned", "Work in Progress", "Resolved", "Feedback Closed"];

let complaints = [];
let selectedId = null;
let activeCategory = "All";

const board = document.querySelector("#complaintBoard");
const detailPanel = document.querySelector("#detailPanel");
const categoryNav = document.querySelector("#categoryNav");
const statusFilter = document.querySelector("#statusFilter");
const priorityFilter = document.querySelector("#priorityFilter");
const searchInput = document.querySelector("#searchInput");
const dialog = document.querySelector("#complaintDialog");
const form = document.querySelector("#complaintForm");
const roleSelect = document.querySelector("#roleSelect");
const userNameInput = document.querySelector("#userNameInput");

const api = {
  async list() {
    const response = await fetch("/api/complaints");
    return response.json();
  },
  async create(payload) {
    const response = await fetch("/api/complaints", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    return response.json();
  },
  async update(id, payload) {
    const response = await fetch(`/api/complaints/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    return response.json();
  },
};

function currentUser() {
  return {
    name: userNameInput.value.trim() || "Municipal User",
    role: roleSelect.value,
  };
}

function complaintById(id) {
  return complaints.find((complaint) => complaint.id === id);
}

function badgeClass(value) {
  if (value === "Emergency") return "red";
  if (value === "High" || value === "AE Review") return "amber";
  if (value === "Resolved" || value === "Feedback Closed") return "green";
  return "blue";
}

function formatBytes(size) {
  if (!size) return "Size not available";
  if (size < 1000000) return `${Math.round(size / 1000)} KB`;
  return `${(size / 1000000).toFixed(1)} MB`;
}

function visibleComplaints() {
  const term = searchInput.value.trim().toLowerCase();
  return complaints.filter((complaint) => {
    const status = stages[complaint.statusIndex];
    const matchesCategory = activeCategory === "All" || complaint.category === activeCategory;
    const matchesStatus = statusFilter.value === "All" || status === statusFilter.value;
    const matchesPriority = priorityFilter.value === "All" || complaint.priority === priorityFilter.value;
    const searchable = [
      complaint.id,
      complaint.category,
      complaint.ward,
      complaint.location,
      complaint.title,
      complaint.description,
      complaint.reportedBy,
    ]
      .join(" ")
      .toLowerCase();
    return matchesCategory && matchesStatus && matchesPriority && searchable.includes(term);
  });
}

function renderCategoryNav() {
  categoryNav.innerHTML = categories
    .map((category) => {
      const count = category === "All" ? complaints.length : complaints.filter((item) => item.category === category).length;
      return `<button class="${category === activeCategory ? "active" : ""}" data-category="${category}">
        <span>${category}</span><strong>${count}</strong>
      </button>`;
    })
    .join("");
}

function renderStatusOptions() {
  statusFilter.innerHTML = `<option value="All">All statuses</option>${stages.map((stage) => `<option>${stage}</option>`).join("")}`;
}

function renderSummary() {
  const pending = complaints.filter((item) => item.statusIndex <= 1).length;
  const progress = complaints.filter((item) => item.statusIndex >= 2 && item.statusIndex <= 3).length;
  const resolved = complaints.filter((item) => item.statusIndex >= 4).length;
  const ratings = complaints.map((item) => item.rating).filter(Boolean);
  const avg = ratings.length ? (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1) : "-";

  document.querySelector("#totalCount").textContent = complaints.length;
  document.querySelector("#pendingCount").textContent = pending;
  document.querySelector("#progressCount").textContent = progress;
  document.querySelector("#resolvedCount").textContent = resolved;
  document.querySelector("#avgRating").textContent = avg;
}

function renderBoard() {
  const items = visibleComplaints();
  board.innerHTML = items.length
    ? items
        .map((complaint) => {
          const status = stages[complaint.statusIndex];
          return `<article class="complaint-card ${complaint.id === selectedId ? "active" : ""}" data-id="${complaint.id}">
          <div>
            <h3>${complaint.title}</h3>
            <div class="card-meta">
              <span>${complaint.id}</span>
              <span>${complaint.category}</span>
              <span>${complaint.ward}</span>
              <span>${complaint.location}</span>
            </div>
          </div>
          <div>
            <span class="badge ${badgeClass(complaint.priority)}">${complaint.priority}</span>
            <span class="badge ${badgeClass(status)}">${status}</span>
          </div>
        </article>`;
        })
        .join("")
    : `<div class="empty-state"><h2>No matching complaints</h2><p>Change filters or register a new complaint.</p></div>`;
}

function renderDetail() {
  const complaint = complaintById(selectedId);
  const user = currentUser();
  const canUpdate = user.role === "ae" || user.role === "higher";
  if (!complaint) {
    detailPanel.innerHTML = `<div class="empty-state"><h2>Select a complaint</h2><p>Open a complaint to see tracking and AE controls.</p></div>`;
    return;
  }

  const status = stages[complaint.statusIndex];
  detailPanel.innerHTML = `
    <div class="detail-head">
      <div>
        <span class="badge ${badgeClass(status)}">${status}</span>
        <span class="badge ${badgeClass(complaint.priority)}">${complaint.priority}</span>
      </div>
      <h2>${complaint.title}</h2>
      <div class="card-meta">
        <span>${complaint.id}</span>
        <span>${complaint.category}</span>
        <span>${complaint.ward}</span>
        <span>${complaint.location}</span>
      </div>
    </div>

    <section class="detail-section">
      <h3>Problem Details</h3>
      <p>${complaint.description}</p>
      <div class="split-row">
        <label>AE Officer<input ${canUpdate ? "" : "disabled"} value="${complaint.aeOfficer}" data-field="aeOfficer" /></label>
        <label>Assigned Team<input ${canUpdate ? "" : "disabled"} value="${complaint.assignee}" data-field="assignee" /></label>
      </div>
      <div class="split-row">
        <label>Target Date<input ${canUpdate ? "" : "disabled"} type="date" value="${complaint.targetDate}" data-field="targetDate" /></label>
        <label>Status
          <select ${canUpdate ? "" : "disabled"} data-status>
            ${stages.map((stage, index) => `<option value="${index}" ${index === complaint.statusIndex ? "selected" : ""}>${stage}</option>`).join("")}
          </select>
        </label>
      </div>
      <label>AE Remarks<textarea ${canUpdate ? "" : "disabled"} rows="3" data-field="remarks">${complaint.remarks}</textarea></label>
    </section>

    <section class="detail-section">
      <h3>Real-Time Progress</h3>
      <div class="stage-list">
        ${stages
          .map(
            (stage, index) => `<div class="stage-item ${index <= complaint.statusIndex ? "done" : ""}">
              <span class="stage-dot"></span>
              <div><div class="stage-title">${stage}</div><div class="stage-date">${index <= complaint.statusIndex ? "Updated in workflow" : "Awaiting action"}</div></div>
            </div>`
          )
          .join("")}
      </div>
    </section>

    <section class="detail-section">
      <h3>Documents & Media</h3>
      <div class="attachment-list">
        ${
          complaint.attachments.length
            ? complaint.attachments
                .map(
                  (file) => `<div class="attachment">
                    <div class="attachment-thumb">${file.type?.startsWith("image") ? "IMG" : file.type?.startsWith("video") ? "VID" : "DOC"}</div>
                    <div><strong>${file.name}</strong><div class="attachment-meta">${file.type || "file"} - ${formatBytes(file.size)}</div></div>
                  </div>`
                )
                .join("")
            : `<div class="empty-list">No media uploaded yet.</div>`
        }
      </div>
    </section>

    <section class="detail-section">
      <h3>Notifications</h3>
      <div class="notification-list">
        ${complaint.notifications.map((note) => `<div class="notification">${note}</div>`).join("")}
      </div>
      <button class="secondary" id="notifyBtn" ${canUpdate ? "" : "disabled"}>Send Update Notice</button>
    </section>

    <section class="detail-section">
      <h3>Secure Official Chat</h3>
      <div class="chat-list">
        ${
          complaint.chat.length
            ? complaint.chat.map((msg) => `<div class="chat-message ${msg.official ? "official" : ""}"><strong>${msg.from}</strong>${msg.text}</div>`).join("")
            : `<div class="empty-list">No messages yet.</div>`
        }
      </div>
      <form class="chat-form" id="chatForm">
        <input name="message" required placeholder="Type an official update or clarification" />
        <button class="primary">Send</button>
      </form>
    </section>

    <section class="detail-section">
      <h3>Resolution Feedback</h3>
      <div class="rating" aria-label="Rate resolution">
        ${[1, 2, 3, 4, 5].map((rate) => `<button data-rating="${rate}" class="${complaint.rating === rate ? "active" : ""}">${rate}</button>`).join("")}
      </div>
    </section>
  `;
}

function renderAll() {
  renderCategoryNav();
  renderSummary();
  renderBoard();
  renderDetail();
}

async function refresh() {
  complaints = await api.list();
  if (!selectedId && complaints[0]) selectedId = complaints[0].id;
  if (selectedId && !complaintById(selectedId)) selectedId = complaints[0]?.id || null;
  renderAll();
}

async function patchComplaint(id, patch) {
  const user = currentUser();
  await api.update(id, { ...patch, actor: user.name, role: user.role });
  await refresh();
}

function createComplaintPayload(formData) {
  const attachments = Array.from(formData.getAll("attachments"))
    .filter((file) => file.name)
    .map((file) => ({ name: file.name, type: file.type, size: file.size }));

  return {
    category: formData.get("category"),
    ward: formData.get("ward"),
    location: formData.get("location"),
    priority: formData.get("priority"),
    title: formData.get("title"),
    description: formData.get("description"),
    reportedBy: formData.get("reportedBy"),
    contact: formData.get("contact"),
    attachments,
    actor: currentUser().name,
    role: currentUser().role,
  };
}

categoryNav.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-category]");
  if (!button) return;
  activeCategory = button.dataset.category;
  renderAll();
});

board.addEventListener("click", (event) => {
  const card = event.target.closest(".complaint-card");
  if (!card) return;
  selectedId = card.dataset.id;
  renderAll();
});

detailPanel.addEventListener("change", async (event) => {
  const target = event.target;
  if (!selectedId) return;
  if (target.matches("[data-field]")) {
    await patchComplaint(selectedId, { [target.dataset.field]: target.value });
  }
  if (target.matches("[data-status]")) {
    await patchComplaint(selectedId, { statusIndex: Number(target.value) });
  }
});

detailPanel.addEventListener("click", async (event) => {
  const ratingButton = event.target.closest("[data-rating]");
  const notifyButton = event.target.closest("#notifyBtn");
  if (!selectedId) return;

  if (ratingButton) {
    await patchComplaint(selectedId, { rating: Number(ratingButton.dataset.rating), statusIndex: 5 });
  }

  if (notifyButton) {
    await patchComplaint(selectedId, { notice: `Important update sent: ${stages[complaintById(selectedId).statusIndex]}.` });
  }
});

detailPanel.addEventListener("submit", async (event) => {
  if (event.target.id !== "chatForm") return;
  event.preventDefault();
  const message = new FormData(event.target).get("message").trim();
  if (!selectedId || !message) return;
  await patchComplaint(selectedId, { chatMessage: message });
});

[statusFilter, priorityFilter, searchInput].forEach((control) => {
  control.addEventListener("input", renderAll);
});

[roleSelect, userNameInput].forEach((control) => {
  control.addEventListener("input", renderAll);
});

document.querySelector("#newComplaintBtn").addEventListener("click", () => dialog.showModal());
document.querySelector("#cancelDialogBtn").addEventListener("click", () => dialog.close());
document.querySelector("#printBtn").addEventListener("click", () => window.print());

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const complaint = await api.create(createComplaintPayload(new FormData(form)));
  selectedId = complaint.id;
  activeCategory = "All";
  form.reset();
  dialog.close();
  await refresh();
});

renderStatusOptions();
refresh();
setInterval(refresh, 10000);
