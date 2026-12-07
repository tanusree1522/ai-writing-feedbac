// Creates the database tables from schema.sql.
// Usage: npm run db:init
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { pool } from "./pool.js";

const schemaPath = new URL("./schema.sql", import.meta.url);

export async function initDatabase() {
  const sql = await readFile(schemaPath, "utf8");
  // Remove comment lines, then split into one statement per semicolon.
  const statements = sql
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const statement of statements) {
    await pool.query(statement);
  }
}

// Only run when called as a script (not when imported by the tests).
const isRunDirectly = import.meta.url === pathToFileURL(process.argv[1]).href;
if (isRunDirectly) {
  try {
    await initDatabase();
    console.log("Database tables are ready.");
  } catch (err) {
    console.error("Could not create tables:", err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
