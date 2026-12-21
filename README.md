# GRIDWATCH GH Frontend

## Project Name
GRIDWATCH GH (Community Power Outage Log & Backup Planner)

## Project Overview
A static HTML/CSS/JS frontend for GRIDWATCH GH. It lets users register/login, manage their neighborhood and backup setup, post and filter outage reports, confirm reports, view area summaries, read/bookmark safety tips, and gives admins tools to verify/delete reports, manage advisories, and view metrics.

## JavaScript Files
- `js/config.js` stores the backend API URL.
- `js/main.js` contains all the page JavaScript (login, reports, tips, profile, and admin).

## Deployment Link
- Frontend (GitHub Pages): `<YOUR_GITHUB_PAGES_URL>`
- Backend (Render): `<YOUR_RENDER_BACKEND_URL>`

## Accounts and Login
- Standard users create an account from `register.html` and can log in with their username or email.
- Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the backend environment to seed the administrator account. The password must be at least 12 characters.
- The seeded administrator username is `gridwatch_admin`; sign in with that username or the configured admin email.
- Both account types use `login.html`. Successful administrator sign-in opens `admin.html`; standard users are sent to `profile.html`.
- Never put actual passwords, tokens, or database URLs in this README or commit them to Git. Use the backend `.env` for local secrets and the hosting provider's environment settings for deployment.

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
1. Start the backend first from `../gridwatch-gh-backend` with `npm install` and `npm start`. It listens on `http://127.0.0.1:3001` by default.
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

## AI Accountability & Attribution
An AI assistant using Copilot SDK in VS Code helped integrate frontend API calls, consolidate page scripts, implement role-based login redirects, and update this documentation.

## Verification
- JavaScript syntax checks and browser smoke checks passed for the report feed, area filter, tips, area summary, login redirects, and guest/admin access states.
- The backend health endpoint and public read APIs responded successfully. Unauthenticated login and admin-metrics requests were rejected.
- Successful login with real user/admin credentials and admin write actions should be tested privately with configured accounts. Do not publish credentials in this README.

**Reflection (write in your own words):** Describe what you learned, which parts you tested yourself, and how the role-based login and admin checks work.
