// Writes one row to the behavior log. Used by the routes when something
// happens on the server, and by POST /api/events for things the browser sees.
import { query } from "../db/pool.js";

// The full list of event types. Keeping it short and fixed makes the log
// easy to analyze, and stops the browser from inventing new types.
export const EVENT_TYPES = [
  "page_view",
  "draft_started",
  "feedback_requested",
  "feedback_received",
  "feedback_failed",
  "feedback_viewed",
  "feedback_rated",
];

export async function logEvent(userId, eventType, details = null) {
  if (!EVENT_TYPES.includes(eventType)) {
    throw new Error(`Unknown event type: ${eventType}`);
  }
  await query("INSERT INTO events (user_id, event_type, details) VALUES (?, ?, ?)", [
    userId,
    eventType,
    details === null ? null : JSON.stringify(details),
  ]);
}
