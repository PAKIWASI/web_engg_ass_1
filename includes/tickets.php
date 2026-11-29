<?php
// Ticket logic (no page code in this file).
// Functions that can fail return "" when it worked, or an error message.

// Check the fields of a ticket. Returns a list of errors (empty = all good).
function validate_ticket($data) {
  $errors = [];

  $title = clean_text($data["title"] ?? "");
  $description = clean_text($data["description"] ?? "");
  $category = $data["category"] ?? "";
  $priority = $data["priority"] ?? "";

  if (mb_strlen($title) < 5 || mb_strlen($title) > 80) {
    $errors["title"] = "Title must be 5 to 80 characters.";
  }

  if (mb_strlen($description) < 15 || mb_strlen($description) > 1000) {
    $errors["description"] = "Description must be 15 to 1000 characters.";
  }

  if (in_array($category, CATEGORIES, true) === false) {
    $errors["category"] = "Choose a category from the list.";
  }

  if (in_array($priority, PRIORITIES, true) === false) {
    $errors["priority"] = "Choose a priority from the list.";
  }

  return $errors;
}

// Find one ticket row. Returns null if there is no such ticket.
function find_ticket($id) {
  $stmt = get_db()->prepare("SELECT * FROM tickets WHERE id = :id");
  $stmt->execute([":id" => $id]);
  $ticket = $stmt->fetch();

  if ($ticket === false) {
    return null;
  }

  return $ticket;
}

// Technicians can see every ticket. Requesters only see their own.
function can_see_ticket($user, $ticket) {
  if ($user["role"] === "Technician") {
    return true;
  }
  return (int) $ticket["requester_id"] === $user["id"];
}

// Only the person who reported a ticket can edit or delete it,
// and only while it is still Open.
function can_change_ticket($user, $ticket) {
  return (int) $ticket["requester_id"] === $user["id"] && $ticket["status"] === "Open";
}

// Get the tickets this user may see, with the filters applied.
function get_tickets($user, $filters) {
  $where = [];
  $params = [];

  if ($user["role"] !== "Technician") {
    $where[] = "t.requester_id = :me";
    $params[":me"] = $user["id"];
  }
  if ($filters["category"] !== "") {
    $where[] = "t.category = :category";
    $params[":category"] = $filters["category"];
  }
  if ($filters["priority"] !== "") {
    $where[] = "t.priority = :priority";
    $params[":priority"] = $filters["priority"];
  }
  if ($filters["status"] !== "") {
    $where[] = "t.status = :status";
    $params[":status"] = $filters["status"];
  }
  if ($filters["search"] !== "") {
    $where[] = "(t.title LIKE :search OR t.description LIKE :search OR r.name LIKE :search)";
    $params[":search"] = "%" . $filters["search"] . "%";
  }

  // Only fixed text is joined into the SQL. User input always goes in $params.
  $sql =
    "SELECT t.*, r.name AS requester, r.email AS email, a.name AS assignee " .
    "FROM tickets t " .
    "JOIN users r ON r.id = t.requester_id " .
    "LEFT JOIN users a ON a.id = t.assignee_id";

  if (count($where) > 0) {
    $sql .= " WHERE " . implode(" AND ", $where);
  }

  $sql .= " ORDER BY t.created DESC, t.id DESC";

  $stmt = get_db()->prepare($sql);
  $stmt->execute($params);
  $rows = $stmt->fetchAll();

  $tickets = [];
  foreach ($rows as $row) {
    $tickets[] = build_ticket($row, $user);
  }

  return $tickets;
}

// Add the comments, history and permission flags to one ticket row.
function build_ticket($row, $user) {
  $pdo = get_db();
  $id = (int) $row["id"];

  $stmt = $pdo->prepare(
    "SELECT u.name AS author, c.text AS text, c.created AS time " .
    "FROM comments c JOIN users u ON u.id = c.author_id " .
    "WHERE c.ticket_id = :id ORDER BY c.created, c.id"
  );
  $stmt->execute([":id" => $id]);
  $comments = $stmt->fetchAll();

  $stmt = $pdo->prepare(
    "SELECT h.status AS status, h.created AS time, u.name AS \"by\" " .
    "FROM history h JOIN users u ON u.id = h.by_id " .
    "WHERE h.ticket_id = :id ORDER BY h.created, h.id"
  );
  $stmt->execute([":id" => $id]);
  $history = $stmt->fetchAll();

  return [
    "id" => $id,
    "title" => $row["title"],
    "description" => $row["description"],
    "requester" => $row["requester"],
    "email" => $row["email"],
    "category" => $row["category"],
    "priority" => $row["priority"],
    "assignee" => $row["assignee"] ?? "",
    "status" => $row["status"],
    "created" => $row["created"],
    "comments" => $comments,
    "history" => $history,
    // The server decides what the buttons may do.
    "can_change" => can_change_ticket($user, $row)
  ];
}

// Count the tickets for the summary chips (all tickets this user can see).
function get_summary($user) {
  $sql = "SELECT priority, status, assignee_id FROM tickets";
  $params = [];

  if ($user["role"] !== "Technician") {
    $sql .= " WHERE requester_id = :me";
    $params[":me"] = $user["id"];
  }

  $stmt = get_db()->prepare($sql);
  $stmt->execute($params);

  $summary = ["total" => 0, "active" => 0, "unassigned" => 0, "urgent_unassigned" => 0];

  foreach ($stmt->fetchAll() as $row) {
    $summary["total"] = $summary["total"] + 1;

    if ($row["status"] !== "Closed" && $row["status"] !== "Resolved") {
      $summary["active"] = $summary["active"] + 1;
    }
    if ($row["assignee_id"] === null) {
      $summary["unassigned"] = $summary["unassigned"] + 1;
    }
    if ($row["priority"] === "Urgent" && $row["assignee_id"] === null && $row["status"] !== "Closed") {
      $summary["urgent_unassigned"] = $summary["urgent_unassigned"] + 1;
    }
  }

  return $summary;
}

// The technicians, for the "Assign to..." list.
function get_technicians() {
  $stmt = get_db()->query("SELECT id, name FROM users WHERE role = 'Technician' ORDER BY name");
  return $stmt->fetchAll();
}

// Create a new ticket (and its first history line). Returns the new id.
function create_ticket($user, $data) {
  $pdo = get_db();
  $now = now_iso();

  $pdo->beginTransaction();

  $stmt = $pdo->prepare(
    "INSERT INTO tickets (title, description, requester_id, category, priority, status, created) " .
    "VALUES (:title, :description, :requester, :category, :priority, 'Open', :created)"
  );
  $stmt->execute([
    ":title" => clean_text($data["title"]),
    ":description" => clean_text($data["description"]),
    ":requester" => $user["id"],
    ":category" => $data["category"],
    ":priority" => $data["priority"],
    ":created" => $now
  ]);
  $id = (int) $pdo->lastInsertId();

  add_history($id, "Open", $user["id"]);

  $pdo->commit();
  return $id;
}

// Change the title, description, category and priority of a ticket.
function update_ticket($ticket, $data) {
  if ($ticket["status"] !== "Open") {
    return "Only tickets that are still Open can be edited.";
  }

  $stmt = get_db()->prepare(
    "UPDATE tickets SET title = :title, description = :description, " .
    "category = :category, priority = :priority WHERE id = :id"
  );
  $stmt->execute([
    ":title" => clean_text($data["title"]),
    ":description" => clean_text($data["description"]),
    ":category" => $data["category"],
    ":priority" => $data["priority"],
    ":id" => $ticket["id"]
  ]);

  return "";
}

// Delete a ticket. Its comments and history are removed with it.
function delete_ticket($ticket) {
  if ($ticket["status"] !== "Open") {
    return "Only tickets that are still Open can be deleted.";
  }

  $stmt = get_db()->prepare("DELETE FROM tickets WHERE id = :id");
  $stmt->execute([":id" => $ticket["id"]]);

  return "";
}

// Move a ticket one step forward. Returns "" when it worked.
function move_to_next_status($ticket, $user) {
  $index = array_search($ticket["status"], STATUSES, true);

  if ($index === count(STATUSES) - 1) {
    return "Closed tickets cannot be reopened.";
  }

  if ($ticket["status"] === "Open" && $ticket["assignee_id"] === null) {
    return "Assign a technician before moving this ticket.";
  }

  $newStatus = STATUSES[$index + 1];
  $pdo = get_db();

  $pdo->beginTransaction();

  $stmt = $pdo->prepare("UPDATE tickets SET status = :status WHERE id = :id");
  $stmt->execute([":status" => $newStatus, ":id" => $ticket["id"]]);
  add_history((int) $ticket["id"], $newStatus, $user["id"]);

  $pdo->commit();
  return "";
}

// Give a ticket to a technician. Returns "" when it worked.
function assign_ticket($ticket, $technicianId, $user) {
  if ($ticket["status"] === "Closed") {
    return "Closed tickets cannot be reassigned.";
  }

  // The id must belong to a real technician.
  $stmt = get_db()->prepare("SELECT id FROM users WHERE id = :id AND role = 'Technician'");
  $stmt->execute([":id" => $technicianId]);

  if ($stmt->fetch() === false) {
    return "Choose a technician.";
  }

  $pdo = get_db();
  $pdo->beginTransaction();

  $stmt = $pdo->prepare("UPDATE tickets SET assignee_id = :tech WHERE id = :id");
  $stmt->execute([":tech" => $technicianId, ":id" => $ticket["id"]]);

  if ($ticket["status"] === "Open") {
    $stmt = $pdo->prepare("UPDATE tickets SET status = 'Assigned' WHERE id = :id");
    $stmt->execute([":id" => $ticket["id"]]);
    add_history((int) $ticket["id"], "Assigned", $user["id"]);
  }

  $pdo->commit();
  return "";
}

// Add a comment. Returns "" when it worked.
function add_comment($ticket, $user, $text) {
  $cleanText = clean_text($text);

  if ($cleanText === "") {
    return "Write a comment first.";
  }

  if (mb_strlen($cleanText) > 300) {
    return "Comments can be at most 300 characters.";
  }

  $stmt = get_db()->prepare(
    "INSERT INTO comments (ticket_id, author_id, text, created) " .
    "VALUES (:ticket, :author, :text, :created)"
  );
  $stmt->execute([
    ":ticket" => $ticket["id"],
    ":author" => $user["id"],
    ":text" => $cleanText,
    ":created" => now_iso()
  ]);

  return "";
}

// Write one line into the status history.
function add_history($ticketId, $status, $userId) {
  $stmt = get_db()->prepare(
    "INSERT INTO history (ticket_id, status, by_id, created) " .
    "VALUES (:ticket, :status, :by, :created)"
  );
  $stmt->execute([
    ":ticket" => $ticketId,
    ":status" => $status,
    ":by" => $userId,
    ":created" => now_iso()
  ]);
}
