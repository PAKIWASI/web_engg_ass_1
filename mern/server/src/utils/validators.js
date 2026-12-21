import mongoose from "mongoose";
import { CATEGORIES, PRIORITIES } from "../config/constants.js";

export function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

export function validateTicketInput(body = {}) {
  const errors = {};
  const title = cleanText(body.title);
  const description = cleanText(body.description);
  const category = cleanText(body.category);
  const priority = cleanText(body.priority);

  if (title.length < 5 || title.length > 80) {
    errors.title = "Title must be 5 to 80 characters.";
  }

  if (description.length < 15 || description.length > 1000) {
    errors.description = "Description must be 15 to 1000 characters.";
  }

  if (!CATEGORIES.includes(category)) {
    errors.category = "Choose a category from the list.";
  }

  if (!PRIORITIES.includes(priority)) {
    errors.priority = "Choose a priority from the list.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: { title, description, category, priority }
  };
}

export function validateCommentInput(body = {}) {
  const errors = {};
  const text = cleanText(body.text);

  if (text.length === 0) {
    errors.text = "Write a comment first.";
  } else if (text.length > 300) {
    errors.text = "Comments can be at most 300 characters.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: { text }
  };
}

export function validateRegisterInput(body = {}) {
  const errors = {};
  const name = cleanText(body.name);
  const email = cleanText(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";

  if (name.length < 2 || name.length > 80) {
    errors.name = "Name must be 2 to 80 characters.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (password.length < 8 || password.length > 100) {
    errors.password = "Password must be at least 8 characters.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: { name, email, password }
  };
}

export function validateLoginInput(body = {}) {
  const errors = {};
  const email = cleanText(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";

  if (!email) {
    errors.email = "Email is required.";
  }
  if (!password) {
    errors.password = "Password is required.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: { email, password }
  };
}
