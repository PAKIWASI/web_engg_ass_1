<?php
require __DIR__ . "/../includes/bootstrap.php";

// Already logged in? Go to the app.
if (current_user() !== null) {
  header("Location: index.php");
  exit;
}

$error = "";
$email = "";

if ($_SERVER["REQUEST_METHOD"] === "POST") {
  $email = clean_text($_POST["email"] ?? "");
  $password = $_POST["password"] ?? "";

  if (csrf_is_valid($_POST["csrf_token"] ?? "") === false) {
    $error = "The page expired. Please try again.";
  } else if ($email === "" || $password === "") {
    $error = "Enter your email and password.";
  } else {
    $error = log_in($email, $password);

    if ($error === "") {
      header("Location: index.php");
      exit;
    }
  }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Log in - Helpdesk Ticket Tracker</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>

  <header class="top">
    <h1>Helpdesk</h1>
  </header>

  <main class="login">
    <section class="panel">
      <h2>Log in</h2>

      <form method="post" action="login.php">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">

        <label for="l-email">Email</label>
        <input id="l-email" name="email" type="email" required autocomplete="username" value="<?= e($email) ?>">

        <label for="l-pass">Password</label>
        <input id="l-pass" name="password" type="password" required autocomplete="current-password">

        <p class="msg err" role="alert"><?= e($error) ?></p>

        <button type="submit" class="primary">Log in</button>
      </form>
    </section>
  </main>

</body>
</html>
