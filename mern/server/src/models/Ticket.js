import mongoose from "mongoose";
import { CATEGORIES, PRIORITIES, STATUSES } from "../config/constants.js";

const commentSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    authorName: {
      type: String,
      required: true,
      trim: true
    },
    text: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 300
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: true }
);

const historySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: STATUSES,
      required: true
    },
    by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    byName: {
      type: String,
      required: true,
      trim: true
    },
    at: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: Number,
      unique: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 80
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 15,
      maxlength: 1000
    },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    category: {
      type: String,
      enum: CATEGORIES,
      required: true,
      index: true
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      required: true,
      index: true
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true
    },
    status: {
      type: String,
      enum: STATUSES,
      default: "Open",
      required: true,
      index: true
    },
    comments: {
      type: [commentSchema],
      default: []
    },
    history: {
      type: [historySchema],
      default: []
    }
  },
  { timestamps: true }
);

ticketSchema.index({ createdAt: -1 });

export const Ticket = mongoose.model("Ticket", ticketSchema);
