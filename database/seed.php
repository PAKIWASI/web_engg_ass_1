<?php
// Creates the tables and fills them with the sample data.
// Run it from the project folder:  php database/seed.php
// Running it again resets the database.

require __DIR__ . "/../includes/helpers.php";
require __DIR__ . "/../includes/db.php";

$pdo = get_db(true);

// Create the empty tables from schema.sql
$pdo->exec(file_get_contents(__DIR__ . "/schema.sql"));

// date/time string for "h hours ago"
function hours_ago($h) {
  return gmdate("Y-m-d\TH:i:s\Z", time() - $h * 60 * 60);
}

// Every sample user gets this password (demo only!).
$hash = password_hash("helpdesk123", PASSWORD_DEFAULT);

// Users: id, name, email, role
$users = [
  [1, "Wasi Ullah",      "wasi@nust.edu.pk",    "Technician"],
  [4, "Ayesha Khan",     "ayesha@nust.edu.pk",  "Requester"],
  [5, "Bilal Ahmed",     "bilal@nust.edu.pk",   "Requester"],
  [6, "Dr. Nadia Iqbal", "nadia@nust.edu.pk",   "Requester"],
  [7, "Usman Tariq",     "usman@nust.edu.pk",   "Requester"],
  [8, "Fatima Zahra",    "fatima@nust.edu.pk",  "Requester"],
  [9, "Hamza Ali",       "hamza@nust.edu.pk",   "Requester"]
];

// Tickets: id, title, description, requester id, category, priority,
//          assignee id (or null), status, hours ago it was created
$tickets = [
  [101, "Campus Wi-Fi drops every hour", "Library floor 2 loses connection roughly hourly.",
    4, "Network", "High", 1, "In Progress", 50],
  [102, "Cannot log in to student portal", "Password reset email never arrives.",
    5, "Account/Access", "Urgent", null, "Open", 2],
  [103, "Projector in Room B14 has no signal", "HDMI input shows nothing, tried two laptops.",
    6, "Hardware", "Medium", 1, "Resolved", 72],
  [104, "Install MATLAB on lab PCs", "Need MATLAB 2025 on lab 3 machines for next week.",
    7, "Software", "Low", 1, "Assigned", 26],
  [105, "Shared mailbox not syncing", "Admissions mailbox stopped updating on phones.",
    8, "Email", "Urgent", null, "Open", 1],
  [106, "Printer jams on 3rd floor", "Paper jam every few pages since Monday.",
    9, "Hardware", "Low", 1, "Closed", 120]
];

// Comments: ticket id, author id, text, hours ago
$comments = [
  [101, 1, "Access point firmware is outdated. Updating tonight.", 20],
  [101, 4, "Thanks, still happening this morning.", 5],
  [103, 1, "Replaced the HDMI cable. Please confirm it works.", 10],
  [106, 9, "Works now, thank you.", 80]
];

// History: ticket id, status, who did it (user id), hours ago
$history = [
  [101, "Open", 4, 50], [101, "Assigned", 1, 46], [101, "In Progress", 1, 20],
  [102, "Open", 5, 2],
  [103, "Open", 6, 72], [103, "Assigned", 1, 70], [103, "In Progress", 1, 30], [103, "Resolved", 1, 10],
  [104, "Open", 7, 26], [104, "Assigned", 1, 24],
  [105, "Open", 8, 1],
  [106, "Open", 9, 120], [106, "Assigned", 1, 118], [106, "In Progress", 1, 100],
  [106, "Resolved", 1, 90], [106, "Closed", 9, 80]
];

$pdo->beginTransaction();

$stmt = $pdo->prepare("INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)");
foreach ($users as $u) {
  $stmt->execute([$u[0], $u[1], $u[2], $hash, $u[3]]);
}

$stmt = $pdo->prepare(
  "INSERT INTO tickets (id, title, description, requester_id, category, priority, assignee_id, status, created) " .
  "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
);
foreach ($tickets as $t) {
  $stmt->execute([$t[0], $t[1], $t[2], $t[3], $t[4], $t[5], $t[6], $t[7], hours_ago($t[8])]);
}

$stmt = $pdo->prepare("INSERT INTO comments (ticket_id, author_id, text, created) VALUES (?, ?, ?, ?)");
foreach ($comments as $c) {
  $stmt->execute([$c[0], $c[1], $c[2], hours_ago($c[3])]);
}

$stmt = $pdo->prepare("INSERT INTO history (ticket_id, status, by_id, created) VALUES (?, ?, ?, ?)");
foreach ($history as $h) {
  $stmt->execute([$h[0], $h[1], $h[2], hours_ago($h[3])]);
}

$pdo->commit();

echo "Database ready: " . count($users) . " users, " . count($tickets) . " tickets, ";
echo count($comments) . " comments, " . count($history) . " history lines.\n";
echo "Log in with any email above and the password: helpdesk123\n";
