<?php
require __DIR__ . "/../includes/bootstrap.php";

// Logging out changes the session, so it must be a POST with a valid token.
if ($_SERVER["REQUEST_METHOD"] === "POST" && csrf_is_valid($_POST["csrf_token"] ?? "")) {
  log_out();
}

header("Location: login.php");
exit;
