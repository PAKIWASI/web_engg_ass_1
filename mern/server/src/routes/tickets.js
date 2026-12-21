import express from "express";
import {
  CATEGORIES,
  PRIORITIES,
  PRIORITY_RANK,
  STATUSES
} from "../config/constants.js";
import { Ticket } from "../models/Ticket.js";
import { User } from "../models/User.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  cleanText,
  isValidObjectId,
  validateCommentInput,
  validateTicketInput
} from "../utils/validators.js";

const router = express.Router();

// Every ticket route requires authentication
router.use(requireAuth);

function canSeeTicket(user, ticket) {
  if (user.role === "Technician") {
    return true;
  }
  const requesterId = ticket.requester?._id || ticket.requester;
  return requesterId.toString() === user._id.toString();
}

function canChangeTicket(user, ticket) {
  const requesterId = ticket.requester?._id || ticket.requester;
  return requesterId.toString() === user._id.toString() && ticket.status === "Open";
}

function serializeTicket(doc, currentUser) {
  return {
    id: doc._id.toString(),
    ticketNumber: doc.ticketNumber,
    title: doc.title,
    description: doc.description,
    requester: doc.requester?.name || "Unknown",
    requesterEmail: doc.requester?.email || "",
    requesterId: (doc.requester?._id || doc.requester).toString(),
    category: doc.category,
    priority: doc.priority,
    assignee: doc.assignee?.name || "",
    assigneeId: doc.assignee ? (doc.assignee._id || doc.assignee).toString() : null,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    comments: (doc.comments || []).map((c) => ({
      id: c._id?.toString() || "",
      author: c.authorName,
      text: c.text,
      createdAt: c.createdAt
    })),
    history: (doc.history || []).map((h) => ({
      status: h.status,
      by: h.byName,
      at: h.at
    })),
    canChange: canChangeTicket(currentUser, doc)
  };
}

function buildSummary(tickets) {
  const summary = {
    total: tickets.length,
    active: 0,
    unassigned: 0,
    urgentUnassigned: 0
  };

  for (const t of tickets) {
    if (t.status !== "Closed" && t.status !== "Resolved") {
      summary.active += 1;
    }
    if (!t.assignee) {
      summary.unassigned += 1;
    }
    if (t.priority === "Urgent" && !t.assignee && t.status !== "Closed") {
      summary.urgentUnassigned += 1;
    }
  }

  return summary;
}

async function nextTicketNumber() {
  const latest = await Ticket.findOne().sort({ ticketNumber: -1 }).select("ticketNumber");
  return latest && typeof latest.ticketNumber === "number" ? latest.ticketNumber + 1 : 101;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// GET /api/tickets/analytics — New feature: ticket breakdown & technician workload
router.get("/analytics", async (req, res, next) => {
  try {
    const scope = req.user.role === "Technician" ? {} : { requester: req.user._id };
    const tickets = await Ticket.find(scope).populate("assignee", "name email");

    const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
    const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
    const byPriority = Object.fromEntries(PRIORITIES.map((p) => [p, 0]));
    const workloadMap = new Map();

    let resolvedHoursSum = 0;
    let resolvedCount = 0;

    for (const t of tickets) {
      byStatus[t.status] = (byStatus[t.status] || 0) + 1;
      byCategory[t.category] = (byCategory[t.category] || 0) + 1;
      byPriority[t.priority] = (byPriority[t.priority] || 0) + 1;

      if (t.assignee) {
        const key = t.assignee._id.toString();
        if (!workloadMap.has(key)) {
          workloadMap.set(key, {
            technicianId: key,
            name: t.assignee.name,
            totalAssigned: 0,
            active: 0,
            resolvedOrClosed: 0
          });
        }
        const entry = workloadMap.get(key);
        entry.totalAssigned += 1;
        if (t.status === "Resolved" || t.status === "Closed") {
          entry.resolvedOrClosed += 1;
        } else {
          entry.active += 1;
        }
      }

      const resolvedEntry = (t.history || []).find(
        (h) => h.status === "Resolved" || h.status === "Closed"
      );
      if (resolvedEntry) {
        const diffMs = new Date(resolvedEntry.at).getTime() - new Date(t.createdAt).getTime();
        if (diffMs >= 0) {
          resolvedHoursSum += diffMs / (1000 * 60 * 60);
          resolvedCount += 1;
        }
      }
    }

    const technicianWorkload = Array.from(workloadMap.values()).sort(
      (a, b) => b.active - a.active || b.totalAssigned - a.totalAssigned
    );

    const avgResolutionHours =
      resolvedCount > 0 ? Number((resolvedHoursSum / resolvedCount).toFixed(1)) : null;

    return res.status(200).json({
      total: tickets.length,
      summary: buildSummary(tickets),
      byStatus,
      byCategory,
      byPriority,
      avgResolutionHours,
      resolvedCount,
      technicianWorkload
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/tickets — List tickets visible to the logged-in user with filters & sort
router.get("/", async (req, res, next) => {
  try {
    const scope = req.user.role === "Technician" ? {} : { requester: req.user._id };
    const filter = { ...scope };

    const category = cleanText(req.query.category);
    const priority = cleanText(req.query.priority);
    const status = cleanText(req.query.status);
    const q = cleanText(req.query.q);
    const sort = cleanText(req.query.sort) || "newest";

    if (category && CATEGORIES.includes(category)) {
      filter.category = category;
    }
    if (priority && PRIORITIES.includes(priority)) {
      filter.priority = priority;
    }
    if (status && STATUSES.includes(status)) {
      filter.status = status;
    }

    const [allScoped, matchedDocs] = await Promise.all([
      Ticket.find(scope).select("status priority assignee"),
      Ticket.find(filter)
        .populate("requester", "name email")
        .populate("assignee", "name email")
        .sort({ createdAt: sort === "oldest" ? 1 : -1 })
    ]);

    let result = matchedDocs;
    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      result = matchedDocs.filter(
        (t) =>
          rx.test(t.title) ||
          rx.test(t.description) ||
          rx.test(t.requester?.name || "") ||
          rx.test(`#${t.ticketNumber}`)
      );
    }

    if (sort === "priority") {
      result = [...result].sort(
        (a, b) =>
          (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0) ||
          new Date(b.createdAt) - new Date(a.createdAt)
      );
    }

    return res.status(200).json({
      tickets: result.map((doc) => serializeTicket(doc, req.user)),
      summary: buildSummary(allScoped)
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/tickets/:id — Read one ticket
router.get("/:id", async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid ticket ID." });
    }

    const ticket = await Ticket.findById(req.params.id)
      .populate("requester", "name email")
      .populate("assignee", "name email");

    if (!ticket) {
      return res.status(404).json({ error: "Ticket not found." });
    }

    if (!canSeeTicket(req.user, ticket)) {
      return res.status(403).json({ error: "You can only view your own tickets." });
    }

    return res.status(200).json({ ticket: serializeTicket(ticket, req.user) });
  } catch (err) {
    next(err);
  }
});

// POST /api/tickets — Create a ticket (starts as Open)
router.post("/", async (req, res, next) => {
  try {
    const { isValid, errors, data } = validateTicketInput(req.body);
    if (!isValid) {
      return res.status(422).json({ error: "Please fix the highlighted fields.", errors });
    }

    const ticketNumber = await nextTicketNumber();
    const ticket = await Ticket.create({
      ticketNumber,
      title: data.title,
      description: data.description,
      requester: req.user._id,
      category: data.category,
      priority: data.priority,
      assignee: null,
      status: "Open",
      comments: [],
      history: [
        {
          status: "Open",
          by: req.user._id,
          byName: req.user.name,
          at: new Date()
        }
      ]
    });

    await ticket.populate("requester", "name email");

    return res.status(201).json({
      ticket: serializeTicket(ticket, req.user),
      message: `Ticket #${ticket.ticketNumber} submitted.`
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/tickets/:id — Edit your own Open ticket
router.patch("/:id", async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid ticket ID." });
    }

    const ticket = await Ticket.findById(req.params.id)
      .populate("requester", "name email")
      .populate("assignee", "name email");

    if (!ticket) {
      return res.status(404).json({ error: "Ticket not found." });
    }

    if (ticket.requester._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "You can only edit your own tickets." });
    }

    if (ticket.status !== "Open") {
      return res.status(409).json({ error: "Only tickets that are still Open can be edited." });
    }

    const { isValid, errors, data } = validateTicketInput(req.body);
    if (!isValid) {
      return res.status(422).json({ error: "Please fix the highlighted fields.", errors });
    }

    ticket.title = data.title;
    ticket.description = data.description;
    ticket.category = data.category;
    ticket.priority = data.priority;
    await ticket.save();

    return res.status(200).json({
      ticket: serializeTicket(ticket, req.user),
      message: `Ticket #${ticket.ticketNumber} updated.`
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/tickets/:id — Delete your own Open ticket
router.delete("/:id", async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid ticket ID." });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ error: "Ticket not found." });
    }

    if (ticket.requester.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "You can only delete your own tickets." });
    }

    if (ticket.status !== "Open") {
      return res.status(409).json({ error: "Only tickets that are still Open can be deleted." });
    }

    await ticket.deleteOne();
    return res.status(200).json({ message: `Ticket #${ticket.ticketNumber} deleted.` });
  } catch (err) {
    next(err);
  }
});

// POST /api/tickets/:id/assign — Technician assigns a ticket
router.post("/:id/assign", requireRole("Technician"), async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid ticket ID." });
    }

    const technicianId = cleanText(req.body?.technicianId);
    if (!isValidObjectId(technicianId)) {
      return res.status(422).json({ error: "Choose a valid technician." });
    }

    const [ticket, technician] = await Promise.all([
      Ticket.findById(req.params.id)
        .populate("requester", "name email")
        .populate("assignee", "name email"),
      User.findOne({ _id: technicianId, role: "Technician" })
    ]);

    if (!ticket) {
      return res.status(404).json({ error: "Ticket not found." });
    }

    if (ticket.status === "Closed") {
      return res.status(409).json({ error: "Closed tickets cannot be reassigned." });
    }

    if (!technician) {
      return res.status(422).json({ error: "Choose a valid technician." });
    }

    ticket.assignee = technician._id;
    if (ticket.status === "Open") {
      ticket.status = "Assigned";
      ticket.history.push({
        status: "Assigned",
        by: req.user._id,
        byName: req.user.name,
        at: new Date()
      });
    }

    await ticket.save();
    await ticket.populate("assignee", "name email");

    return res.status(200).json({
      ticket: serializeTicket(ticket, req.user),
      message: `Ticket #${ticket.ticketNumber} assigned to ${technician.name}.`
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/tickets/:id/advance — Technician moves ticket one status forward
router.post("/:id/advance", requireRole("Technician"), async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid ticket ID." });
    }

    const ticket = await Ticket.findById(req.params.id)
      .populate("requester", "name email")
      .populate("assignee", "name email");

    if (!ticket) {
      return res.status(404).json({ error: "Ticket not found." });
    }

    const currentIndex = STATUSES.indexOf(ticket.status);
    if (currentIndex === STATUSES.length - 1) {
      return res.status(409).json({ error: "Closed tickets cannot be reopened." });
    }

    if (ticket.status === "Open" && !ticket.assignee) {
      return res.status(409).json({ error: "Assign a technician before moving this ticket." });
    }

    const nextStatus = STATUSES[currentIndex + 1];
    ticket.status = nextStatus;
    ticket.history.push({
      status: nextStatus,
      by: req.user._id,
      byName: req.user.name,
      at: new Date()
    });

    await ticket.save();

    return res.status(200).json({
      ticket: serializeTicket(ticket, req.user),
      message: `Ticket #${ticket.ticketNumber} moved to ${nextStatus}.`
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/tickets/:id/comments — Add a comment (owner or Technician)
router.post("/:id/comments", async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid ticket ID." });
    }

    const ticket = await Ticket.findById(req.params.id)
      .populate("requester", "name email")
      .populate("assignee", "name email");

    if (!ticket) {
      return res.status(404).json({ error: "Ticket not found." });
    }

    if (!canSeeTicket(req.user, ticket)) {
      return res.status(403).json({ error: "You cannot comment on this ticket." });
    }

    const { isValid, errors, data } = validateCommentInput(req.body);
    if (!isValid) {
      return res.status(422).json({ error: errors.text, errors });
    }

    ticket.comments.push({
      author: req.user._id,
      authorName: req.user.name,
      text: data.text,
      createdAt: new Date()
    });
    await ticket.save();

    return res.status(201).json({
      ticket: serializeTicket(ticket, req.user),
      message: "Comment added."
    });
  } catch (err) {
    next(err);
  }
});

export default router;
