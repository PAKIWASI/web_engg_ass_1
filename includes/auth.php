<?php
// Login, session and CSRF protection

// Start the session once, with safer cookie settings.
function start_session() {
  if (session_status() === PHP_SESSION_ACTIVE) return;

  session_set_cookie_params([
    "path" => "/",
    "httponly" => true,       // JavaScript cannot read the cookie
    "samesite" => "Lax",      // not sent with requests from other sites
    "secure" => isset($_SERVER["HTTPS"])
  ]);
  ini_set("session.use_strict_mode", "1");
  session_start();
}

// The CSRF token for this session. It is made once and then reused.
function csrf_token() {
  start_session();

  if (empty($_SESSION["csrf"])) {
    $_SESSION["csrf"] = bin2hex(random_bytes(32));
  }

  return $_SESSION["csrf"];
}

// Is the token that the browser sent the same as ours?
function csrf_is_valid($sent) {
  if (is_string($sent) === false || $sent === "") {
    return false;
  }
  return hash_equals(csrf_token(), $sent);
}

// The logged-in user as an array, or null. It is read from the database
// on every request, so a deleted user loses access straight away.
function current_user() {
  start_session();

  if (empty($_SESSION["user_id"])) {
    return null;
  }

  $stmt = get_db()->prepare("SELECT id, name, email, role FROM users WHERE id = :id");
  $stmt->execute([":id" => $_SESSION["user_id"]]);
  $user = $stmt->fetch();

  if ($user === false) {
    return null;
  }

  $user["id"] = (int) $user["id"];
  return $user;
}

// Check email and password. Returns "" when it worked, or an error message.
function log_in($email, $password) {
  $stmt = get_db()->prepare("SELECT id, password_hash FROM users WHERE email = :email");
  $stmt->execute([":email" => $email]);
  $user = $stmt->fetch();

  // Same message for "no such user" and "wrong password".
  if ($user === false || password_verify($password, $user["password_hash"]) === false) {
    return "Wrong email or password.";
  }

  start_session();
  session_regenerate_id(true);   // new session id after login
  unset($_SESSION["csrf"]);      // and a new CSRF token
  $_SESSION["user_id"] = (int) $user["id"];
  return "";
}

// Forget the user and destroy the session.
function log_out() {
  start_session();
  $_SESSION = [];
  session_destroy();
}

// API files call this first. Sends a 401 error if nobody is logged in.
function require_api_user() {
  $user = current_user();

  if ($user === null) {
    json_response(["error" => "Please log in first."], 401);
  }

  return $user;
}

// API files call this for every request that changes data.
function require_csrf() {
  $sent = $_SERVER["HTTP_X_CSRF_TOKEN"] ?? "";

  if (csrf_is_valid($sent) === false) {
    json_response(["error" => "Security token missing or wrong. Reload the page."], 403);
  }
}
