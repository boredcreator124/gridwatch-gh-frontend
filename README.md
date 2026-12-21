# GRIDWATCH GH Frontend

## Project Name
GRIDWATCH GH (Community Power Outage Log & Backup Planner)

## Project Overview
GRIDWATCH GH is a simple web app that helps people in Ghana share power updates in their area. Users can create an account, log in, and save their neighborhood and backup power setup. After logging in, users can post outage reports (area, status, duration/notes, and time), search/filter reports, confirm reports in their area, read and bookmark safety tips, and view a summary for a selected area. Admin users can also verify or delete reports, manage advisories, and see basic platform metrics.

## Deployment Links
- Frontend (GitHub Pages): `<ADD_GITHUB_PAGES_LINK_HERE>`
- Backend (Render): `<ADD_RENDER_BACKEND_LINK_HERE>`

## Login Details
Use an account you created on the Register page, or use the admin account set in the backend environment.

- Test User (example): Username: `testuser` | Password: `password123`
- Admin: Email/Username: `<ADMIN_EMAIL or gridwatch_admin>` | Password: `<ADMIN_PASSWORD set in backend .env/Render>`

Note: Do not publish real admin passwords in GitHub.

## Feature Checklist
- [x] User registration and login
- [x] User can set city/suburb/neighborhood and preferred backup setup (Inverter, Solar, Power bank, None, Other)
- [x] User can edit profile details (name, area, backup setup)
- [x] User can post live power status reports
- [x] Report includes area/neighborhood, status (Power On, Outage, Low Voltage / Fluctuating), estimated duration/notes, and timestamp
- [x] Users can search and filter reports by area, status, and recency
- [x] Users can confirm/upvote recent reports in their area
- [x] Safety & Energy-Saving Tips section is included
- [x] Users can filter/search tips and bookmark helpful tips
- [x] Users can view a summary of recent reports for their chosen area
- [x] Admin actions are restricted to admin role
- [x] Admin can verify or delete false/spam outage reports
- [x] Admin can publish, edit, and delete official safety advisories
- [x] Admin can view basic platform metrics (total reports, active outage areas, registered users)

## Installation Instructions (Run Locally)
1. Download or clone this frontend project.
2. Make sure the backend is running first (see backend README).
3. Open `js/config.js` and check the API URL:
   ```js
   window.GRIDWATCH_API_URL = window.GRIDWATCH_API_URL || "http://127.0.0.1:3001/api";
   ```
4. Open the frontend with a local server (do not use file://).
   - Option A (VS Code): Right-click `index.html` and use Live Server.
   - Option B (Node): run `npx serve .` in the frontend folder.
5. Open the local URL shown (for example `http://localhost:3000`).
6. Register a user or log in with the admin account.

## AI Accountability & Attribution Log
| AI Tool | What it was used for | What I changed/checked myself |
|---|---|---|
| GitHub Copilot (VS Code) | Helped with debugging and testing frontend JavaScript and page connections. | I checked the login flow, report form, filters, bookmark buttons, and admin page to make sure they worked with my backend. |
| GitHub Copilot (VS Code) | Helped simplify code and fix small UI/logic bugs. | I reviewed the code, edited the parts I needed, and tested the main pages in the browser. |

**Reflection (Personal):** I learned how to connect frontend pages to backend API routes using `fetch()` and how to show different pages for normal users and admins. One issue I fixed was the login session not updating properly after sign-in, so I adjusted the session handling and tested login, logout, profile update, and admin access again.
