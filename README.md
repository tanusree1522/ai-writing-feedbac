# AI Writing Feedback

![CI](https://github.com/tanusree1522/ai-writing-feedback/actions/workflows/ci.yml/badge.svg)

A web app where students submit a draft and get feedback on it from a large language model, and instructors see how the class is using the tool. It logs what users do (without storing their writing in the log) so the data can support learning-analytics research.

**Stack:** React (Vite) · Node.js / Express · MySQL · Claude API · Chart.js · Python (data export) · GitHub Actions

## Features

| Area | What it does | Where to look |
|---|---|---|
| Accounts and roles | Sign up, sign in, and student / instructor / admin roles. Passwords are hashed with bcrypt, logins use JWT, and sign-in is rate-limited | `server/src/routes/auth.js`, `server/src/middleware/auth.js` |
| AI feedback | Returns structured feedback: a summary, strengths, revision suggestions and 1–5 scores. The prompt is versioned, and the output is checked against a schema | `server/src/services/feedback.js`, `server/src/prompts/` |
| Behavior logging | Records a fixed list of event types, such as page views, feedback requests and ratings, in a MySQL `events` table | `server/src/services/events.js` |
| Instructor dashboard | Headline numbers, activity over time, and scores by prompt version, drawn with Chart.js | `client/src/pages/DashboardPage.jsx`, `server/src/routes/analytics.js` |
| Research export | A Python script exports the log to CSV with pseudonymous participant IDs | `scripts/export_events.py` |
| Tests | API tests against a real MySQL database, run by GitHub Actions on every push | `server/test/`, `.github/workflows/ci.yml` |

## Run it locally

You need Node.js 20+ and MySQL 8, either a local install or Docker.

```bash
# 1. Start MySQL (or use your own and edit server/.env to match)
docker compose up -d

# 2. Start the API
cd server
cp .env.example .env        # then set JWT_SECRET to a long random string
npm install
npm run db:init             # creates the tables
npm run dev                 # http://localhost:4000

# 3. Start the web app (in a second terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

By default `FEEDBACK_MODE=mock` returns sample feedback, so you can work on the app without an API key. For real feedback, set `FEEDBACK_MODE=claude` in `server/.env`, then either run `ant auth login` or set `ANTHROPIC_API_KEY`.

**To make yourself an instructor or admin:** register in the app, then run this in MySQL:

```sql
UPDATE users SET role = 'admin' WHERE email = 'you@arizona.edu';
```

After that, admins can change other users' roles with `PATCH /api/admin/users/:id/role`.

## Run the tests

The tests need the MySQL database from step 1:

```bash
cd server
FEEDBACK_MODE=mock npm test
```

## Export the activity log for analysis

```bash
pip install -r scripts/requirements.txt
EXPORT_SALT=some-long-secret python scripts/export_events.py --out events.csv --since 2027-01-01
```

## Privacy decisions

- The event log never contains the student's writing, only event types and small facts such as word counts.
- Passwords are stored only as bcrypt hashes, and the API never sends them to the browser.
- Students can see and rate only their own drafts. The dashboard shows counts and averages, not drafts.
- Research exports replace user IDs with salted pseudonyms.
- Secrets live in `.env`, which is listed in `.gitignore`.

## Changing the AI prompt

Prompts live in `server/src/prompts/`. To try a new version, copy `writing-feedback.v1.js` to `v2`, edit it, and import the new file in `services/feedback.js`. Each feedback row records the prompt version that produced it, so the dashboard can compare average scores across versions.

## Roadmap

- [ ] Instructors create assignments with their own rubric
- [ ] Students compare a revised draft with the original
- [ ] Deploy (e.g. Render or AWS) and pilot with real students
