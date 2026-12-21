import { useState } from "react";
import { STATUSES, formatDate } from "../constants.js";

export default function TicketCard({
  ticket,
  user,
  technicians,
  compact,
  onEdit,
  onDelete,
  onAssign,
  onAdvance,
  onAddComment
}) {
  const [selectedTech, setSelectedTech] = useState(ticket.assigneeId || "");
  const [commentText, setCommentText] = useState("");
  const [showDetails, setShowDetails] = useState(false);

  const isTech = user.role === "Technician";
  const statusIndex = STATUSES.indexOf(ticket.status);
  const nextStatus =
    statusIndex >= 0 && statusIndex < STATUSES.length - 1
      ? STATUSES[statusIndex + 1]
      : null;

  async function handleCommentSubmit(e) {
    e.preventDefault();
    const ok = await onAddComment(ticket.id, commentText);
    if (ok) {
      setCommentText("");
    }
  }

  return (
    <article className={`card ${compact ? "card-compact" : ""}`}>
      <div className="card-head">
        <div>
          <div className="card-id-row">
            <span className="ticket-num">#{ticket.ticketNumber}</span>
            <span className={`pill pill-priority-${ticket.priority.toLowerCase()}`}>
              {ticket.priority}
            </span>
            <span className="pill pill-cat">{ticket.category}</span>
            <span className={`pill pill-status-${ticket.status.toLowerCase().replace(/\s+/g, "-")}`}>
              {ticket.status}
            </span>
          </div>
          <h3>{ticket.title}</h3>
        </div>
      </div>

      {!compact && <p className="card-desc">{ticket.description}</p>}

      <div className="meta">
        <span>
          Requester: <strong>{ticket.requester}</strong>
        </span>
        <span>
          Assignee:{" "}
          <strong>{ticket.assignee ? ticket.assignee : "Unassigned"}</strong>
        </span>
        <span>Created: {formatDate(ticket.createdAt)}</span>
      </div>

      {/* Status progress bar */}
      <ol className="stepper" aria-label="Ticket status progress">
        {STATUSES.map((step, i) => (
          <li
            key={step}
            className={`step ${
              i < statusIndex ? "done" : i === statusIndex ? "current" : ""
            }`}
          >
            {step}
          </li>
        ))}
      </ol>

      {/* Owner & Technician Actions */}
      <div className="card-actions">
        {ticket.canChange && (
          <>
            <button
              type="button"
              className="btn-secondary btn-small"
              onClick={() => onEdit(ticket)}
            >
              Edit
            </button>
            <button
              type="button"
              className="btn-danger btn-small"
              onClick={() => onDelete(ticket)}
            >
              Delete
            </button>
          </>
        )}

        {isTech && (
          <>
            <div className="assign-group">
              <select
                aria-label={`Assign technician for ticket ${ticket.ticketNumber}`}
                value={selectedTech}
                onChange={(e) => setSelectedTech(e.target.value)}
              >
                <option value="">Assign to...</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn-secondary btn-small"
                onClick={() => onAssign(ticket.id, selectedTech)}
              >
                Assign
              </button>
            </div>

            <button
              type="button"
              className="btn-primary btn-small"
              onClick={() => onAdvance(ticket.id)}
            >
              {nextStatus ? `Move to ${nextStatus}` : "Closed (Locked)"}
            </button>
          </>
        )}

        <button
          type="button"
          className="btn-ghost btn-small"
          onClick={() => setShowDetails((prev) => !prev)}
        >
          {showDetails
            ? "Hide details"
            : `Comments (${ticket.comments.length}) & History (${ticket.history.length})`}
        </button>
      </div>

      {showDetails && (
        <div className="details-grid">
          <div className="comments-box">
            <h4>Comments ({ticket.comments.length})</h4>
            {ticket.comments.length === 0 ? (
              <p className="muted small">No comments yet.</p>
            ) : (
              <ul className="comments-list">
                {ticket.comments.map((c, idx) => (
                  <li key={c.id || idx}>
                    <div className="comment-meta">
                      <strong>{c.author}</strong> · {formatDate(c.createdAt)}
                    </div>
                    <p>{c.text}</p>
                  </li>
                ))}
              </ul>
            )}

            <form className="comment-form" onSubmit={handleCommentSubmit}>
              <input
                type="text"
                placeholder="Add a comment (max 300 chars)..."
                value={commentText}
                maxLength={300}
                onChange={(e) => setCommentText(e.target.value)}
              />
              <button type="submit" className="btn-secondary btn-small">
                Post
              </button>
            </form>
          </div>

          <div className="history-box">
            <h4>Status History</h4>
            <ul className="history-list">
              {ticket.history.map((h, idx) => (
                <li key={`${h.status}-${idx}`}>
                  <strong>{h.status}</strong> by {h.by} · {formatDate(h.at)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </article>
  );
}
