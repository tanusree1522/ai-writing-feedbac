// Instructor dashboard data. Everything here is a count or an average,
// computed in SQL so the browser only receives what the charts need.
import { Router } from "express";
import { query } from "../db/pool.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const analyticsRouter = Router();
analyticsRouter.use(requireAuth, requireRole("instructor"));

// Headline numbers for the top of the dashboard.
analyticsRouter.get("/summary", async (req, res) => {
  const [row] = await query(
    `SELECT
       (SELECT COUNT(*) FROM users WHERE role = 'student')        AS students,
       (SELECT COUNT(*) FROM submissions)                         AS submissions,
       (SELECT ROUND(AVG(word_count)) FROM submissions)           AS avgWordCount,
       (SELECT ROUND(AVG(student_rating), 1) FROM feedback)       AS avgRating`,
  );
  res.json(row);
});

// Number of each event type per day over the last 30 days (for a line chart).
analyticsRouter.get("/activity", async (req, res) => {
  const rows = await query(
    `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day, event_type AS eventType, COUNT(*) AS count
       FROM events
      WHERE created_at >= NOW() - INTERVAL 30 DAY
      GROUP BY day, event_type
      ORDER BY day`,
  );
  res.json({ activity: rows });
});

// Average score in each writing area, by prompt version (for a bar chart).
analyticsRouter.get("/scores", async (req, res) => {
  const rows = await query(
    `SELECT prompt_version AS promptVersion,
            COUNT(*) AS feedbackCount,
            ROUND(AVG(result->>'$.scores.thesis'), 2)       AS thesis,
            ROUND(AVG(result->>'$.scores.evidence'), 2)     AS evidence,
            ROUND(AVG(result->>'$.scores.organization'), 2) AS organization,
            ROUND(AVG(result->>'$.scores.clarity'), 2)      AS clarity
       FROM feedback
      GROUP BY prompt_version
      ORDER BY prompt_version`,
  );
  res.json({ scores: rows });
});

// One row per student: how often they used the tool. Names, not drafts.
analyticsRouter.get("/students", async (req, res) => {
  const rows = await query(
    `SELECT u.id, u.display_name AS displayName,
            COUNT(DISTINCT s.id) AS submissions,
            MAX(s.created_at)    AS lastSubmission
       FROM users u
       LEFT JOIN submissions s ON s.user_id = u.id
      WHERE u.role = 'student'
      GROUP BY u.id, u.display_name
      ORDER BY submissions DESC`,
  );
  res.json({ students: rows });
});
