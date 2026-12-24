# IT Helpdesk Ticket Tracker — CS344 Web Engineering

**Name:** Wasi Ullah  
**CMS ID:** 517525  
**Section:** SE-15-B  
**Assigned Idea:** #33 IT Helpdesk Ticket Tracker  
**Assigned Rule:** A ticket must be assigned before it moves on, statuses only move forward (`Open → Assigned → In Progress → Resolved → Closed`), and closed tickets cannot be reopened or reassigned.

---

## Repository Structure (One Branch per Assignment)

This default `master` branch serves as the repository index. Each assignment variant lives in its own dedicated branch with its own code, tests, screenshots, and full `README.md`:

| Assignment | Branch | Stack | Hosting & Live Site |
|---|---|---|---|
| **Assignment 1** | [`assignment-1`](https://github.com/PAKIWASI/web_engg_ass_1/tree/assignment-1) | HTML, CSS, Vanilla JavaScript (client-side only) | **GitHub Pages** — [Live App](https://pakiwasi.github.io/web_engg_ass_1/) |
| **Assignment 2** | [`assignment-2`](https://github.com/PAKIWASI/web_engg_ass_1/tree/assignment-2) | PHP 8, SQLite, Sessions, CSRF, Fetch JSON API | **alwaysdata** (PHP 8 + SQLite) — *deploying soon* |
| **Assignment 3** | [`assignment-3`](https://github.com/PAKIWASI/web_engg_ass_1/tree/assignment-3) | Full-Stack MERN (React + Vite, Express, MongoDB, JWT) | **Netlify + alwaysdata + MongoDB Atlas** — *deploying soon* |

---

## Progression Across Assignments

1. **[`assignment-1`](https://github.com/PAKIWASI/web_engg_ass_1/tree/assignment-1) — Client-Side Prototype**
   - Semantic HTML, responsive mobile-first dark CSS Grid/Flexbox layout, in-memory ticket data, browser validation, search/filter, status progress bar, comments, and a simulated Requester/Technician toggle.
   - Deployed directly from the `assignment-1` branch to [GitHub Pages](https://pakiwasi.github.io/web_engg_ass_1/).

2. **[`assignment-2`](https://github.com/PAKIWASI/web_engg_ass_1/tree/assignment-2) — Server-Side Persistence (PHP + SQLite)**
   - Adds real password-hashed login (`password_hash`/`password_verify`), PHP sessions, CSRF tokens, PDO prepared statements, server-side validation, role/owner authorization, SQLite `CHECK` constraints, `fetch`-based JSON APIs, and 36 automated PHP integration tests (`tests/run_tests.php`).
   - Hosted as a standalone PHP 8 + SQLite site on alwaysdata (`public/` as web root).

3. **[`assignment-3`](https://github.com/PAKIWASI/web_engg_ass_1/tree/assignment-3) — Full-Stack MERN Rebuild**
   - Rebuilt with React + Vite (`client/`) and Express + Mongoose/MongoDB (`server/`), featuring JWT `HttpOnly` cookie auth, self-registration, ticket sorting, 14 automated Node + Supertest API tests, and an **Analytics & Technician Workload Dashboard**.
   - Configured for **Netlify** (`client/netlify.toml` proxying `/api/*`) + **alwaysdata** (`server/src/server.js`) + **MongoDB Atlas**.

---

## Cloning a Specific Assignment

```bash
# Assignment 1 (Static HTML/CSS/JS)
git clone -b assignment-1 https://github.com/PAKIWASI/web_engg_ass_1.git

# Assignment 2 (PHP 8 + SQLite)
git clone -b assignment-2 https://github.com/PAKIWASI/web_engg_ass_1.git

# Assignment 3 (Full-Stack MERN)
git clone -b assignment-3 https://github.com/PAKIWASI/web_engg_ass_1.git
```

Open each branch's `README.md` for full setup, demo accounts, API documentation, tests, screenshots, and deployment instructions.
