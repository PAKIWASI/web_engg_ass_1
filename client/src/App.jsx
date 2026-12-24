import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";
import AuthForm from "./components/AuthForm.jsx";
import Navbar from "./components/Navbar.jsx";
import SummaryChips from "./components/SummaryChips.jsx";
import FilterBar from "./components/FilterBar.jsx";
import TicketForm from "./components/TicketForm.jsx";
import TicketCard from "./components/TicketCard.jsx";
import AnalyticsPanel from "./components/AnalyticsPanel.jsx";
import StateBanner from "./components/StateBanner.jsx";

const DEFAULT_FILTERS = {
  q: "",
  category: "",
  priority: "",
  status: "",
  sort: "newest"
};

const EMPTY_SUMMARY = {
  total: 0,
  active: 0,
  unassigned: 0,
  urgentUnassigned: 0
};

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [view, setView] = useState("tickets");

  const [tickets, setTickets] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [technicians, setTechnicians] = useState([]);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState({ type: "", message: "" });
  const [formBusy, setFormBusy] = useState(false);
  const [editingTicket, setEditingTicket] = useState(null);

  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState("");

  const [compact, setCompact] = useState(() => {
    try {
      return localStorage.getItem("helpdesk-compact") === "1";
    } catch {
      return false;
    }
  });

  function toggleCompact(value) {
    setCompact(value);
    try {
      localStorage.setItem("helpdesk-compact", value ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  }

  // Check existing session on mount
  useEffect(() => {
    let active = true;
    api
      .me()
      .then((res) => {
        if (active) setUser(res.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadTickets = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError("");
    try {
      const data = await api.getTickets(filters);
      setTickets(data.tickets);
      setSummary(data.summary);
    } catch (err) {
      setLoadError(err.message || "Could not load tickets from the server.");
    } finally {
      setLoading(false);
    }
  }, [user, filters]);

  const loadTechnicians = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.getTechnicians();
      setTechnicians(data.technicians);
    } catch {
      setTechnicians([]);
    }
  }, [user]);

  const loadAnalytics = useCallback(async () => {
    if (!user) return;
    setAnalyticsLoading(true);
    setAnalyticsError("");
    try {
      const data = await api.getAnalytics();
      setAnalytics(data);
    } catch (err) {
      setAnalyticsError(err.message || "Could not load analytics.");
    } finally {
      setAnalyticsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadTickets();
    }
  }, [user, loadTickets]);

  useEffect(() => {
    if (user) {
      loadTechnicians();
    }
  }, [user, loadTechnicians]);

  useEffect(() => {
    if (user && view === "analytics") {
      loadAnalytics();
    }
  }, [user, view, loadAnalytics]);

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // clear local state regardless
    }
    setUser(null);
    setTickets([]);
    setSummary(EMPTY_SUMMARY);
    setEditingTicket(null);
    setNotice({ type: "", message: "" });
    setView("tickets");
  }

  async function handleTicketSubmit(formData, editId) {
    setFormBusy(true);
    setNotice({ type: "", message: "" });
    try {
      const res = editId
        ? await api.updateTicket(editId, formData)
        : await api.createTicket(formData);
      setNotice({ type: "success", message: res.message || "Saved." });
      setEditingTicket(null);
      await loadTickets();
      if (view === "analytics") await loadAnalytics();
      return { ok: true };
    } catch (err) {
      setNotice({ type: "error", message: err.message });
      return { ok: false, errors: err.errors || null };
    } finally {
      setFormBusy(false);
    }
  }

  async function handleDelete(ticket) {
    if (!window.confirm(`Delete ticket #${ticket.ticketNumber}: "${ticket.title}"?`)) {
      return;
    }
    setNotice({ type: "", message: "" });
    try {
      const res = await api.deleteTicket(ticket.id);
      setNotice({ type: "success", message: res.message });
      if (editingTicket?.id === ticket.id) setEditingTicket(null);
      await loadTickets();
    } catch (err) {
      setNotice({ type: "error", message: err.message });
    }
  }

  async function handleAssign(ticketId, technicianId) {
    if (!technicianId) {
      setNotice({ type: "error", message: "Choose a technician first." });
      return;
    }
    setNotice({ type: "", message: "" });
    try {
      const res = await api.assignTicket(ticketId, technicianId);
      setNotice({ type: "success", message: res.message });
      await loadTickets();
    } catch (err) {
      setNotice({ type: "error", message: err.message });
    }
  }

  async function handleAdvance(ticketId) {
    setNotice({ type: "", message: "" });
    try {
      const res = await api.advanceTicket(ticketId);
      setNotice({ type: "success", message: res.message });
      await loadTickets();
    } catch (err) {
      setNotice({ type: "error", message: err.message });
    }
  }

  async function handleAddComment(ticketId, text) {
    setNotice({ type: "", message: "" });
    try {
      const res = await api.addComment(ticketId, text);
      setNotice({ type: "success", message: res.message });
      await loadTickets();
      return true;
    } catch (err) {
      setNotice({ type: "error", message: err.message });
      return false;
    }
  }

  if (authChecking) {
    return (
      <main className="auth-shell">
        <p className="muted">Checking session...</p>
      </main>
    );
  }

  if (!user) {
    return <AuthForm onAuthenticated={(loggedInUser) => setUser(loggedInUser)} />;
  }

  return (
    <div className="app-shell">
      <Navbar
        user={user}
        view={view}
        onChangeView={setView}
        onLogout={handleLogout}
      />

      <main className="page-container">
        {notice.message && (
          <StateBanner type={notice.type} message={notice.message} />
        )}

        {view === "analytics" ? (
          <AnalyticsPanel
            analytics={analytics}
            loading={analyticsLoading}
            error={analyticsError}
            onRetry={loadAnalytics}
          />
        ) : (
          <div className="layout">
            <TicketForm
              editingTicket={editingTicket}
              onSubmit={handleTicketSubmit}
              onCancelEdit={() => setEditingTicket(null)}
              busy={formBusy}
            />

            <section className="list-section">
              <SummaryChips summary={summary} />

              <FilterBar
                filters={filters}
                onChange={setFilters}
                onReset={() => setFilters(DEFAULT_FILTERS)}
                compact={compact}
                onToggleCompact={toggleCompact}
              />

              {loading && (
                <div className="panel empty-panel">
                  <p className="muted">Loading tickets...</p>
                </div>
              )}

              {!loading && loadError && (
                <StateBanner
                  type="error"
                  message={loadError}
                  onRetry={loadTickets}
                />
              )}

              {!loading && !loadError && tickets.length === 0 && (
                <div className="panel empty-panel">
                  <h3>No tickets found</h3>
                  <p className="muted">
                    Try clearing your filters or submit a new ticket on the left.
                  </p>
                </div>
              )}

              {!loading && !loadError && tickets.length > 0 && (
                <div className="ticket-list">
                  {tickets.map((ticket) => (
                    <TicketCard
                      key={ticket.id}
                      ticket={ticket}
                      user={user}
                      technicians={technicians}
                      compact={compact}
                      onEdit={(t) => {
                        setEditingTicket(t);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      onDelete={handleDelete}
                      onAssign={handleAssign}
                      onAdvance={handleAdvance}
                      onAddComment={handleAddComment}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
