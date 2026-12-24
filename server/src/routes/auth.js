import express from "express";
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import {
  COOKIE_NAME,
  getCookieOptions,
  requireAuth,
  signToken
} from "../middleware/auth.js";
import {
  validateLoginInput,
  validateRegisterInput
} from "../utils/validators.js";

const router = express.Router();

// POST /api/auth/register — Self-registration (always creates a Requester)
router.post("/register", async (req, res, next) => {
  try {
    const { isValid, errors, data } = validateRegisterInput(req.body);
    if (!isValid) {
      return res.status(422).json({ error: "Please fix the highlighted fields.", errors });
    }

    const existing = await User.findOne({ email: data.email });
    if (existing) {
      return res.status(409).json({
        error: "An account with this email already exists.",
        errors: { email: "This email is already registered." }
      });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash,
      role: "Requester"
    });

    const token = signToken(user);
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    return res.status(201).json({
      user: user.toSafeJSON(),
      token
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login — Authenticate user and issue JWT cookie + token
router.post("/login", async (req, res, next) => {
  try {
    const { isValid, errors, data } = validateLoginInput(req.body);
    if (!isValid) {
      return res.status(422).json({ error: "Email and password are required.", errors });
    }

    const user = await User.findOne({ email: data.email }).select("+passwordHash");
    if (!user) {
      return res.status(401).json({ error: "Incorrect email or password." });
    }

    const ok = await bcrypt.compare(data.password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: "Incorrect email or password." });
    }

    const token = signToken(user);
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    return res.status(200).json({
      user: user.toSafeJSON(),
      token
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout — Clear auth cookie
router.post("/logout", (req, res) => {
  res.clearCookie(COOKIE_NAME, getCookieOptions());
  return res.status(200).json({ message: "Logged out." });
});

// GET /api/auth/me — Return currently logged-in user
router.get("/me", requireAuth, (req, res) => {
  return res.status(200).json({ user: req.user.toSafeJSON() });
});

export default router;
