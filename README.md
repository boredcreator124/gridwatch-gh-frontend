# GRIDWATCH GH Frontend

## Project Name
GRIDWATCH GH (Community Power Outage Log & Backup Planner)

## Project Overview
A static HTML/CSS/JS frontend for GRIDWATCH GH. It lets users register/login, manage their neighborhood and backup setup, post and filter outage reports, confirm reports, view area summaries, read/bookmark safety tips, and gives admins tools to verify/delete reports, manage advisories, and view metrics.

## Deployment Link
- Frontend (GitHub Pages): `<YOUR_GITHUB_PAGES_URL>`
- Backend (Render): `<YOUR_RENDER_BACKEND_URL>`

## Login Details
- Admin:
  - Email: `<ADMIN_EMAIL>`
  - Password: `<ADMIN_PASSWORD>`
- Test user (or register a new one):
  - Username: `testuser`
  - Password: `password123`

## Feature Checklist
- [x] User registration and login
- [x] Set city/suburb/neighborhood and preferred backup setup
- [x] Edit profile details
- [x] Post live power status reports (area, status, estimated duration/notes, timestamp)
- [x] Search and filter by area, status, and recency
- [x] Confirm/upvote recent reports in an area
- [x] Safety & Energy-Saving Tips section with filter/search and bookmarks
- [x] Area summary view for chosen area
- [x] Admin verify/remove false or spam reports
- [x] Admin publish/edit official safety advisories
- [x] Admin metrics (total reports, active outage areas, registered users)

## Installation Instructions (Local)
1. Start the backend first (see `../gridwatch-gh-backend/README.md`) on `http://127.0.0.1:3001`.
2. Confirm API URL in `js/config.js`:
   ```js
   window.GRIDWATCH_API_URL = window.GRIDWATCH_API_URL || 'http://127.0.0.1:3001/api';
   ```
3. Serve the frontend (do not open via `file://` because fetch/CORS/cookies need HTTP):
   ```bash
   npx serve .
   ```
   or use VS Code Live Server.
4. Open the served URL (e.g. `http://localhost:3000`).

## Deployment (GitHub Pages)
1. Push this repo to GitHub.
2. In GitHub repo Settings → Pages, deploy from the `main` branch root.
3. Before deploying, set `js/config.js` to your Render backend URL:
   ```js
   window.GRIDWATCH_API_URL = 'https://<your-backend>.onrender.com/api';
   ```
4. Ensure backend `CORS_ORIGINS` includes your GitHub Pages origin.

## AI Accountability & Attribution Log
| AI Tool | Task | What I Modified/Verified |
|---|---|---|
| GitHub Copilot / ChatGPT (example) | UI wiring/debugging ideas for fetch and DOM rendering | Verified API contracts, fixed rendering/state issues, tested flows manually, and ensured escaping/UX behavior. |

**Reflection (2-3 sentences):** I tested the main user and admin flows end-to-end against the running API and confirmed report, tip, profile, and advisory actions persisted in PostgreSQL. I personally adjusted the frontend to use a deployable config-based API URL and fixed small UI issues found during testing. I understand and can explain the submitted code.
