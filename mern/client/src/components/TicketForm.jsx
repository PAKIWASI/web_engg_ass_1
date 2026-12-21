import { useEffect, useState } from "react";
import { CATEGORIES, PRIORITIES } from "../constants.js";

const EMPTY_FORM = {
  title: "",
  description: "",
  category: CATEGORIES[0],
  priority: "Medium"
};

export default function TicketForm({ editingTicket, onSubmit, onCancelEdit, busy }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (editingTicket) {
      setForm({
        title: editingTicket.title,
        description: editingTicket.description,
        category: editingTicket.category,
        priority: editingTicket.priority
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setErrors({});
  }, [editingTicket]);

  function update(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});

    const result = await onSubmit(form, editingTicket?.id || null);
    if (result?.ok) {
      if (!editingTicket) {
        setForm(EMPTY_FORM);
      }
    } else if (result?.errors) {
      setErrors(result.errors);
    }
  }

  return (
    <aside className="panel form-panel">
      <h2>
        {editingTicket
          ? `Edit Ticket #${editingTicket.ticketNumber}`
          : "Report an Issue"}
      </h2>

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="ticket-title">Title</label>
        <input
          id="ticket-title"
          type="text"
          value={form.title}
          onChange={(e) => update("title", e.target.value)}
          placeholder="Short summary (5–80 characters)"
          maxLength={80}
          required
        />
        {errors.title && <small className="field-error">{errors.title}</small>}

        <label htmlFor="ticket-desc">Description</label>
        <textarea
          id="ticket-desc"
          rows={4}
          value={form.description}
          onChange={(e) => update("description", e.target.value)}
          placeholder="Describe what happened, location, and steps tried (15–1000 chars)"
          maxLength={1000}
          required
        />
        {errors.description && (
          <small className="field-error">{errors.description}</small>
        )}

        <label htmlFor="ticket-category">Category</label>
        <select
          id="ticket-category"
          value={form.category}
          onChange={(e) => update("category", e.target.value)}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {errors.category && (
          <small className="field-error">{errors.category}</small>
        )}

        <label htmlFor="ticket-priority">Priority</label>
        <select
          id="ticket-priority"
          value={form.priority}
          onChange={(e) => update("priority", e.target.value)}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        {errors.priority && (
          <small className="field-error">{errors.priority}</small>
        )}

        <div className="form-buttons">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy
              ? "Saving..."
              : editingTicket
                ? "Save changes"
                : "Submit ticket"}
          </button>
          {editingTicket && (
            <button
              type="button"
              className="btn-secondary"
              onClick={onCancelEdit}
              disabled={busy}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </aside>
  );
}
