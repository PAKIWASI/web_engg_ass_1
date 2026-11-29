<?php
// JSON endpoint for comments.
//   POST api/comments.php   body: { "ticket_id": 101, "text": "..." }

require __DIR__ . "/../../includes/bootstrap.php";

set_exception_handler(function ($error) {
  error_log($error->getMessage());
  json_response(["error" => "Server error. Please try again."], 500);
});

$user = require_api_user();

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
  json_response(["error" => "Method not allowed."], 405);
}

require_csrf();
$data = read_json_body();

$ticket = find_ticket((int) ($data["ticket_id"] ?? 0));

if ($ticket === null) {
  json_response(["error" => "Ticket not found."], 404);
}

if (can_see_ticket($user, $ticket) === false) {
  json_response(["error" => "This is not your ticket."], 403);
}

$error = add_comment($ticket, $user, $data["text"] ?? "");

if ($error !== "") {
  json_response(["error" => $error], 422);
}

json_response(["message" => "Comment added to #" . $ticket["id"] . "."], 201);
