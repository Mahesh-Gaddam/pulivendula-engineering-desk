# Render Free Deployment Steps

Use this for a free online demo link that can be opened outside Wi-Fi.

## 1. Create GitHub Repository

1. Go to https://github.com
2. Create a new repository, for example:
   `pulivendula-engineering-desk`
3. Upload these project files:
   - `index.html`
   - `styles.css`
   - `app.js`
   - `server.js`
   - `package.json`

## 2. Create Render Account

1. Go to https://render.com
2. Sign up or log in.
3. Connect your GitHub account.

## 3. Create Web Service

1. Click `New +`
2. Select `Web Service`
3. Choose the GitHub repository.
4. Use these settings:

| Setting | Value |
| --- | --- |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Instance Type | Free |

Render automatically provides the `PORT` value. The app already supports it.

## 4. Deploy

1. Click `Create Web Service`.
2. Wait for deployment to finish.
3. Render will give a public link like:
   `https://pulivendula-engineering-desk.onrender.com`

Share that link with Assistants, JEs, AEs, and higher authorities.

## Important Free-Tier Notes

- The free service may sleep when unused.
- First opening after sleep can be slow.
- The current demo database uses a local JSON file. On free hosting, data may reset after redeploys or restarts.
- For official permanent use, connect a real database such as Supabase/PostgreSQL and secure file storage for photos/videos.

## Recommended Next Upgrade

Before using it officially, add:

- Password login
- User roles for Assistant, JE, AE, DEE, Commissioner
- Permanent database
- Secure media upload storage
- Daily backups
- HTTPS custom domain
- SMS/WhatsApp/email notifications
