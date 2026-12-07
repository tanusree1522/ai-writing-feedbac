// A shared MySQL connection pool. Every query in the app goes through here.
// Always pass values as parameters (the `?` placeholders) — never build SQL
// with string concatenation, which would allow SQL injection.
// mysql2 returns JSON columns already parsed into objects.
import mysql from "mysql2/promise";
import { config } from "../config.js";

export const pool = mysql.createPool({
  ...config.db,
  connectionLimit: 10,
});

/** Run a query and return the result rows. */
export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}
