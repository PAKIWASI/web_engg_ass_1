# IT Helpdesk Ticket Tracker — Assignment 3 (Full-Stack MERN)

**Name:** Wasi Ullah  
**CMS:** 517525  
**Section:** SE-15-B  
**Assigned idea:** #33 IT Helpdesk Ticket Tracker  
**Assigned rule:** A ticket must be assigned before it moves on, statuses only move forward, and closed tickets cannot be reopened or reassigned. Enforced on the **Express/MongoDB server**.  
**Live app:** [Helpdesk Assignment 3 (Netlify + alwaysdata)](https://it-helpdesk-assignment.netlify.app)  
**GitHub repository:** [PAKIWASI/web_engg_ass_1](https://github.com/PAKIWASI/web_engg_ass_1)

---

## Continuity Across Assignments 1 → 2 → 3

- **Assignment 1:** Browser-only HTML/CSS/JS prototype (see branch `assignment-1`).
- **Assignment 2:** PHP + SQLite + session auth + CSRF + `fetch` JSON endpoints (see branch `assignment-2`).
- **Assignment 3 (this branch):** Full-stack **MongoDB + Express + React + Node.js** rebuild (`client/` + `server/`) with JWT auth, self-registration, sorting, and a new **Analytics & Technician Workload Dashboard**.

---

## How to Run Locally (No MongoDB Install Required!)

This server automatically uses **`mongodb-memory-server`** if `MONGODB_URI` is left blank in `.env` — it starts a real local MongoDB instance and persists data in `server/data/db/` (ignored by git). On first start, it automatically seeds the demo accounts and sample tickets.

### 1. Start the Express API (`server/`)

```bash
cd server
npm install
npm run dev
```

API runs at `http://localhost:5000`.  
Optional: copy `.env.example` to `.env` to configure a custom `PORT`, `JWT_SECRET`, or a MongoDB Atlas `MONGODB_URI`.

To reset the database back to the demo seed data at any time:

```bash
npm run seed
```

### 2. Start the React Frontend (`client/`)

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open **http://localhost:5173** in your browser. Vite proxies `/api` requests to `http://localhost:5000`.

### 3. Run the Automated Tests

```bash
cd server
npm test
```

Runs `node --test tests/api.test.js` with `supertest` against a fresh ephemeral MongoDB instance (does not touch your dev data).

---

## Deployment (Netlify + alwaysdata + MongoDB Atlas)

- **Database:** MongoDB Atlas connection string in `server/.env` (`MONGODB_URI`).
- **Backend (`server/` on alwaysdata):**
  - Clone branch `assignment-3`, run `npm install --omit=dev` inside `server/`, create `server/.env` (`NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`), and configure an alwaysdata **Node.js** site with working directory `server` and command `node src/server.js`.
  - `server/src/server.js` automatically listens on alwaysdata's `ALWAYSDATA_HTTPD_IP` / `ALWAYSDATA_HTTPD_PORT`.
- **Frontend (`client/` on Netlify):**
  - Import the repository on branch `assignment-3` with **Base directory** = `client` and **Publish directory** = `dist`.
  - Set the `API_URL` environment variable in Netlify to your alwaysdata URL (`https://<your-api-host>`).
  - `client/netlify.toml` builds Vite and runs `scripts/netlify-redirects.mjs` to proxy `/api/*` to alwaysdata, keeping the `HttpOnly` JWT cookie same-origin.

---

## Demo Accounts

All seeded accounts use the password **`helpdesk123`**:

| Role | Email | Access |
|---|---|---|
| Technician | `wasi@nust.edu.pk` | All tickets, assign, advance status, analytics |
| Technician | `sara@nust.edu.pk` | All tickets, assign, advance status, analytics |
| Requester | `ayesha@nust.edu.pk` | Own tickets only (`#101`) |
| Requester | `bilal@nust.edu.pk` | Own tickets only (`#102`) |
| Requester | `nadia@nust.edu.pk` | Own tickets only (`#103`) |
| Requester | `usman@nust.edu.pk` | Own tickets only (`#104`) |
| Requester | `fatima@nust.edu.pk` | Own tickets only (`#105`) |
| Requester | `hamza@nust.edu.pk` | Own tickets only (`#106`) |

You can also register a new Requester account using the **Register** tab on the login screen.

---

## PHP / SQLite → MongoDB Mapping

| SQLite Table (Assignment 2) | MongoDB Model (Assignment 3) | How It Is Stored |
|---|---|---|
| `users` | `users` collection | `name`, `email` (unique, lowercase), `passwordHash` (`bcrypt`), `role` (`Requester` \| `Technician`), `timestamps` |
| `tickets` | `tickets` collection | `ticketNumber` (unique), `title`, `description`, `requester` (`ObjectId` ref `User`), `category`, `priority`, `assignee` (`ObjectId` ref `User`, nullable), `status`, `timestamps` |
| `comments` | Embedded `tickets.comments[]` | `{ _id, author, authorName, text, createdAt }` — always read and deleted with its ticket |
| `history` | Embedded `tickets.history[]` | `{ status, by, byName, at }` — append-only status audit trail |

Embedding `comments` and `history` inside each `ticket` document avoids extra joins when loading ticket cards and guarantees they are deleted together with the ticket.

---

## REST API Endpoints

All `/api/tickets*` and `/api/users*` endpoints require authentication via the `HttpOnly` JWT cookie (`helpdesk_token`) or `Authorization: Bearer <token>` header.

| Method & Path | Access | Description | Status Codes |
|---|---|---|---|
| `GET /api/health` | Public | Server & MongoDB connection status | `200` |
| `POST /api/auth/register` | Public | Register a new `Requester` account | `201`, `409`, `422` |
| `POST /api/auth/login` | Public | Log in & issue JWT cookie + token | `200`, `401`, `422` |
| `POST /api/auth/logout` | Public | Clear auth cookie | `200` |
| `GET /api/auth/me` | Authenticated | Return current user | `200`, `401` |
| `GET /api/users/technicians` | Authenticated | List technicians for assignment dropdown | `200`, `401` |
| `GET /api/tickets?q=&category=&priority=&status=&sort=` | Authenticated | List visible tickets + summary counts | `200`, `401` |
| `GET /api/tickets/analytics` | Authenticated | **New:** counts by status/priority/category, avg resolution time, technician workload | `200`, `401` |
| `GET /api/tickets/:id` | Owner or Tech | Read a single ticket | `200`, `400`, `401`, `403`, `404` |
| `POST /api/tickets` | Authenticated | Create a ticket (`Open` + history entry) | `201`, `401`, `422` |
| `PATCH /api/tickets/:id` | Owner (Open only) | Edit own Open ticket | `200`, `400`, `401`, `403`, `404`, `409`, `422` |
| `DELETE /api/tickets/:id` | Owner (Open only) | Delete own Open ticket | `200`, `400`, `401`, `403`, `404`, `409` |
| `POST /api/tickets/:id/assign` | Technician | Assign technician (auto-moves `Open` → `Assigned`; blocked if `Closed`) | `200`, `400`, `401`, `403`, `404`, `409`, `422` |
| `POST /api/tickets/:id/advance` | Technician | Move one status forward (blocked if unassigned or `Closed`) | `200`, `400`, `401`, `403`, `404`, `409` |
| `POST /api/tickets/:id/comments` | Owner or Tech | Add a comment (1–300 chars) | `201`, `400`, `401`, `403`, `404`, `422` |

---

## New Feature Beyond Assignment 2

- **Analytics & Technician Workload Dashboard** (`Analytics` tab, powered by `GET /api/tickets/analytics`): horizontal bar charts for Status, Priority, and Category, average resolution time, and per-technician active/resolved workload table.
- **Self-Registration** (`Register` tab on the login screen): new users can create `Requester` accounts with server-side validation and duplicate-email checking.
- **Ticket Sorting:** sort tickets by newest, oldest, or highest priority.

---

## Security Notes

- Passwords hashed with `bcryptjs` (salt rounds: 10); `passwordHash` has `select: false` on the Mongoose schema.
- JWT stored in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production); secrets live in `.env` (gitignored).
- Security headers applied via `helmet`; CORS restricted to `CLIENT_ORIGIN`.
- Strict server-side validation and role/ownership checks on every protected route.
- React JSX escapes rendered content automatically to prevent XSS.
- Regex search inputs are escaped before matching.

---

## Screenshots

All Assignment 3 screenshots are stored in [`ss/`](ss/).

**Authentication**

| Sign in | Register | Invalid login (401) |
|---|---|---|
| ![Login](ss/09-login-screen.png) | ![Register](ss/10-register-tab.png) | ![Login failed](ss/11-login-failed.png) |

**Technician Dashboard & Ticket Workflow**

![Technician Desktop](ss/01-technician-desktop-1280.png)

| Comments & Status History | Compact Cards View | Validation Error (422) |
|---|---|---|
| ![Comments and History](ss/02-ticket-comments-history.png) | ![Compact Cards](ss/03-compact-cards.png) | ![Validation Error](ss/05-validation-error.png) |

**New Feature: Analytics & Technician Workload Dashboard**

![Analytics Dashboard](ss/06-analytics-dashboard.png)

**Responsive Layouts**

| Tablet (768px) | Mobile (375px) |
|---|---|
| ![Tablet 768px](ss/07-tablet-768.png) | ![Mobile 375px](ss/08-mobile-375.png) |

---

## AI Assistance Disclosure

Portions of the MERN scaffold, Express routes, React components, automated tests, and documentation were generated and refined with AI coding assistance (Antigravity) and verified locally.
