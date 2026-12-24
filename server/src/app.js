import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import ticketRoutes from "./routes/tickets.js";

export function createApp() {
  const app = express();
  const allowedOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
  const trustProxy = Number(process.env.TRUST_PROXY);
  if (Number.isInteger(trustProxy) && trustProxy > 0) {
    app.set("trust proxy", trustProxy);
  }

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigin,
      credentials: true
    })
  );
  app.use(express.json({ limit: "200kb" }));
  app.use(cookieParser());

  app.get("/api/health", (req, res) => {
    const dbStates = ["disconnected", "connected", "connecting", "disconnecting"];
    res.status(200).json({
      status: "ok",
      database: dbStates[mongoose.connection.readyState] || "unknown",
      timestamp: new Date().toISOString()
    });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/tickets", ticketRoutes);

  // Unknown API route
  app.use("/api", (req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });

  // Malformed JSON & fallback error handler
  app.use((err, req, res, next) => {
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Send valid JSON." });
    }
    if (err?.name === "ValidationError") {
      return res.status(422).json({ error: "Validation failed." });
    }
    console.error(err);
    return res.status(500).json({ error: "Internal server error." });
  });

  return app;
}
