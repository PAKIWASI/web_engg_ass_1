function BarGroup({ title, data }) {
  const entries = Object.entries(data || {});
  const max = Math.max(1, ...entries.map(([, val]) => val));

  return (
    <section className="panel">
      <h3>{title}</h3>
      <div className="bars">
        {entries.map(([label, count]) => (
          <div className="bar-row" key={label}>
            <span className="bar-label">{label}</span>
            <div className="bar-track">
              <div
                className="bar-fill"
                style={{ width: `${Math.round((count / max) * 100)}%` }}
              />
            </div>
            <span className="bar-count">{count}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function AnalyticsPanel({ analytics, loading, error, onRetry }) {
  if (loading) {
    return (
      <section className="panel empty-panel">
        <p className="muted">Loading analytics...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="panel empty-panel">
        <p className="field-error">{error}</p>
        <button type="button" className="btn-secondary" onClick={onRetry}>
          Try again
        </button>
      </section>
    );
  }

  if (!analytics || analytics.total === 0) {
    return (
      <section className="panel empty-panel">
        <p className="muted">No ticket data yet for analytics.</p>
      </section>
    );
  }

  return (
    <div className="analytics-wrap">
      <div className="chips">
        <div className="chip">
          <span className="chip-value">{analytics.total}</span>
          <span className="chip-label">Total tickets</span>
        </div>
        <div className="chip">
          <span className="chip-value">{analytics.resolvedCount}</span>
          <span className="chip-label">Resolved / Closed</span>
        </div>
        <div className="chip">
          <span className="chip-value">
            {analytics.avgResolutionHours !== null
              ? `${analytics.avgResolutionHours}h`
              : "—"}
          </span>
          <span className="chip-label">Avg Resolution Time</span>
        </div>
        <div className={`chip ${analytics.summary.urgentUnassigned > 0 ? "chip-alert" : ""}`}>
          <span className="chip-value">{analytics.summary.urgentUnassigned}</span>
          <span className="chip-label">Urgent &amp; Unassigned</span>
        </div>
      </div>

      <div className="analytics-grid">
        <BarGroup title="Tickets by Status" data={analytics.byStatus} />
        <BarGroup title="Tickets by Priority" data={analytics.byPriority} />
        <BarGroup title="Tickets by Category" data={analytics.byCategory} />

        <section className="panel">
          <h3>Technician Workload</h3>
          {analytics.technicianWorkload.length === 0 ? (
            <p className="muted small">No tickets have been assigned yet.</p>
          ) : (
            <table className="workload-table">
              <thead>
                <tr>
                  <th>Technician</th>
                  <th>Active</th>
                  <th>Done</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {analytics.technicianWorkload.map((row) => (
                  <tr key={row.technicianId}>
                    <td>{row.name}</td>
                    <td>{row.active}</td>
                    <td>{row.resolvedOrClosed}</td>
                    <td>
                      <strong>{row.totalAssigned}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
