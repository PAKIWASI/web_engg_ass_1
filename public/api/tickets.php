<?php
// JSON endpoint for tickets.
//   GET    api/tickets.php            list tickets (optional filters in the URL)
//   POST   api/tickets.php            create a ticket
//   PUT    api/tickets.php            edit / assign / advance a ticket
//   DELETE api/tickets.php            delete a ticket

require __DIR__ . "/../../includes/bootstrap.php";

// If anything unexpected breaks, send a plain JSON error (no secrets).
set_exception_handler(function ($error) {
  error_log($error->getMessage());
  json_response(["error" => "Server error. Please try again."], 500);
});

$user = require_api_user();
$method = $_SERVER["REQUEST_METHOD"];

// Read: GET
if ($method === "GET") {
  $filters = [
    "search" => clean_text($_GET["q"] ?? ""),
    "category" => clean_text($_GET["category"] ?? ""),
    "priority" => clean_text($_GET["priority"] ?? ""),
    "status" => clean_text($_GET["status"] ?? "")
  ];

  json_response([
    "tickets" => get_tickets($user, $filters),
    "summary" => get_summary($user),
    "technicians" => $user["role"] === "Technician" ? get_technicians() : []
  ]);
}

// Everything below changes data, so it needs the CSRF token.
if ($method !== "POST" && $method !== "PUT" && $method !== "DELETE") {
  json_response(["error" => "Method not allowed."], 405);
}

require_csrf();
$data = read_json_body();

// Create: POST
if ($method === "POST") {
  $errors = validate_ticket($data);

  if (count($errors) > 0) {
    json_response(["error" => "Please fix the form.", "errors" => $errors], 422);
  }

  $id = create_ticket($user, $data);
  json_response(["message" => "Ticket #" . $id . " submitted.", "id" => $id], 201);
}

// Update and delete both work on an existing ticket.
$ticket = find_ticket((int) ($data["id"] ?? 0));

if ($ticket === null) {
  json_response(["error" => "Ticket not found."], 404);
}

if (can_see_ticket($user, $ticket) === false) {
  json_response(["error" => "This is not your ticket."], 403);
}

// Delete: DELETE
if ($method === "DELETE") {
  if ((int) $ticket["requester_id"] !== $user["id"]) {
    json_response(["error" => "Only the person who reported a ticket can delete it."], 403);
  }

  $error = delete_ticket($ticket);

  if ($error !== "") {
    json_response(["error" => $error], 409);
  }

  json_response(["message" => "Ticket #" . $ticket["id"] . " deleted."]);
}

// Update: PUT. The "action" says what to do.
$action = $data["action"] ?? "";

if ($action === "edit") {
  if ((int) $ticket["requester_id"] !== $user["id"]) {
    json_response(["error" => "Only the person who reported a ticket can edit it."], 403);
  }

  $errors = validate_ticket($data);

  if (count($errors) > 0) {
    json_response(["error" => "Please fix the form.", "errors" => $errors], 422);
  }

  $error = update_ticket($ticket, $data);

} else if ($action === "assign" || $action === "advance") {
  if ($user["role"] !== "Technician") {
    json_response(["error" => "Only technicians can do this."], 403);
  }

  if ($action === "assign") {
    $error = assign_ticket($ticket, (int) ($data["technician_id"] ?? 0), $user);
  } else {
    $error = move_to_next_status($ticket, $user);
  }

} else {
  json_response(["error" => "Unknown action."], 400);
}

if ($error !== "") {
  json_response(["error" => $error], 409);
}

json_response(["message" => "Ticket #" . $ticket["id"] . " updated."]);
