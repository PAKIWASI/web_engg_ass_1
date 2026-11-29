<?php
require __DIR__ . "/../includes/bootstrap.php";

// Only logged-in users can see this page.
$user = current_user();

if ($user === null) {
  header("Location: login.php");
  exit;
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="csrf-token" content="<?= e(csrf_token()) ?>">
  <title>Helpdesk Ticket Tracker</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body data-role="<?= e($user["role"]) ?>">

  <!-- Top bar with the logged-in user -->
  <header class="top">
    <h1>Helpdesk</h1>

    <div class="user">
      <span>Signed in as <strong><?= e($user["name"]) ?></strong> (<?= e($user["role"]) ?>)</span>

      <form method="post" action="logout.php">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
        <button type="submit">Log out</button>
      </form>
    </div>
  </header>

  <main class="layout">

    <!-- Left side: the form for a new ticket (also used for editing) -->
    <section class="panel">
      <h2 id="form-title">Report an issue</h2>
      <p class="meta">Reporting as <?= e($user["name"]) ?> (<?= e($user["email"]) ?>)</p>

      <form id="ticket-form" novalidate>
        <label for="f-title">Title</label>
        <input id="f-title" name="title" type="text" required minlength="5" maxlength="80">

        <label for="f-cat">Category</label>
        <select id="f-cat" name="category" required></select>

        <label for="f-pri">Priority</label>
        <select id="f-pri" name="priority" required></select>

        <label for="f-desc">What is happening?</label>
        <textarea id="f-desc" name="description" rows="4" required minlength="15" maxlength="1000"></textarea>

        <p id="form-msg" class="msg" role="status" aria-live="polite"></p>

        <button type="submit" id="f-submit" class="primary">Submit ticket</button>
        <button type="button" id="f-cancel" hidden>Cancel edit</button>
      </form>
    </section>

    <!-- Right side: filters and the ticket list -->
    <section>
      <h2>Tickets</h2>

      <p id="summary" class="summary" aria-live="polite"></p>

      <form id="filters" class="toolbar">
        <div>
          <label for="q">Search</label>
          <input id="q" type="search" placeholder="Title, name or text">
        </div>
        <div>
          <label for="c-cat">Category</label>
          <select id="c-cat"></select>
        </div>
        <div>
          <label for="c-pri">Priority</label>
          <select id="c-pri"></select>
        </div>
        <div>
          <label for="c-st">Status</label>
          <select id="c-st"></select>
        </div>
        <button type="reset" id="clear">Clear</button>
      </form>

      <!-- This choice is remembered in the browser (not sensitive) -->
      <label class="pref"><input type="checkbox" id="compact"> Compact cards</label>

      <p id="count" class="count" aria-live="polite"></p>

      <div id="list" class="grid"></div>
    </section>

  </main>

  <script src="app.js"></script>
</body>
</html>
