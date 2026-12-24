import { CATEGORIES, PRIORITIES, STATUSES } from "../constants.js";

export default function FilterBar({
  filters,
  onChange,
  onReset,
  compact,
  onToggleCompact
}) {
  function update(key, value) {
    onChange({ ...filters, [key]: value });
  }

  return (
    <div className="filters">
      <input
        type="search"
        aria-label="Search tickets"
        placeholder="Search title, description, requester or #id..."
        value={filters.q}
        onChange={(e) => update("q", e.target.value)}
      />

      <select
        aria-label="Filter by category"
        value={filters.category}
        onChange={(e) => update("category", e.target.value)}
      >
        <option value="">All categories</option>
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by priority"
        value={filters.priority}
        onChange={(e) => update("priority", e.target.value)}
      >
        <option value="">All priorities</option>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by status"
        value={filters.status}
        onChange={(e) => update("status", e.target.value)}
      >
        <option value="">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>

      <select
        aria-label="Sort tickets"
        value={filters.sort}
        onChange={(e) => update("sort", e.target.value)}
      >
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
        <option value="priority">Highest priority</option>
      </select>

      <div className="filter-actions">
        <button type="button" className="btn-secondary" onClick={onReset}>
          Clear
        </button>
        <label className="compact-toggle">
          <input
            type="checkbox"
            checked={compact}
            onChange={(e) => onToggleCompact(e.target.checked)}
          />
          Compact cards
        </label>
      </div>
    </div>
  );
}
