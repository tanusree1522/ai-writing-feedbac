// Admin-only routes: list users and change their role.
import { Router } from "express";
import { z } from "zod";
import { query } from "../db/pool.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole("admin"));

adminRouter.get("/users", async (req, res) => {
  const users = await query(
    "SELECT id, email, display_name AS displayName, role, created_at AS createdAt FROM users ORDER BY created_at",
  );
  res.json({ users });
});

const roleSchema = z.object({ role: z.enum(["student", "instructor", "admin"]) });

adminRouter.patch("/users/:id/role", async (req, res) => {
  const parsed = roleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Role must be student, instructor or admin." });
  }
  const userId = Number(req.params.id);
  if (userId === req.user.id) {
    return res.status(400).json({ error: "You cannot change your own role." });
  }

  const result = await query("UPDATE users SET role = ? WHERE id = ?", [parsed.data.role, userId]);
  if (result.affectedRows === 0) {
    return res.status(404).json({ error: "User not found." });
  }
  res.json({ ok: true });
});
