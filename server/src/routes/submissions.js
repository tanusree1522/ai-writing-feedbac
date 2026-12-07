// Student routes: submit a draft for feedback, list past drafts, rate feedback.
import { Router } from "express";
import { z } from "zod";
import { query } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { FeedbackUnavailableError, generateFeedback } from "../services/feedback.js";
import { logEvent } from "../services/events.js";

export const submissionsRouter = Router();
submissionsRouter.use(requireAuth);

const MAX_WORDS = 2000;

const submissionSchema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(200),
  body: z.string().trim().min(1, "Write something first."),
});

function countWords(text) {
  return text.split(/\s+/).filter(Boolean).length;
}

submissionsRouter.post("/", async (req, res) => {
  const parsed = submissionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }
  const { title, body } = parsed.data;
  const wordCount = countWords(body);
  if (wordCount > MAX_WORDS) {
    return res.status(400).json({ error: `Drafts can be up to ${MAX_WORDS} words.` });
  }

  const saved = await query(
    "INSERT INTO submissions (user_id, title, body, word_count) VALUES (?, ?, ?, ?)",
    [req.user.id, title, body, wordCount],
  );
  const submissionId = saved.insertId;
  await logEvent(req.user.id, "feedback_requested", { submissionId, wordCount });

  const startedAt = Date.now();
  let feedback;
  try {
    feedback = await generateFeedback({ title, body });
  } catch (err) {
    await logEvent(req.user.id, "feedback_failed", { submissionId });
    if (err instanceof FeedbackUnavailableError) {
      return res.status(502).json({ error: err.message, submissionId });
    }
    throw err;
  }

  const stored = await query(
    "INSERT INTO feedback (submission_id, prompt_version, model, result) VALUES (?, ?, ?, ?)",
    [submissionId, feedback.promptVersion, feedback.model, JSON.stringify(feedback.result)],
  );
  await logEvent(req.user.id, "feedback_received", {
    submissionId,
    promptVersion: feedback.promptVersion,
    secondsToFeedback: Math.round((Date.now() - startedAt) / 1000),
  });

  res.status(201).json({
    submission: { id: submissionId, title, wordCount },
    feedback: { id: stored.insertId, ...feedback.result },
  });
});

// The signed-in student's own drafts, newest first, with their latest feedback.
submissionsRouter.get("/", async (req, res) => {
  const rows = await query(
    `SELECT s.id, s.title, s.word_count AS wordCount, s.created_at AS createdAt,
            f.id AS feedbackId, f.result AS feedback, f.student_rating AS rating
       FROM submissions s
       LEFT JOIN feedback f ON f.submission_id = s.id
      WHERE s.user_id = ?
      ORDER BY s.created_at DESC`,
    [req.user.id],
  );
  res.json({ submissions: rows });
});

const ratingSchema = z.object({ rating: z.number().int().min(1).max(5) });

submissionsRouter.post("/feedback/:feedbackId/rating", async (req, res) => {
  const parsed = ratingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Rating must be a whole number from 1 to 5." });
  }
  const feedbackId = Number(req.params.feedbackId);

  // The join makes sure students can only rate feedback on their own drafts.
  const result = await query(
    `UPDATE feedback f JOIN submissions s ON s.id = f.submission_id
        SET f.student_rating = ?
      WHERE f.id = ? AND s.user_id = ?`,
    [parsed.data.rating, feedbackId, req.user.id],
  );
  if (result.affectedRows === 0) {
    return res.status(404).json({ error: "Feedback not found." });
  }
  await logEvent(req.user.id, "feedback_rated", { feedbackId, rating: parsed.data.rating });
  res.json({ ok: true });
});
