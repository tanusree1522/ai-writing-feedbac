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

/**
 * Encrypted (TLS) database connection, needed for hosted databases such as Aiven.
 * DB_SSL_CA holds the provider's CA certificate (the text of the .pem file),
 * so the app can check it is talking to the real database server.
 */
function sslSettings() {
  const ca = process.env.DB_SSL_CA;
  if (!ca) return undefined;
  // Some dashboards store line breaks as the two characters "\n"; turn them back.
  return { ca: ca.replace(/\\n/g, "\n"), rejectUnauthorized: true };
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  jwtSecret: required("JWT_SECRET"),
  feedbackMode: process.env.FEEDBACK_MODE ?? "mock",
  // Set to 1 when running behind a hosting proxy (Render, Heroku...), so rate
  // limiting sees each visitor's real IP address instead of the proxy's.
  trustProxy: Number(process.env.TRUST_PROXY ?? 0),
  db: {
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3306),
    user: required("DB_USER"),
    password: required("DB_PASSWORD"),
    database: required("DB_NAME"),
    ssl: sslSettings(),
    // MySQL 8's default login method needs the server's public key. Fetching it
    // over an unencrypted connection is only safe when the database runs on the
    // same machine (local Docker, CI), so this is off unless .env turns it on.
    // Not needed when DB_SSL_CA is set, because the connection is encrypted.
    allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true",
  },
};
