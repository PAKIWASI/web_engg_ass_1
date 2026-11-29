<?php
// Small helpers used by every page and API file

// Fixed lists (the same ones the browser version used)
const CATEGORIES = ["Network", "Hardware", "Software", "Account/Access", "Email"];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const STATUSES = ["Open", "Assigned", "In Progress", "Resolved", "Closed"];

// Make user text safe before putting it into HTML.
function e($text) {
  return htmlspecialchars((string) $text, ENT_QUOTES, "UTF-8");
}

// Current date/time as a string like 2026-11-29T10:30:00Z
function now_iso() {
  return gmdate("Y-m-d\TH:i:s\Z");
}

// Send JSON and stop. $status is the HTTP status code (200, 404, ...).
function json_response($data, $status = 200) {
  http_response_code($status);

  // PHP's test server does not know the words for 422, so we send them.
  if ($status === 422) {
    header("HTTP/1.1 422 Unprocessable Entity", true, 422);
  }

  header("Content-Type: application/json; charset=utf-8");
  header("X-Content-Type-Options: nosniff");
  header("Cache-Control: no-store");
  echo json_encode($data);
  exit;
}

// Read the JSON the browser sent. Stops with a 400 error if it is not valid.
function read_json_body() {
  $text = file_get_contents("php://input");
  $data = json_decode($text, true);

  if (is_array($data) === false) {
    json_response(["error" => "Send valid JSON."], 400);
  }

  return $data;
}

// Turn any value into trimmed text ("" if it is not text).
function clean_text($value) {
  if (is_string($value) === false) {
    return "";
  }
  return trim($value);
}
