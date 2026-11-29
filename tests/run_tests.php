<?php
// Automated tests for the helpdesk server.
// Run from the project folder:  php tests/run_tests.php
//
// It starts its own PHP server on port 8099 with a temporary database,
// so your real database is never touched. Then it sends real HTTP
// requests, like a browser would, and checks the answers.

$root = dirname(__DIR__);
$port = 8099;
$base = "http://127.0.0.1:" . $port;
$dbFile = sys_get_temp_dir() . "/helpdesk-test.sqlite";

// Use a separate database for the tests.
putenv("HELPDESK_DB=" . $dbFile);
if (file_exists($dbFile)) unlink($dbFile);
exec(escapeshellarg(PHP_BINARY) . " " . escapeshellarg($root . "/database/seed.php") . " > /dev/null 2>&1");

// Start the server in the background.
$command = escapeshellarg(PHP_BINARY) . " -S 127.0.0.1:" . $port . " -t " . escapeshellarg($root . "/public");
$server = proc_open($command, [1 => ["file", "/dev/null", "w"], 2 => ["file", "/dev/null", "w"]], $pipes);

// Wait until the server answers.
$ready = false;
for ($i = 0; $i < 50; $i++) {
  $socket = @fsockopen("127.0.0.1", $port);
  if ($socket) {
    fclose($socket);
    $ready = true;
    break;
  }
  usleep(100000);
}

if ($ready === false) {
  echo "Could not start the test server on port " . $port . ".\n";
  exit(1);
}


// Helpers

$passed = 0;
$failed = 0;

// Print PASS or FAIL for one check.
function check($name, $condition, $detail = "") {
  global $passed, $failed;

  if ($condition) {
    $passed = $passed + 1;
    echo "  PASS  " . $name . "\n";
  } else {
    $failed = $failed + 1;
    echo "  FAIL  " . $name . ($detail !== "" ? "  (" . $detail . ")" : "") . "\n";
  }
}

// Send one HTTP request. $session holds the cookie and the CSRF token.
// Returns [status code, response text, decoded JSON or null].
function send($method, $path, $session, $body = null, $sendToken = true) {
  global $base;

  $headers = "Accept: application/json\r\n";
  $content = "";

  if ($session["cookie"] !== "") {
    $headers .= "Cookie: " . $session["cookie"] . "\r\n";
  }
  if ($body !== null) {
    $headers .= "Content-Type: application/json\r\n";
    $content = json_encode($body);
  }
  if ($method !== "GET" && $sendToken) {
    $headers .= "X-CSRF-Token: " . $session["token"] . "\r\n";
  }

  $context = stream_context_create(["http" => [
    "method" => $method,
    "header" => $headers,
    "content" => $content,
    "ignore_errors" => true,
    "follow_location" => 0
  ]]);

  $text = file_get_contents($base . $path, false, $context);
  $status = (int) substr($http_response_header[0], 9, 3);

  return [$status, $text, json_decode((string) $text, true)];
}

// Pick the PHPSESSID cookie out of the response headers.
function find_cookie($headers) {
  foreach ($headers as $line) {
    if (stripos($line, "Set-Cookie: PHPSESSID=") === 0) {
      return explode(";", substr($line, 12))[0];
    }
  }
  return "";
}

// Log in through the real login form. Returns a session array.
function log_in_as($email, $password) {
  global $base;

  // Open the login page to get a cookie and the hidden CSRF token.
  $page = file_get_contents($base . "/login.php");
  $cookie = find_cookie($http_response_header);
  preg_match('/name="csrf_token" value="([^"]+)"/', $page, $found);

  $context = stream_context_create(["http" => [
    "method" => "POST",
    "header" => "Content-Type: application/x-www-form-urlencoded\r\nCookie: " . $cookie . "\r\n",
    "content" => http_build_query(["csrf_token" => $found[1], "email" => $email, "password" => $password]),
    "ignore_errors" => true,
    "follow_location" => 0
  ]]);
  $result = file_get_contents($base . "/login.php", false, $context);
  $status = (int) substr($http_response_header[0], 9, 3);

  // A wrong password shows the form again instead of redirecting.
  if ($status !== 302) {
    return ["cookie" => $cookie, "token" => "", "ok" => false, "page" => $result];
  }

  // Login gives us a new session id, so use the new cookie.
  $cookie = find_cookie($http_response_header);

  // The app page contains the new CSRF token in a <meta> tag.
  $context = stream_context_create(["http" => ["header" => "Cookie: " . $cookie . "\r\n"]]);
  $page = file_get_contents($base . "/index.php", false, $context);
  preg_match('/name="csrf-token" content="([^"]+)"/', $page, $found);

  return ["cookie" => $cookie, "token" => $found[1], "ok" => true, "page" => $page];
}

// Read a value straight from the test database.
function db_value($sql, $params = []) {
  global $dbFile;
  $pdo = new PDO("sqlite:" . $dbFile);
  $stmt = $pdo->prepare($sql);
  $stmt->execute($params);
  return $stmt->fetchColumn();
}

$goodTicket = [
  "title" => "Keyboard keys are stuck",
  "category" => "Hardware",
  "priority" => "Medium",
  "description" => "Several keys on the lab keyboard do not respond."
];

$nobody = ["cookie" => "", "token" => ""];


// Tests

echo "\nLogin and sessions\n";

list($status) = send("GET", "/api/tickets.php", $nobody);
check("1. API refuses a visitor who is not logged in (401)", $status === 401, "got " . $status);

$bad = log_in_as("ayesha@nust.edu.pk", "wrong-password");
check("2. Wrong password does not log in", $bad["ok"] === false && strpos($bad["page"], "Wrong email or password.") !== false);

$ayesha = log_in_as("ayesha@nust.edu.pk", "helpdesk123");
check("3. Correct password logs in (302 to the app)", $ayesha["ok"] === true);

echo "\nRead (ownership)\n";

list($status, $text, $json) = send("GET", "/api/tickets.php", $ayesha);
check("4. Requester sees only their own tickets", $status === 200 && count($json["tickets"]) === 1 && $json["tickets"][0]["id"] === 101);

$tech = log_in_as("wasi@nust.edu.pk", "helpdesk123");
list($status, $text, $json) = send("GET", "/api/tickets.php", $tech);
check("5. Technician sees all tickets", count($json["tickets"]) === 6);

list($status, $text, $json) = send("GET", "/api/tickets.php?q=" . urlencode("' OR 1=1 --"), $tech);
check("6. SQL injection text in search is treated as plain text", $status === 200 && count($json["tickets"]) === 0);
check("   ...and the tickets table is still intact", (int) db_value("SELECT COUNT(*) FROM tickets") === 6);

echo "\nCreate (server validation)\n";

list($status, $text, $json) = send("POST", "/api/tickets.php", $ayesha, []);
check("7. Missing input is rejected (422)", $status === 422 && isset($json["errors"]["title"]) && isset($json["errors"]["description"]));

$spaces = $goodTicket;
$spaces["title"] = "          ";
list($status, $text, $json) = send("POST", "/api/tickets.php", $ayesha, $spaces);
check("8. Whitespace-only title is rejected (422)", $status === 422 && isset($json["errors"]["title"]));

$wrongCategory = $goodTicket;
$wrongCategory["category"] = "Coffee machine";
list($status, $text, $json) = send("POST", "/api/tickets.php", $ayesha, $wrongCategory);
check("9. Category that is not in the list is rejected (422)", $status === 422 && isset($json["errors"]["category"]));

list($status) = send("POST", "/api/tickets.php", $ayesha, $goodTicket, false);
check("10. Request without the CSRF token is blocked (403)", $status === 403, "got " . $status);

list($status, $text, $json) = send("POST", "/api/tickets.php", $ayesha, $goodTicket);
check("11. Valid ticket is created (201)", $status === 201 && $json["id"] > 106);
$newId = $json["id"];
check("    ...saved with the logged-in user as owner", (int) db_value("SELECT requester_id FROM tickets WHERE id = ?", [$newId]) === 4);

echo "\nUpdate\n";

$edit = $goodTicket;
$edit["action"] = "edit";
$edit["id"] = $newId;
$edit["title"] = "Keyboard keys are stuck (updated)";
$edit["priority"] = "High";
list($status, $text, $json) = send("PUT", "/api/tickets.php", $ayesha, $edit);
check("12. Owner can edit their Open ticket (200)", $status === 200);
check("    ...the database has the new title and priority",
  db_value("SELECT title FROM tickets WHERE id = ?", [$newId]) === "Keyboard keys are stuck (updated)"
  && db_value("SELECT priority FROM tickets WHERE id = ?", [$newId]) === "High");

$edit["title"] = "no";
list($status) = send("PUT", "/api/tickets.php", $ayesha, $edit);
check("13. Editing with an invalid title is rejected (422)", $status === 422);

list($status, $text, $json) = send("PUT", "/api/tickets.php", $tech, ["action" => "assign", "id" => $newId, "technician_id" => 1]);
check("14. Technician can assign a ticket (200)", $status === 200);
check("    ...status moved from Open to Assigned", db_value("SELECT status FROM tickets WHERE id = ?", [$newId]) === "Assigned");

list($status, $text, $json) = send("PUT", "/api/tickets.php", $tech, ["action" => "advance", "id" => $newId]);
check("15. Technician can move it to In Progress (200)", $status === 200 && db_value("SELECT status FROM tickets WHERE id = ?", [$newId]) === "In Progress");

echo "\nUnauthorized or invalid operations\n";

list($status) = send("DELETE", "/api/tickets.php", $ayesha, ["id" => 102]);
check("16. Requester cannot delete someone else's ticket (403)", $status === 403, "got " . $status);
check("    ...ticket 102 still exists", (int) db_value("SELECT COUNT(*) FROM tickets WHERE id = 102") === 1);

list($status) = send("PUT", "/api/tickets.php", $ayesha, ["action" => "assign", "id" => 101, "technician_id" => 1]);
check("17. Requester cannot assign a ticket (403)", $status === 403, "got " . $status);

list($status, $text, $json) = send("PUT", "/api/tickets.php", $tech, ["action" => "advance", "id" => 102]);
check("18. Cannot move an unassigned ticket forward (409)", $status === 409 && strpos($json["error"], "Assign a technician") !== false);

list($status, $text, $json) = send("PUT", "/api/tickets.php", $tech, ["action" => "assign", "id" => 106, "technician_id" => 1]);
check("19. Closed tickets cannot be reassigned (409)", $status === 409);

list($status, $text, $json) = send("PUT", "/api/tickets.php", $tech, ["action" => "advance", "id" => 106]);
check("20. Closed tickets cannot be reopened (409)", $status === 409);

list($status) = send("DELETE", "/api/tickets.php", $ayesha, ["id" => 101]);
check("21. Cannot delete a ticket that is already In Progress (409)", $status === 409, "got " . $status);

list($status) = send("GET", "/api/nothing.php", $ayesha);
check("22. Unknown endpoint gives 404", $status === 404);

echo "\nComments and delete\n";

list($status, $text, $json) = send("POST", "/api/comments.php", $ayesha, ["ticket_id" => 101, "text" => "   "]);
check("23. Empty comment is rejected (422)", $status === 422);

list($status) = send("POST", "/api/comments.php", $ayesha, ["ticket_id" => 102, "text" => "Hello"]);
check("24. Requester cannot comment on someone else's ticket (403)", $status === 403);

list($status) = send("POST", "/api/comments.php", $ayesha, ["ticket_id" => 101, "text" => "<b>Still broken</b>"]);
check("25. Owner can comment on their own ticket (201)", $status === 201);
list($status, $text, $json) = send("GET", "/api/tickets.php", $ayesha);
$lastText = "";
foreach ($json["tickets"] as $ticket) {
  if ($ticket["id"] === 101) {
    $lastText = end($ticket["comments"])["text"];
  }
}
check("    ...HTML is stored as plain text (the browser escapes it when drawing)", $lastText === "<b>Still broken</b>");

// Make a fresh Open ticket so we can delete it.
list($status, $text, $json) = send("POST", "/api/tickets.php", $ayesha, $goodTicket);
$deleteId = $json["id"];
list($status) = send("DELETE", "/api/tickets.php", $ayesha, ["id" => $deleteId]);
check("26. Owner can delete their own Open ticket (200)", $status === 200);
check("    ...it is gone from the database", (int) db_value("SELECT COUNT(*) FROM tickets WHERE id = ?", [$deleteId]) === 0);
check("    ...and its history lines were removed too", (int) db_value("SELECT COUNT(*) FROM history WHERE ticket_id = ?", [$deleteId]) === 0);

list($status) = send("DELETE", "/api/tickets.php", $ayesha, ["id" => $deleteId]);
check("27. Deleting it again gives 404", $status === 404);

echo "\nPage output\n";

// A ticket owner with HTML in their name must not break the page.
$pdo = new PDO("sqlite:" . $dbFile);
$pdo->prepare("UPDATE users SET name = ? WHERE id = 4")->execute(['<script>alert(1)</script>']);
$page = log_in_as("ayesha@nust.edu.pk", "helpdesk123")["page"];
check("28. User name is HTML-encoded in index.php", strpos($page, "<script>alert(1)</script>") === false && strpos($page, "&lt;script&gt;") !== false);


// Finish

proc_terminate($server);
proc_close($server);
@unlink($dbFile);

echo "\n" . $passed . " passed, " . $failed . " failed\n";
exit($failed > 0 ? 1 : 0);
