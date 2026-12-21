# GRIDWATCH GH Frontend

## Project Name and Project Overview
**Project Name:** GRIDWATCH GH (Community Power Outage Log & Backup Planner)

**Project Overview:** GRIDWATCH GH is a simple web app that helps people in Ghana share and check power updates in their area. A user can register, log in, and save their neighborhood and backup power setup (Inverter, Solar, Power bank, None, or Other). Logged-in users can post outage reports with area/neighborhood, status (Power On, Outage, Low Voltage / Fluctuating), estimated duration/notes, and timestamp. Users can search and filter reports by area, status, and recency, confirm/upvote recent reports in their area, read and bookmark safety/energy-saving tips, and view a summary of recent reports for a chosen area. Admin users can verify or delete false/spam reports, publish/edit/delete official safety advisories, and view basic platform metrics.

## Deployment Link (Frontend and Backend)
- Frontend (GitHub Pages): https://boredcreator124.github.io/gridwatch-gh-frontend/
- Backend (GitHub Pages): https://boredcreator124.github.io/gridwatch-gh-backend/
- Backend (Render): https://gridwatch-gh-backend-1-bb0s.onrender.com

## Login Details
- **Admin:** Username/Email: `admin@gridwatch.gh` (or `gridwatch_admin`) | Password: `DcU72Kq..PZ4ghJ`
- **Test User (example):** Username: `testuser` | Password: ` password123` (you can also create your own account on the Register page)

## Feature Checklist (with ✅ or ❌ for each requirement)
- ✅ User registration and login
- ✅ Users can request a password reset for administrator review and change a password while signed in
- ✅ Users receive inline password-action feedback, and admins see dashboard notifications for pending reset requests
- ✅ User can set city/suburb/neighborhood and preferred backup setup (Inverter, Solar, Power bank, None, Other)
- ✅ User can edit profile details (name, area, backup setup)
- ✅ User can post live power status reports
- ✅ Report includes area/neighborhood, status (Power On, Outage, Low Voltage / Fluctuating), estimated duration/notes, and timestamp
- ✅ Search and filter reports by area, status, and recency
- ✅ Users can confirm/upvote recent reports in their area
- ✅ Safety & Energy-Saving Tips section included
- ✅ Users can filter/search tips and bookmark helpful guides
- ✅ Users can view a summary of recent reports for their chosen area
- ✅ Admin actions are restricted to admin role
- ✅ Admin can verify or delete false/spam outage reports
- ✅ Admin can publish, edit, and delete official safety advisories
- ✅ Admin can view basic platform metrics (total reports, active outage areas, registered users)

## Installation Instructions (How to Run Locally)
1. Clone or download this frontend repository.
2. Make sure the backend is running locally first (from the backend repo).
   - In the backend folder, create a `.env` file, run `npm install`, then run `npm start`.
   - Backend should run on `http://127.0.0.1:3001`.
3. Check the frontend API URL in `js/config.js`:
   ```js
   window.GRIDWATCH_API_URL = window.GRIDWATCH_API_URL || "http://127.0.0.1:3001/api";
   ```
4. Open the frontend using a local server (do not open with `file://`).
   - VS Code option: right-click `index.html` and choose **Open with Live Server**.
   - Terminal option: run `npx serve .` in the frontend folder.
5. Open the local URL shown (for example `http://localhost:3000` or the Live Server URL).
6. Register a new user, or log in with the admin details above.

## AI Accountability & Attribution Log
| AI Tool | Task | What I Modified/Verified Myself |
|---|---|---|
| GitHub Copilot (VS Code) | Helped with debugging and testing frontend JavaScript and page connections. | I tested login/register, profile update, report posting, filters, confirm/upvote, tips bookmark, and admin actions to make sure they worked with the backend API. |
| GitHub Copilot (VS Code) | Helped fix small UI issues and simplify code. | I reviewed the code changes, edited the HTML/CSS/JS where needed, and checked the pages in the browser for normal user and admin flows. |

**Reflection (2-3 sentences):** I learned how to connect a simple frontend to an PostgreSQL backend using fetch requests and how to show different views for users and admins. One bug I fixed was the login session not updating properly after sign-in, which made the page still look logged out. I fixed the session handling in the frontend JavaScript and tested login, logout, profile updates, and admin access again.
