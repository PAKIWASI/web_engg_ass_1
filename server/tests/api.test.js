import { before, after, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";
import { connectDb, disconnectDb } from "../src/config/db.js";
import { seedDatabase } from "../src/utils/seedData.js";
import { Ticket } from "../src/models/Ticket.js";
import { User } from "../src/models/User.js";

const app = createApp();

async function loginAs(email, password = "helpdesk123") {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email, password });
  assert.equal(res.status, 200, `Login failed for ${email}: ${JSON.stringify(res.body)}`);
  return { token: res.body.token, user: res.body.user };
}

before(async () => {
  await connectDb({ uri: "", ephemeral: true });
});

after(async () => {
  await disconnectDb();
});

beforeEach(async () => {
  await seedDatabase({ reset: true });
});

describe("Authentication & Health", () => {
  it("reports API and DB health", async () => {
    const res = await request(app).get("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.status, "ok");
    assert.equal(res.body.database, "connected");
  });

  it("blocks unauthenticated access to tickets (401)", async () => {
    const res = await request(app).get("/api/tickets");
    assert.equal(res.status, 401);
  });

  it("rejects wrong password (401)", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "ayesha@nust.edu.pk", password: "wrongpassword" });
    assert.equal(res.status, 401);
  });

  it("registers a new Requester and rejects duplicate email (201 / 409)", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Zainab Ali",
      email: "zainab@nust.edu.pk",
      password: "securepassword1"
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, "Requester");

    const dup = await request(app).post("/api/auth/register").send({
      name: "Zainab Again",
      email: "zainab@nust.edu.pk",
      password: "securepassword1"
    });
    assert.equal(dup.status, 409);
  });
});

describe("Ticket CRUD, Validation & Authorization", () => {
  it("scopes list to owner for Requesters and returns all for Technicians", async () => {
    const ayesha = await loginAs("ayesha@nust.edu.pk");
    const wasi = await loginAs("wasi@nust.edu.pk");

    const reqRes = await request(app)
      .get("/api/tickets")
      .set("Authorization", `Bearer ${ayesha.token}`);
    assert.equal(reqRes.status, 200);
    assert.equal(reqRes.body.tickets.length, 1);
    assert.equal(reqRes.body.tickets[0].ticketNumber, 101);

    const techRes = await request(app)
      .get("/api/tickets")
      .set("Authorization", `Bearer ${wasi.token}`);
    assert.equal(techRes.status, 200);
    assert.equal(techRes.body.tickets.length, 6);
  });

  it("validates ticket creation input on server (422)", async () => {
    const ayesha = await loginAs("ayesha@nust.edu.pk");
    const res = await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${ayesha.token}`)
      .send({
        title: "   ",
        description: "short",
        category: "NotReal",
        priority: "Extreme"
      });
    assert.equal(res.status, 422);
    assert.ok(res.body.errors.title);
    assert.ok(res.body.errors.description);
    assert.ok(res.body.errors.category);
    assert.ok(res.body.errors.priority);
  });

  it("lets owner create, edit, comment on, and delete an Open ticket", async () => {
    const ayesha = await loginAs("ayesha@nust.edu.pk");

    const created = await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${ayesha.token}`)
      .send({
        title: "Lab 2 keyboard broken",
        description: "Several keys on workstation 12 do not respond.",
        category: "Hardware",
        priority: "Medium"
      });
    assert.equal(created.status, 201);
    assert.equal(created.body.ticket.status, "Open");
    const id = created.body.ticket.id;

    const updated = await request(app)
      .patch(`/api/tickets/${id}`)
      .set("Authorization", `Bearer ${ayesha.token}`)
      .send({
        title: "Lab 2 keyboard & mouse broken",
        description: "Several keys on workstation 12 and mouse wheel fail.",
        category: "Hardware",
        priority: "High"
      });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.ticket.priority, "High");

    const commented = await request(app)
      .post(`/api/tickets/${id}/comments`)
      .set("Authorization", `Bearer ${ayesha.token}`)
      .send({ text: "Tried unplugging and reconnecting already." });
    assert.equal(commented.status, 201);
    assert.equal(commented.body.ticket.comments.length, 1);

    const deleted = await request(app)
      .delete(`/api/tickets/${id}`)
      .set("Authorization", `Bearer ${ayesha.token}`);
    assert.equal(deleted.status, 200);
  });

  it("blocks requester from editing/deleting another user's ticket (403)", async () => {
    const ayesha = await loginAs("ayesha@nust.edu.pk");
    const bilalTicket = await Ticket.findOne({ ticketNumber: 102 });

    const editRes = await request(app)
      .patch(`/api/tickets/${bilalTicket._id}`)
      .set("Authorization", `Bearer ${ayesha.token}`)
      .send({
        title: "Tampered title",
        description: "Attempting unauthorized edit on another user ticket.",
        category: "Network",
        priority: "Low"
      });
    assert.equal(editRes.status, 403);

    const delRes = await request(app)
      .delete(`/api/tickets/${bilalTicket._id}`)
      .set("Authorization", `Bearer ${ayesha.token}`);
    assert.equal(delRes.status, 403);
  });

  it("blocks requester from assigning or advancing tickets (403)", async () => {
    const bilal = await loginAs("bilal@nust.edu.pk");
    const tech = await User.findOne({ email: "wasi@nust.edu.pk" });
    const ticket = await Ticket.findOne({ ticketNumber: 102 });

    const assignRes = await request(app)
      .post(`/api/tickets/${ticket._id}/assign`)
      .set("Authorization", `Bearer ${bilal.token}`)
      .send({ technicianId: tech._id.toString() });
    assert.equal(assignRes.status, 403);

    const advRes = await request(app)
      .post(`/api/tickets/${ticket._id}/advance`)
      .set("Authorization", `Bearer ${bilal.token}`);
    assert.equal(advRes.status, 403);
  });
});

describe("Assigned Business Rules & Analytics", () => {
  it("blocks advancing an unassigned ticket (409)", async () => {
    const wasi = await loginAs("wasi@nust.edu.pk");
    const openTicket = await Ticket.findOne({ ticketNumber: 102 });

    const res = await request(app)
      .post(`/api/tickets/${openTicket._id}/advance`)
      .set("Authorization", `Bearer ${wasi.token}`);
    assert.equal(res.status, 409);
  });

  it("assigns and moves forward sequentially, then blocks reopening/reassigning Closed tickets", async () => {
    const wasi = await loginAs("wasi@nust.edu.pk");
    const techUser = await User.findOne({ email: "wasi@nust.edu.pk" });
    const ticket = await Ticket.findOne({ ticketNumber: 102 });

    const assign = await request(app)
      .post(`/api/tickets/${ticket._id}/assign`)
      .set("Authorization", `Bearer ${wasi.token}`)
      .send({ technicianId: techUser._id.toString() });
    assert.equal(assign.status, 200);
    assert.equal(assign.body.ticket.status, "Assigned");

    for (const expected of ["In Progress", "Resolved", "Closed"]) {
      const adv = await request(app)
        .post(`/api/tickets/${ticket._id}/advance`)
        .set("Authorization", `Bearer ${wasi.token}`);
      assert.equal(adv.status, 200);
      assert.equal(adv.body.ticket.status, expected);
    }

    const reopen = await request(app)
      .post(`/api/tickets/${ticket._id}/advance`)
      .set("Authorization", `Bearer ${wasi.token}`);
    assert.equal(reopen.status, 409);

    const reassign = await request(app)
      .post(`/api/tickets/${ticket._id}/assign`)
      .set("Authorization", `Bearer ${wasi.token}`)
      .send({ technicianId: techUser._id.toString() });
    assert.equal(reassign.status, 409);
  });

  it("blocks deleting or editing a non-Open ticket (409)", async () => {
    const ayesha = await loginAs("ayesha@nust.edu.pk");
    const inProgress = await Ticket.findOne({ ticketNumber: 101 });

    const del = await request(app)
      .delete(`/api/tickets/${inProgress._id}`)
      .set("Authorization", `Bearer ${ayesha.token}`);
    assert.equal(del.status, 409);
  });

  it("returns analytics summary and technician workload (200)", async () => {
    const wasi = await loginAs("wasi@nust.edu.pk");
    const res = await request(app)
      .get("/api/tickets/analytics")
      .set("Authorization", `Bearer ${wasi.token}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 6);
    assert.equal(res.body.byStatus.Open, 2);
    assert.ok(Array.isArray(res.body.technicianWorkload));
    assert.ok(res.body.avgResolutionHours !== null);
  });

  it("handles malformed ObjectId cleanly without crashing (400)", async () => {
    const wasi = await loginAs("wasi@nust.edu.pk");
    const res = await request(app)
      .get("/api/tickets/not-an-object-id")
      .set("Authorization", `Bearer ${wasi.token}`);
    assert.equal(res.status, 400);
  });
});
