export default function Navbar({ user, view, onChangeView, onLogout }) {
  return (
    <header className="top">
      <div className="brand">
        <h1>IT Helpdesk Ticket Tracker</h1>
        <span className="badge-stack">MERN</span>
      </div>

      <nav className="nav-tabs" aria-label="Main view">
        <button
          type="button"
          className={`tab-btn ${view === "tickets" ? "active" : ""}`}
          onClick={() => onChangeView("tickets")}
        >
          Tickets
        </button>
        <button
          type="button"
          className={`tab-btn ${view === "analytics" ? "active" : ""}`}
          onClick={() => onChangeView("analytics")}
        >
          Analytics
        </button>
      </nav>

      <div className="user-bar">
        <span className="user-info">
          <strong>{user.name}</strong>
          <span className={`role-pill role-${user.role.toLowerCase()}`}>
            {user.role}
          </span>
        </span>
        <button type="button" className="btn-secondary" onClick={onLogout}>
          Log out
        </button>
      </div>
    </header>
  );
}
