export default function SummaryChips({ summary }) {
  return (
    <section className="chips" aria-label="Ticket summary">
      <div className="chip">
        <span className="chip-value">{summary.total}</span>
        <span className="chip-label">Total</span>
      </div>
      <div className="chip">
        <span className="chip-value">{summary.active}</span>
        <span className="chip-label">Active</span>
      </div>
      <div className="chip">
        <span className="chip-value">{summary.unassigned}</span>
        <span className="chip-label">Unassigned</span>
      </div>
      <div className={`chip ${summary.urgentUnassigned > 0 ? "chip-alert" : ""}`}>
        <span className="chip-value">{summary.urgentUnassigned}</span>
        <span className="chip-label">Urgent &amp; Unassigned</span>
      </div>
    </section>
  );
}
