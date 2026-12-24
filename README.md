# IT Helpdesk Ticket Tracker

**Assignment 2: Server-side persistence (PHP, SQLite, JSON, Fetch)**

**Name:** Wasi Ullah

**CMS:** 517525

**SECTION:** SE-15-B

**Assigned idea:** #33 IT Helpdesk Ticket Tracker

**Assigned rule:** A ticket must be assigned before it moves on, statuses only move forward, and closed tickets can't be reopened or reassigned. These rules are now enforced on the **server**, not only in the browser.

**Live app:** [Helpdesk Assignment 2 (alwaysdata PHP)](https://wasi.alwaysdata.net/helpdesk-a2/)

**GitHub repository:** [PAKIWASI/web_engg_ass_1](https://github.com/PAKIWASI/web_engg_ass_1)

Assignment 1 was a browser-only helpdesk. This version keeps the same problem, the same records (tickets, comments, status history) and the same dark look, and adds a PHP server with a SQLite database, real login, JSON endpoints and `fetch` calls from the browser.

## Run it locally

You need **PHP 8.x** (written for 8.5) with the `pdo_sqlite` and `mbstring` extensions. Most PHP installs have both. Check with:

```
php -v
php -m | grep -E "pdo_sqlite|mbstring"
```

Then, from this folder:

```
php database/seed.php
php -S localhost:8000 -t public
```

Open <http://localhost:8000> in a browser. Stop the server with `Ctrl+C`.

- `php database/seed.php` creates `database/helpdesk.sqlite` from `database/schema.sql` and adds the sample data. **Running it again resets the data.**
- `-t public` makes `public/` the web root, so the database and the PHP code in `includes/` can't be downloaded.
- On Windows with XAMPP, run the same commands in a terminal from the project folder (use the `php.exe` from XAMPP). If an extension is missing, remove the `;` before `extension=pdo_sqlite` and `extension=mbstring` in `php.ini`.

### Demo accounts

Every account uses the password `helpdesk123`.

| Role | Email | Sees |
|---|---|---|
| Requester | `ayesha@nust.edu.pk` | only her own tickets |
| Requester | `bilal@nust.edu.pk`, `nadia@nust.edu.pk`, `usman@nust.edu.pk`, `fatima@nust.edu.pk`, `hamza@nust.edu.pk` | only their own tickets |
| Technician | `wasi@nust.edu.pk`  | all tickets, can assign and move them |

### Run the tests

```
php tests/run_tests.php
```

The script starts its own server on port 8099 with a temporary database (your real data is not touched), sends real HTTP requests and prints PASS or FAIL for each check. It needs no extra libraries. Expected last line: `36 passed, 0 failed`.

### Deploying (alwaysdata PHP + SQLite)

GitHub Pages only hosts static files, so it cannot run PHP or SQLite. You can host the entire Assignment 2 app directly on **alwaysdata** as a single PHP 8 site (no Netlify needed):

```bash
git clone -b assignment-2 https://github.com/PAKIWASI/web_engg_ass_1.git helpdesk-a2
cd helpdesk-a2
php database/seed.php
chmod 775 database
chmod 664 database/helpdesk.sqlite
```

In the alwaysdata admin panel (**Web → Sites → Add a site**), set **Type = PHP** and **Root directory = `/home/<account>/helpdesk-a2/public`** so `includes/` and `database/` remain outside the web root. SQLite needs write permission on both `database/` and `database/helpdesk.sqlite` for its journal file.

## What changed from Assignment 1

| Assignment 1 (browser only) | Assignment 2 (server) |
|---|---|
| Data in a JavaScript array, lost on reload | Data in SQLite, saved between visits |
| "View as" radio buttons (anyone could flip them) | Real login with password hashes and a session |
| Name and email typed into the form | Taken from the logged-in account |
| Rules checked in JavaScript only | Rules checked in PHP (and the database has `CHECK` rules too) |
| Filters ran in the browser | Filters run on the server through the JSON endpoint |
| Everyone saw every ticket | Requesters see only their own tickets |

## Features

- **Create, read, update, delete:** report a ticket, list and filter tickets, edit your own ticket, delete your own ticket (both only while it is still *Open*), assign a ticket, move it one status forward and add comments.
- **JSON API called with `fetch` and `async/await`:** the page never reloads after the first load. See the table below.
- **Four states in the list:** *loading* ("Loading tickets..."), *success* (green message after an action), *empty* (no tickets, or no match for the filters) and *error* (server unreachable, with a "Try again" button).
- **Server validation:** title 5 to 80 characters, description 15 to 1000, category and priority must be from the fixed lists, comments 1 to 300. Text is trimmed first, so spaces alone don't count.
- **Security:** prepared statements for every query with user input, output encoding, session ownership and a CSRF token (details below).
- **Preference in browser storage:** the "Compact cards" checkbox is saved in `localStorage` (key `helpdesk-compact`). It is not sensitive. Nothing else is stored in the browser.
- **Summary chips, status progress bar, history and comments** from Assignment 1 are kept.

## JSON endpoints

Every endpoint needs a logged-in session. Requests that change data also need the header `X-CSRF-Token`.

| Method and URL | What it does | Success | Errors |
|---|---|---|---|
| `GET api/tickets.php?q=&category=&priority=&status=` | List tickets the user may see, plus summary counts | 200 | 401 |
| `POST api/tickets.php` | Create a ticket | 201 | 401, 403, 422 |
| `PUT api/tickets.php` with `"action":"edit"` | Edit your own Open ticket | 200 | 401, 403, 404, 409, 422 |
| `PUT api/tickets.php` with `"action":"assign"` | Technician assigns a ticket (`technician_id`) | 200 | 401, 403, 404, 409 |
| `PUT api/tickets.php` with `"action":"advance"` | Technician moves a ticket one status forward | 200 | 401, 403, 404, 409 |
| `DELETE api/tickets.php` with `{"id": 107}` | Delete your own Open ticket | 200 | 401, 403, 404, 409 |
| `POST api/comments.php` with `{"ticket_id": 101, "text": "..."}` | Add a comment | 201 | 401, 403, 404, 422 |

Error codes: **401** not logged in, **403** not allowed (wrong owner, wrong role, or bad CSRF token), **404** no such ticket, **409** breaks a status rule, **422** invalid input. Errors are always JSON like `{"error": "message"}`, and validation errors also include an `errors` object with one message per field.

## Security notes

- **SQL injection:** every query that uses user input is a PDO prepared statement with placeholders. The one dynamic query (the filters) only joins fixed text together; the values always go in as parameters.
- **XSS:** PHP pages use `e()` (`htmlspecialchars`) for anything printed. In the browser, `escapeHtml()` is used on everything that comes from the server before it goes into `innerHTML`. Screenshot 06 shows a ticket full of HTML tags displayed as plain text.
- **Sessions and ownership:** passwords are stored with `password_hash` and checked with `password_verify`. The session id is renewed at login. The cookie is `HttpOnly` and `SameSite=Lax`. The user is re-read from the database on every request. The server checks the owner or the role on every ticket action, so hiding a button in the page is never the only protection.
- **CSRF:** a random token is made for each session and put in a `<meta>` tag (and hidden fields for the login and logout forms). `fetch` sends it in the `X-CSRF-Token` header and the server compares it with `hash_equals`. The login page and the logout button are protected too.
- **Validation:** done in PHP. The browser's `required` and `minlength` only give early feedback. The database also has `CHECK` rules for category, priority, status and role.
- **Course scaffold:** no scaffold files were included with the assignment, so `includes/auth.php` is a small hand-written one (`start_session`, `csrf_token`, `csrf_is_valid`, `current_user`, `log_in`, `log_out`). It can be swapped for the course version without changing the pages.

## Tests

`php tests/run_tests.php` runs 28 numbered cases (36 checks). The main groups:

| Group | Examples |
|---|---|
| Invalid or missing input | empty body, whitespace-only title, category not in the list, empty comment (422) |
| Successful update | owner edits a ticket, technician assigns it and moves it forward, the database is checked afterwards |
| Unauthorized or invalid operations | no login (401), no CSRF token (403), requester deletes someone else's ticket (403), requester assigns (403), move an unassigned ticket (409), reopen or reassign a closed ticket (409), delete a non-Open ticket (409) |
| Security | SQL injection text in the search box, HTML in a user name |

## Design note

**User and problem.** A *requester* (student or staff member) reports an IT issue and can't see what is happening with it. A *technician* needs to see what is urgent and unassigned. Workflow: submit a ticket, assign it, move it through the statuses with comments, and the requester follows the progress.

**WDLC stages.** Plan (users and scope), Analyse (fields and status rules), Design (wireframe below), Build (HTML, CSS, JS, then PHP and SQLite), Test (browser checks at 375, 768 and 1280px plus the PHP test script), Deploy (a PHP host), Maintain (Assignment 3).

**Client versus server.** In the browser: drawing the page, quick form checks, the loading, empty and error states, and the compact preference. On the server: saving data, login, owner and technician authorization, validation, status rules and filtering.

**Wireframe**
![Wireframe](screenshots/00-wireframe.png)

**Responsive layout.** Unchanged from Assignment 1: mobile first with two breakpoints at 600px and 900px, CSS Grid for the page and cards, Flexbox for the top bar, filters and chips.

## Screenshots

All new screenshots are in `screenshots-a2/`. The Assignment 1 screenshots are still in `screenshots/`.

**Login**

| Login page | Wrong password |
|---|---|
| ![Login](screenshots-a2/01-login.png) | ![Login failed](screenshots-a2/02-login-failed.png) |

**Requester view**

![Requester view](screenshots-a2/03-requester-desktop-1280.png)

| Tablet (768px) | Mobile (375px) |
|---|---|
| ![Tablet](screenshots-a2/13-tablet-768.png) | ![Mobile](screenshots-a2/14-mobile-375.png) |

**The four states**

| Loading | Empty | Error (with Try again) |
|---|---|---|
| ![Loading](screenshots-a2/04-loading-state.png) | ![Empty](screenshots-a2/10-empty-state.png) | ![Error](screenshots-a2/11-error-state.png) |

**Create, update, persistence**

| Server validation error | Ticket created (HTML shown as text) |
|---|---|
| ![Invalid](screenshots-a2/05-invalid-form-server.png) | ![Created](screenshots-a2/06-ticket-created-xss-escaped.png) |

| After a page reload | Edit mode | Update saved |
|---|---|---|
| ![Reload](screenshots-a2/07-after-reload-persisted.png) | ![Edit](screenshots-a2/08-edit-mode.png) | ![Saved](screenshots-a2/09-update-success.png) |

**Technician view**

![Technician](screenshots-a2/15-technician-view.png)

| Blocked action (rule) | Assign works | Comment added |
|---|---|---|
| ![Blocked](screenshots-a2/16-blocked-action.png) | ![Assign](screenshots-a2/17-assign-success.png) | ![Comment](screenshots-a2/18-comment-added.png) |

**Browser storage preference**

![Compact](screenshots-a2/12-compact-preference.png)

**JSON endpoint, tests and database**

![JSON](screenshots-a2/19-json-endpoint.png)

![Tests](screenshots-a2/20-test-output.png)

![Unauthorized](screenshots-a2/21-unauthorized-and-invalid-requests.png)

![Database](screenshots-a2/22-seed-and-database-rows.png)

## Files
- `public/`: the web root
  - `index.php`: the main page (needs login)
  - `login.php`, `logout.php`: login form and logout
  - `api/tickets.php`, `api/comments.php`: the JSON endpoints
  - `styles.css`: layout, theme and breakpoints
  - `app.js`: `fetch` calls, rendering and events
- `includes/`: PHP code that is not public
  - `bootstrap.php`: loads the files below
  - `helpers.php`: lists, `e()`, JSON helpers
  - `db.php`: PDO connection
  - `auth.php`: login, session and CSRF
  - `tickets.php`: ticket logic and database queries
- `database/`: `schema.sql`, `seed.php` and the SQLite file (made by the seed, not committed)
- `tests/run_tests.php`: automated tests
- `screenshots/`: Assignment 1 screenshots and wireframe
- `screenshots-a2/`: Assignment 2 screenshots



