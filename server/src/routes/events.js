// Lets the browser log things only it can see, such as page views.
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { logEvent } from "../services/events.js";

export const eventsRouter = Router();

// Only these types may come from the browser; the rest are logged by the server.
const BROWSER_EVENT_TYPES = ["page_view", "draft_started", "feedback_viewed"];

const eventSchema = z.object({
  eventType: z.enum(BROWSER_EVENT_TYPES),
  // Small flat facts only: e.g. { page: "write" }. Never the student's text.
  details: z
    .record(z.union([z.string().max(100), z.number(), z.boolean()]))
    .refine((d) => Object.keys(d).length <= 10, "Too many details.")
    .optional(),
});

eventsRouter.post("/", requireAuth, async (req, res) => {
  const parsed = eventSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Unknown or invalid event." });
  }
  await logEvent(req.user.id, parsed.data.eventType, parsed.data.details ?? null);
  res.status(204).end();
});
