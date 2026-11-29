<?php
// Open the SQLite database. Every other file calls get_db().

function get_db($createIfMissing = false) {
  static $pdo = null;   // one connection per request

  if ($pdo === null) {
    // HELPDESK_DB lets the tests use their own database file.
    $path = getenv("HELPDESK_DB");
    if ($path === false || $path === "") {
      $path = __DIR__ . "/../database/helpdesk.sqlite";
    }

    if ($createIfMissing === false && file_exists($path) === false) {
      throw new Exception("Database not found. Run: php database/seed.php");
    }

    $pdo = new PDO("sqlite:" . $path);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    // SQLite ignores foreign keys unless we switch them on.
    $pdo->exec("PRAGMA foreign_keys = ON");
  }

  return $pdo;
}
