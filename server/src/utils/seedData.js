import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { Ticket } from "../models/Ticket.js";

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

/**
 * Seeds the MongoDB database with the same demo accounts and tickets
 * carried forward from Assignment 2.
 */
export async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Ticket.deleteMany({});
    await User.deleteMany({});
  }

  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !reset) {
    return { skipped: true, users: existingUsers, tickets: await Ticket.countDocuments() };
  }

  const passwordHash = await bcrypt.hash("helpdesk123", 10);

  const userRows = [
    { key: "wasi", name: "Wasi Ullah", email: "wasi@nust.edu.pk", role: "Technician" },
    { key: "sara", name: "Sara Malik", email: "sara@nust.edu.pk", role: "Technician" },
    { key: "ayesha", name: "Ayesha Khan", email: "ayesha@nust.edu.pk", role: "Requester" },
    { key: "bilal", name: "Bilal Ahmed", email: "bilal@nust.edu.pk", role: "Requester" },
    { key: "nadia", name: "Dr. Nadia Iqbal", email: "nadia@nust.edu.pk", role: "Requester" },
    { key: "usman", name: "Usman Tariq", email: "usman@nust.edu.pk", role: "Requester" },
    { key: "fatima", name: "Fatima Zahra", email: "fatima@nust.edu.pk", role: "Requester" },
    { key: "hamza", name: "Hamza Ali", email: "hamza@nust.edu.pk", role: "Requester" }
  ];

  const usersByKey = {};
  for (const row of userRows) {
    const user = await User.create({
      name: row.name,
      email: row.email,
      passwordHash,
      role: row.role
    });
    usersByKey[row.key] = user;
  }

  const makeComment = (key, text, h) => ({
    author: usersByKey[key]._id,
    authorName: usersByKey[key].name,
    text,
    createdAt: hoursAgo(h)
  });

  const makeHistory = (status, key, h) => ({
    status,
    by: usersByKey[key]._id,
    byName: usersByKey[key].name,
    at: hoursAgo(h)
  });

  const ticketRows = [
    {
      ticketNumber: 101,
      title: "Campus Wi-Fi drops every hour",
      description: "Library floor 2 loses connection roughly hourly.",
      requester: usersByKey.ayesha._id,
      category: "Network",
      priority: "High",
      assignee: usersByKey.wasi._id,
      status: "In Progress",
      createdAt: hoursAgo(50),
      updatedAt: hoursAgo(5),
      comments: [
        makeComment("wasi", "Access point firmware is outdated. Updating tonight.", 20),
        makeComment("ayesha", "Thanks, still happening this morning.", 5)
      ],
      history: [
        makeHistory("Open", "ayesha", 50),
        makeHistory("Assigned", "wasi", 46),
        makeHistory("In Progress", "wasi", 20)
      ]
    },
    {
      ticketNumber: 102,
      title: "Cannot log in to student portal",
      description: "Password reset email never arrives.",
      requester: usersByKey.bilal._id,
      category: "Account/Access",
      priority: "Urgent",
      assignee: null,
      status: "Open",
      createdAt: hoursAgo(2),
      updatedAt: hoursAgo(2),
      comments: [],
      history: [makeHistory("Open", "bilal", 2)]
    },
    {
      ticketNumber: 103,
      title: "Projector in Room B14 has no signal",
      description: "HDMI input shows nothing, tried two laptops.",
      requester: usersByKey.nadia._id,
      category: "Hardware",
      priority: "Medium",
      assignee: usersByKey.wasi._id,
      status: "Resolved",
      createdAt: hoursAgo(72),
      updatedAt: hoursAgo(10),
      comments: [
        makeComment("wasi", "Replaced the HDMI cable. Please confirm it works.", 10)
      ],
      history: [
        makeHistory("Open", "nadia", 72),
        makeHistory("Assigned", "wasi", 70),
        makeHistory("In Progress", "wasi", 30),
        makeHistory("Resolved", "wasi", 10)
      ]
    },
    {
      ticketNumber: 104,
      title: "Install MATLAB on lab PCs",
      description: "Need MATLAB 2025 on lab 3 machines for next week.",
      requester: usersByKey.usman._id,
      category: "Software",
      priority: "Low",
      assignee: usersByKey.sara._id,
      status: "Assigned",
      createdAt: hoursAgo(26),
      updatedAt: hoursAgo(24),
      comments: [],
      history: [
        makeHistory("Open", "usman", 26),
        makeHistory("Assigned", "sara", 24)
      ]
    },
    {
      ticketNumber: 105,
      title: "Shared mailbox not syncing",
      description: "Admissions mailbox stopped updating on phones.",
      requester: usersByKey.fatima._id,
      category: "Email",
      priority: "Urgent",
      assignee: null,
      status: "Open",
      createdAt: hoursAgo(1),
      updatedAt: hoursAgo(1),
      comments: [],
      history: [makeHistory("Open", "fatima", 1)]
    },
    {
      ticketNumber: 106,
      title: "Printer jams on 3rd floor",
      description: "Paper jam every few pages since Monday.",
      requester: usersByKey.hamza._id,
      category: "Hardware",
      priority: "Low",
      assignee: usersByKey.wasi._id,
      status: "Closed",
      createdAt: hoursAgo(120),
      updatedAt: hoursAgo(80),
      comments: [
        makeComment("hamza", "Works now, thank you.", 80)
      ],
      history: [
        makeHistory("Open", "hamza", 120),
        makeHistory("Assigned", "wasi", 118),
        makeHistory("In Progress", "wasi", 100),
        makeHistory("Resolved", "wasi", 90),
        makeHistory("Closed", "hamza", 80)
      ]
    }
  ];

  // Disable automatic timestamp overwrite so seeded createdAt/updatedAt are preserved
  await Ticket.collection.insertMany(
    ticketRows.map((t) => ({
      ...t,
      comments: t.comments.map((c) => ({ ...c, _id: undefined })),
      __v: 0
    }))
  );

  // Ensure Mongoose assigns _id to embedded comments if needed
  const inserted = await Ticket.find({});
  for (const doc of inserted) {
    let dirty = false;
    for (const c of doc.comments) {
      if (!c._id) {
        c._id = undefined;
        dirty = true;
      }
    }
    if (dirty) {
      await doc.save();
    }
  }

  return {
    skipped: false,
    users: userRows.length,
    tickets: ticketRows.length
  };
}
