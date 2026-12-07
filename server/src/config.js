// Reads settings from environment variables in one place,
// so the rest of the code never touches process.env directly.
import "dotenv/config";

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  jwtSecret: required("JWT_SECRET"),
  feedbackMode: process.env.FEEDBACK_MODE ?? "mock",
  db: {
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3306),
    user: required("DB_USER"),
    password: required("DB_PASSWORD"),
    database: required("DB_NAME"),
    // MySQL 8's default login method needs the server's public key. Fetching it
    // over an unencrypted connection is only safe when the database runs on the
    // same machine (local Docker, CI), so this is off unless .env turns it on.
    allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true",
  },
};
