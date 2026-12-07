// Login checks for protected routes.
//
//   router.get("/x", requireAuth, handler)                      -> any signed-in user
//   router.get("/y", requireAuth, requireRole("instructor"), h) -> instructors (and admins)
import jwt from "jsonwebtoken";
import { config } from "../config.js";

const TOKEN_LIFETIME = "8h";

export function createToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: TOKEN_LIFETIME,
  });
}

/** Reads the "Authorization: Bearer <token>" header and sets req.user. */
export function requireAuth(req, res, next) {
  const header = req.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: "Please sign in." });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: payload.id, role: payload.role };
    next();
  } catch {
    res.status(401).json({ error: "Your session has expired. Please sign in again." });
  }
}

/** Allows the listed roles. Admins are always allowed. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (req.user.role === "admin" || roles.includes(req.user.role)) {
      return next();
    }
    res.status(403).json({ error: "You do not have access to this page." });
  };
}
