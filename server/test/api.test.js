// End-to-end API tests. They need a running MySQL database (see README) and
// FEEDBACK_MODE=mock so no real AI calls are made. Run with: npm test
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";
import { initDatabase } from "../src/db/init.js";
import { pool, query } from "../src/db/pool.js";

const app = createApp();
const unique = Date.now(); // keeps test emails from clashing between runs

async function register(name) {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ email: `${name}-${unique}@example.edu`, displayName: name, password: "a-good-password" });
  assert.equal(res.status, 201, res.text);
  return res.body;
}

let student;
let instructor;

before(async () => {
  await initDatabase();
  student = await register("student");
  const created = await register("instructor");
  await query("UPDATE users SET role = 'instructor' WHERE id = ?", [created.user.id]);
  // Sign in again so the token carries the new role.
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email: created.user.email, password: "a-good-password" });
  instructor = res.body;
});

after(() => pool.end());

describe("accounts", () => {
  test("new accounts are students and never expose the password hash", () => {
    assert.equal(student.user.role, "student");
    assert.equal(student.user.passwordHash, undefined);
    assert.equal(student.user.password_hash, undefined);
  });

  test("wrong password is rejected", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: student.user.email, password: "not-the-password" });
    assert.equal(res.status, 401);
  });

  test("protected routes need a token", async () => {
    const res = await request(app).get("/api/submissions");
    assert.equal(res.status, 401);
  });
});

describe("submissions and feedback", () => {
  test("a student gets structured feedback and it is logged", async () => {
    const res = await request(app)
      .post("/api/submissions")
      .set("Authorization", `Bearer ${student.token}`)
      .send({ title: "Desert heat", body: "Tucson summers are getting longer every decade." });
    assert.equal(res.status, 201, res.text);
    assert.ok(res.body.feedback.summary);
    assert.equal(typeof res.body.feedback.scores.clarity, "number");

    const events = await query(
      "SELECT event_type FROM events WHERE user_id = ? ORDER BY id",
      [student.user.id],
    );
    const types = events.map((e) => e.event_type);
    assert.ok(types.includes("feedback_requested"));
    assert.ok(types.includes("feedback_received"));
  });

  test("a student can rate their own feedback", async () => {
    const list = await request(app)
      .get("/api/submissions")
      .set("Authorization", `Bearer ${student.token}`);
    const feedbackId = list.body.submissions[0].feedbackId;

    const res = await request(app)
      .post(`/api/submissions/feedback/${feedbackId}/rating`)
      .set("Authorization", `Bearer ${student.token}`)
      .send({ rating: 4 });
    assert.equal(res.status, 200);
  });
});

describe("roles", () => {
  test("students cannot see the instructor dashboard", async () => {
    const res = await request(app)
      .get("/api/analytics/summary")
      .set("Authorization", `Bearer ${student.token}`);
    assert.equal(res.status, 403);
  });

  test("instructors can see the dashboard", async () => {
    const res = await request(app)
      .get("/api/analytics/summary")
      .set("Authorization", `Bearer ${instructor.token}`);
    assert.equal(res.status, 200);
    assert.ok(Number(res.body.submissions) >= 1);
  });

  test("the browser cannot log server-only events", async () => {
    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${student.token}`)
      .send({ eventType: "feedback_received" });
    assert.equal(res.status, 400);
  });
});
