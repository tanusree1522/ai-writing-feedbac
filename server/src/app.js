// Builds the Express app. Kept separate from index.js so tests can use it
// without starting a real server.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { config } from "./config.js";
import { authRouter } from "./routes/auth.js";
import { adminRouter } from "./routes/admin.js";
import { submissionsRouter } from "./routes/submissions.js";
import { eventsRouter } from "./routes/events.js";
import { analyticsRouter } from "./routes/analytics.js";

// The built React app (client/dist). It exists after `npm run build` in client/,
// which is what the deployed server does; in local development Vite serves it instead.
const clientDist = fileURLToPath(new URL("../../client/dist", import.meta.url));

export function createApp() {
  const app = express();
  app.set("trust proxy", config.trustProxy);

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
  app.use("/api", (req, res) => res.status(404).json({ error: "Not found." }));

  // In production, the same server also sends the web pages. Any other GET
  // (like /write or /dashboard) gets index.html, and React Router shows the page.
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((req, res, next) => {
      if (req.method !== "GET") return next();
      res.sendFile("index.html", { root: clientDist });
    });
  }

  app.use((req, res) => res.status(404).json({ error: "Not found." }));

  // Last stop for unexpected errors: log details on the server, send a plain message.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: "Something went wrong on our side. Please try again." });
  });

  return app;
}
