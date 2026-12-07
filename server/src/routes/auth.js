// Account routes: register, sign in, and "who am I".
import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { query } from "../db/pool.js";
import { createToken, requireAuth } from "../middleware/auth.js";

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email().max(255),
  displayName: z.string().trim().min(1).max(100),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// Only these columns are ever sent to the browser (never password_hash).
function publicUser(row) {
  return { id: row.id, email: row.email, displayName: row.display_name, role: row.role };
}

// New accounts are always students. An admin can change roles later.
authRouter.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }
  const { email, displayName, password } = parsed.data;

  const existing = await query("SELECT id FROM users WHERE email = ?", [email]);
  if (existing.length > 0) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const result = await query(
    "INSERT INTO users (email, display_name, password_hash) VALUES (?, ?, ?)",
    [email, displayName, passwordHash],
  );

  const user = { id: result.insertId, email, display_name: displayName, role: "student" };
  res.status(201).json({ token: createToken(user), user: publicUser(user) });
});

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Enter your email and password." });
  }
  const { email, password } = parsed.data;

  const [user] = await query("SELECT * FROM users WHERE email = ?", [email]);
  const passwordMatches = user && (await bcrypt.compare(password, user.password_hash));
  if (!passwordMatches) {
    // Same message either way, so the form doesn't reveal which emails exist.
    return res.status(401).json({ error: "Email or password is incorrect." });
  }

  res.json({ token: createToken(user), user: publicUser(user) });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const [user] = await query("SELECT * FROM users WHERE id = ?", [req.user.id]);
  if (!user) {
    return res.status(404).json({ error: "Account not found." });
  }
  res.json({ user: publicUser(user) });
});
