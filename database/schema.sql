-- Helpdesk database (SQLite)

DROP TABLE IF EXISTS history;
DROP TABLE IF EXISTS comments;
DROP TABLE IF EXISTS tickets;
DROP TABLE IF EXISTS users;

-- People who can log in. Passwords are stored as hashes, never as text.
CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('Requester', 'Technician'))
);

-- The main records. requester_id is the owner of the ticket.
CREATE TABLE tickets (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT NOT NULL,
  description  TEXT NOT NULL,
  requester_id INTEGER NOT NULL REFERENCES users(id),
  category     TEXT NOT NULL CHECK (category IN ('Network', 'Hardware', 'Software', 'Account/Access', 'Email')),
  priority     TEXT NOT NULL CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  assignee_id  INTEGER REFERENCES users(id),
  status       TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Assigned', 'In Progress', 'Resolved', 'Closed')),
  created      TEXT NOT NULL
);

-- Comments on a ticket. They are deleted together with their ticket.
CREATE TABLE comments (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id),
  text      TEXT NOT NULL,
  created   TEXT NOT NULL
);

-- One line for every status a ticket has been in.
CREATE TABLE history (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  status    TEXT NOT NULL,
  by_id     INTEGER NOT NULL REFERENCES users(id),
  created   TEXT NOT NULL
);

CREATE INDEX idx_tickets_requester ON tickets(requester_id);
CREATE INDEX idx_comments_ticket ON comments(ticket_id);
CREATE INDEX idx_history_ticket ON history(ticket_id);


