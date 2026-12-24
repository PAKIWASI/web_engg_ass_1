import express from "express";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

// GET /api/users/technicians — List technicians for assignment dropdowns
router.get("/technicians", requireAuth, async (req, res, next) => {
  try {
    const technicians = await User.find({ role: "Technician" })
      .sort({ name: 1 })
      .select("_id name email role");

    return res.status(200).json({
      technicians: technicians.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        role: u.role
      }))
    });
  } catch (err) {
    next(err);
  }
});

export default router;
