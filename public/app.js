
// Fixed lists (the server checks them again)
const CATEGORIES = ["Network", "Hardware", "Software", "Account/Access", "Email"];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const STATUSES = ["Open", "Assigned", "In Progress", "Resolved", "Closed"];

// "Requester" or "Technician". It comes from the page the server built.
// It only decides which buttons we draw. The server checks permissions itself.
const role = document.body.dataset.role;

// The CSRF token. It is sent with every request that changes data.
const csrfToken = document.querySelector('meta[name="csrf-token"]').content;

// Data from the server
let tickets = [];
let technicians = [];
let summary = { total: 0, active: 0, unassigned: 0, urgent_unassigned: 0 };

// Ids of tickets whose "History and comments" box is open.
let openTickets = [];

// Message shown above the list after an action.
let notice = "";
let noticeIsError = false;

// The id of the ticket being edited (0 = we are making a new ticket).
let editingId = 0;

// Used to ignore old answers when a newer request has started.
let loadCounter = 0;

// True while a change is being sent to the server.
let busy = false;

// Timer for the search box.
let searchTimer = null;


// Talking to the server

// Send a request to a JSON endpoint. Returns the data from the server.
// If something goes wrong it throws an Error with a message we can show.
async function callApi(url, method, body) {
  const options = {
    method: method,
    headers: { "Accept": "application/json" }
  };

  if (method !== "GET") {
    options.headers["Content-Type"] = "application/json";
    options.headers["X-CSRF-Token"] = csrfToken;
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, options);
  } catch (networkError) {
    throw new Error("Could not reach the server. Check your connection and try again.");
  }

  // The session ended, so go back to the login page.
  if (response.status === 401) {
    window.location = "login.php";
    throw new Error("Please log in first.");
  }

  let data = null;
  try {
    data = await response.json();
  } catch (parseError) {
    data = null;
  }

  if (response.ok === false) {
    const message = data && data.error ? data.error : "Something went wrong. Please try again.";
    const error = new Error(message);
    error.fields = data && data.errors ? data.errors : {};
    throw error;
  }

  return data;
}

// Load the tickets that match the filters.
// showLoading is false when we only want to refresh quietly after an action.
async function loadTickets(showLoading) {
  loadCounter = loadCounter + 1;
  const thisLoad = loadCounter;

  if (showLoading) {
    showLoadingState();
  }

  const filters = getFilters();
  const query = new URLSearchParams({
    q: filters.search.trim(),
    category: filters.category,
    priority: filters.priority,
    status: filters.status
  });

  try {
    const data = await callApi("api/tickets.php?" + query.toString(), "GET");

    // A newer request was started, so this answer is old. Ignore it.
    if (thisLoad !== loadCounter) return;

    tickets = data.tickets;
    technicians = data.technicians;
    summary = data.summary;
    render();
  } catch (error) {
    if (thisLoad !== loadCounter) return;
    showErrorState(error.message);
  }
}

// Send a change (create, edit, assign, ...) and then refresh the list.
// Returns true when it worked.
async function sendChange(url, method, body) {
  if (busy) return false;
  busy = true;

  try {
    const data = await callApi(url, method, body);
    notice = data.message;
    noticeIsError = false;
    busy = false;
    await loadTickets(false);
    return true;
  } catch (error) {
    notice = error.message;
    noticeIsError = true;
    busy = false;
    render();
    return false;
  }
}


// Small helpers

function findTicket(id) {
  return tickets.find(function (ticket) {
    return ticket.id === id;
  });
}

// Make user text safe before putting it into HTML.
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(isoString) {
  return new Date(isoString).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

// How far along the status list is this ticket (0 to 100).
function progressPercent(status) {
  const index = STATUSES.indexOf(status);
  return (index / (STATUSES.length - 1)) * 100;
}

// Build <option> tags. The first label is optional and has an empty value.
function makeOptions(values, firstLabel) {
  let html = "";

  if (firstLabel) {
    html += '<option value="">' + firstLabel + "</option>";
  }

  for (const value of values) {
    html += "<option>" + value + "</option>";
  }

  return html;
}

// Remember a small preference in the browser. Nothing private is stored here.
function savePreference(name, value) {
  try {
    localStorage.setItem(name, value);
  } catch (error) {
    // Storage can be blocked. The page still works without it.
  }
}

function readPreference(name) {
  try {
    return localStorage.getItem(name);
  } catch (error) {
    return null;
  }
}


// Drawing the page

function render() {
  // Summary chips
  let summaryHtml = "";
  summaryHtml += '<span class="chip">' + summary.active + " active</span>";
  summaryHtml += '<span class="chip">' + summary.unassigned + " unassigned</span>";
  summaryHtml += '<span class="chip ' + (summary.urgent_unassigned > 0 ? "alert" : "") + '">';
  summaryHtml += summary.urgent_unassigned + " urgent unassigned</span>";
  document.querySelector("#summary").innerHTML = summaryHtml;

  // The "Showing X of Y" line (or the message after an action)
  const countElement = document.querySelector("#count");

  if (notice !== "") {
    countElement.textContent = notice;
    countElement.className = noticeIsError ? "count err" : "count ok";
    notice = "";
  } else {
    countElement.textContent = "Showing " + tickets.length + " of " + summary.total + " tickets";
    countElement.className = "count";
  }

  // The cards
  const listElement = document.querySelector("#list");
  listElement.setAttribute("aria-busy", "false");

  if (tickets.length === 0 && summary.total === 0) {
    listElement.innerHTML =
      '<div class="empty">You have no tickets yet. Use the form to report an issue.</div>';
  } else if (tickets.length === 0) {
    listElement.innerHTML =
      '<div class="empty">No tickets match your filters. Clear them or report a new issue.</div>';
  } else {
    let cardsHtml = "";
    for (const ticket of tickets) {
      cardsHtml += createCard(ticket);
    }
    listElement.innerHTML = cardsHtml;
  }
}

// Shown while we wait for the server.
function showLoadingState() {
  const listElement = document.querySelector("#list");
  listElement.setAttribute("aria-busy", "true");
  listElement.innerHTML = '<div class="empty">Loading tickets...</div>';
  document.querySelector("#count").textContent = "Loading...";
  document.querySelector("#count").className = "count";
}

// Shown when the list could not be loaded.
function showErrorState(message) {
  const listElement = document.querySelector("#list");
  listElement.setAttribute("aria-busy", "false");
  listElement.innerHTML =
    '<div class="empty error">' +
      "<p>" + escapeHtml(message) + "</p>" +
      '<button type="button" data-act="retry">Try again</button>' +
    "</div>";
  document.querySelector("#count").textContent = "Could not load tickets.";
  document.querySelector("#count").className = "count err";
}

function getFilters() {
  return {
    search: document.querySelector("#q").value,
    category: document.querySelector("#c-cat").value,
    priority: document.querySelector("#c-pri").value,
    status: document.querySelector("#c-st").value
  };
}

// Build the HTML for one ticket card.
// Everything that came from the server goes through escapeHtml.
function createCard(ticket) {
  const statusIndex = STATUSES.indexOf(ticket.status);
  const percent = progressPercent(ticket.status);

  // The small "Open / Assigned / In Progress ..." strip.
  let stagesHtml = "";
  for (let i = 0; i < STATUSES.length; i++) {
    const className = i <= statusIndex ? ' class="on"' : "";
    stagesHtml += "<span" + className + ">" + STATUSES[i] + "</span>";
  }

  // Only technicians see the assign and status buttons.
  let staffHtml = "";
  if (role === "Technician") {
    let technicianOptions = '<option value="">Assign to...</option>';
    for (const technician of technicians) {
      technicianOptions +=
        '<option value="' + Number(technician.id) + '">' + escapeHtml(technician.name) + "</option>";
    }

    staffHtml =
      '<div class="staff">' +
        '<select data-assign="' + ticket.id + '" aria-label="Assign ticket ' + ticket.id + '">' +
          technicianOptions +
        "</select>" +
        '<button data-act="assign" data-id="' + ticket.id + '">Assign</button>' +
        '<button data-act="advance" data-id="' + ticket.id + '">Move to next status</button>' +
      "</div>";
  }

  // The owner can edit or delete a ticket while it is still Open.
  let ownerHtml = "";
  if (ticket.can_change) {
    ownerHtml =
      '<div class="staff">' +
        '<button data-act="edit" data-id="' + ticket.id + '">Edit</button>' +
        '<button class="danger" data-act="delete" data-id="' + ticket.id + '">Delete</button>' +
      "</div>";
  }

  // History list.
  let historyHtml = "";
  for (const entry of ticket.history) {
    historyHtml +=
      "<li>" + escapeHtml(entry.status) +
      " by " + escapeHtml(entry.by) +
      ", " + formatDate(entry.time) + "</li>";
  }

  // Comments list.
  let commentsHtml = "";
  if (ticket.comments.length === 0) {
    commentsHtml = "<li>No comments yet.</li>";
  } else {
    for (const comment of ticket.comments) {
      commentsHtml +=
        "<li><strong>" + escapeHtml(comment.author) + "</strong>: " +
        escapeHtml(comment.text) + "</li>";
    }
  }

  const assigneeText = ticket.assignee === "" ? "nobody yet" : escapeHtml(ticket.assignee);
  const openAttribute = openTickets.includes(ticket.id) ? " open" : "";

  return (
    '<article class="card" id="t' + ticket.id + '">' +

      "<header>" +
        "<div>" +
          "<h3>#" + ticket.id + " " + escapeHtml(ticket.title) + "</h3>" +
          '<p class="meta">' + escapeHtml(ticket.requester) +
            " &middot; " + escapeHtml(ticket.category) +
            " &middot; " + formatDate(ticket.created) + "</p>" +
        "</div>" +
        '<span class="badge p-' + escapeHtml(ticket.priority) + '">' + escapeHtml(ticket.priority) + "</span>" +
      "</header>" +

      '<p class="desc">' + escapeHtml(ticket.description) + "</p>" +
      '<p class="meta">Assigned to: ' + assigneeText + "</p>" +

      '<div class="bar" role="progressbar" aria-label="Progress: ' + escapeHtml(ticket.status) +
        '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + percent + '">' +
        '<span style="width:' + percent + '%"></span>' +
      "</div>" +

      '<div class="stages" aria-hidden="true">' + stagesHtml + "</div>" +

      staffHtml +
      ownerHtml +

      '<details data-id="' + ticket.id + '"' + openAttribute + ">" +
        "<summary>History and comments (" + ticket.comments.length + ")</summary>" +
        '<ul class="log">' + historyHtml + "</ul>" +
        '<ul class="log">' + commentsHtml + "</ul>" +
        '<form class="cform" data-id="' + ticket.id + '">' +
          '<input type="text" placeholder="Add a comment" maxlength="300" required ' +
            'aria-label="Comment for ticket ' + ticket.id + '">' +
          "<button>Post</button>" +
        "</form>" +
      "</details>" +

    "</article>"
  );
}


// The ticket form (new ticket or edit)

// Put the form back to "new ticket" mode.
function resetTicketForm() {
  editingId = 0;
  document.querySelector("#ticket-form").reset();
  document.querySelector("#f-pri").value = "Medium";
  document.querySelector("#form-title").textContent = "Report an issue";
  document.querySelector("#f-submit").textContent = "Submit ticket";
  document.querySelector("#f-cancel").hidden = true;
}

// Fill the form with an existing ticket so the owner can change it.
function startEditing(ticket) {
  editingId = ticket.id;
  document.querySelector("#f-title").value = ticket.title;
  document.querySelector("#f-cat").value = ticket.category;
  document.querySelector("#f-pri").value = ticket.priority;
  document.querySelector("#f-desc").value = ticket.description;
  document.querySelector("#form-title").textContent = "Edit ticket #" + ticket.id;
  document.querySelector("#f-submit").textContent = "Save changes";
  document.querySelector("#f-cancel").hidden = false;
  document.querySelector("#form-msg").textContent = "";
  document.querySelector("#f-title").focus();
}


// Event handlers

// New ticket form (also saves an edit).
async function handleTicketForm(event) {
  event.preventDefault();

  const form = event.target;
  const message = document.querySelector("#form-msg");
  const button = document.querySelector("#f-submit");

  // The browser checks first. The server checks everything again.
  if (form.checkValidity() === false) {
    message.className = "msg err";
    message.textContent = "Check the form: title needs 5+ characters and the description 15+.";
    form.reportValidity();
    return;
  }

  const data = {
    title: document.querySelector("#f-title").value,
    category: document.querySelector("#f-cat").value,
    priority: document.querySelector("#f-pri").value,
    description: document.querySelector("#f-desc").value
  };

  let url = "api/tickets.php";
  let method = "POST";

  if (editingId !== 0) {
    method = "PUT";
    data.action = "edit";
    data.id = editingId;
  }

  // Show that we are working and stop double clicks.
  button.disabled = true;
  button.textContent = "Saving...";
  message.className = "msg";
  message.textContent = "";

  try {
    const result = await callApi(url, method, data);

    resetTicketForm();
    message.className = "msg ok";
    message.textContent = result.message;

    notice = result.message;
    noticeIsError = false;
    await loadTickets(false);
  } catch (error) {
    // Show the server's message and each field error.
    let text = error.message;
    for (const field in error.fields) {
      text += " " + error.fields[field];
    }
    message.className = "msg err";
    message.textContent = text;
  }

  button.disabled = false;
  button.textContent = editingId !== 0 ? "Save changes" : "Submit ticket";
}

// Clicking Assign, Move to next status, Edit, Delete or Try again.
async function handleListClick(event) {
  const button = event.target.closest("button[data-act]");
  if (!button) return;

  const action = button.dataset.act;

  if (action === "retry") {
    loadTickets(true);
    return;
  }

  const id = Number(button.dataset.id);
  const ticket = findTicket(id);
  if (!ticket) return;

  if (action === "edit") {
    startEditing(ticket);
  } else if (action === "delete") {
    if (confirm("Delete ticket #" + id + "? This cannot be undone.") === false) return;

    // If we were editing this ticket, stop.
    if (editingId === id) {
      resetTicketForm();
    }
    await sendChange("api/tickets.php", "DELETE", { id: id });
  } else if (action === "advance") {
    await sendChange("api/tickets.php", "PUT", { action: "advance", id: id });
  } else if (action === "assign") {
    const select = document.querySelector('[data-assign="' + id + '"]');
    await sendChange("api/tickets.php", "PUT", {
      action: "assign",
      id: id,
      technician_id: Number(select.value)
    });
  }
}

// Posting a comment.
async function handleCommentSubmit(event) {
  if (event.target.matches(".cform") === false) return;

  event.preventDefault();

  const id = Number(event.target.dataset.id);
  const input = event.target.querySelector("input");

  if (openTickets.includes(id) === false) {
    openTickets.push(id);
  }

  await sendChange("api/comments.php", "POST", { ticket_id: id, text: input.value });
}

// Remember which "History and comments" boxes are open.
function handleDetailsToggle(event) {
  const id = Number(event.target.dataset.id);
  if (!id) return;

  if (event.target.open) {
    if (openTickets.includes(id) === false) {
      openTickets.push(id);
    }
  } else {
    const index = openTickets.indexOf(id);
    if (index !== -1) {
      openTickets.splice(index, 1);
    }
  }
}

// Search as the person types, but wait a moment between key presses.
function handleFilterInput(event) {
  if (event.target.id === "q") {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      loadTickets(true);
    }, 300);
  } else {
    loadTickets(true);
  }
}

// The "Compact cards" checkbox.
function handleCompact(event) {
  document.querySelector("#list").classList.toggle("compact", event.target.checked);
  savePreference("helpdesk-compact", event.target.checked ? "yes" : "no");
}


// Wire everything up and start

document.querySelector("#ticket-form").addEventListener("submit", handleTicketForm);

document.querySelector("#f-cancel").addEventListener("click", function () {
  resetTicketForm();
  document.querySelector("#form-msg").textContent = "";
});

document.querySelector("#filters").addEventListener("input", handleFilterInput);

document.querySelector("#filters").addEventListener("submit", function (event) {
  event.preventDefault();
});

document.querySelector("#filters").addEventListener("reset", function () {
  // Wait a moment so the browser clears the fields first.
  setTimeout(function () {
    loadTickets(true);
  }, 0);
});

document.querySelector("#compact").addEventListener("change", handleCompact);

document.querySelector("#list").addEventListener("click", handleListClick);
document.querySelector("#list").addEventListener("submit", handleCommentSubmit);
document.querySelector("#list").addEventListener("toggle", handleDetailsToggle, true);

function start() {
  document.querySelector("#f-cat").innerHTML = makeOptions(CATEGORIES);
  document.querySelector("#f-pri").innerHTML = makeOptions(PRIORITIES);
  document.querySelector("#f-pri").value = "Medium";

  document.querySelector("#c-cat").innerHTML = makeOptions(CATEGORIES, "All categories");
  document.querySelector("#c-pri").innerHTML = makeOptions(PRIORITIES, "All priorities");
  document.querySelector("#c-st").innerHTML = makeOptions(STATUSES, "All statuses");

  // Restore the saved "Compact cards" choice.
  if (readPreference("helpdesk-compact") === "yes") {
    document.querySelector("#compact").checked = true;
    document.querySelector("#list").classList.add("compact");
  }

  loadTickets(true);
}

start();
