// Builds the Express app. Kept separate from index.js so tests can use it
// without starting a real server.
import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { config } from "./config.js";
import { authRouter } from "./routes/auth.js";
import { adminRouter } from "./routes/admin.js";
import { submissionsRouter } from "./routes/submissions.js";
import { eventsRouter } from "./routes/events.js";
import { analyticsRouter } from "./routes/analytics.js";

export function createApp() {
  const app = express();

  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: "100kb" }));

  // Slow down password guessing on the sign-in routes.
  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 50 });

  app.get("/api/health", (req, res) => res.json({ ok: true }));
  app.use("/api/auth", authLimiter, authRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/submissions", submissionsRouter);
  app.use("/api/events", eventsRouter);
  app.use("/api/analytics", analyticsRouter);

  app.use((req, res) => res.status(404).json({ error: "Not found." }));

  // Last stop for unexpected errors: log details on the server, send a plain message.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: "Something went wrong on our side. Please try again." });
  });

  return app;
}
