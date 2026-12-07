# AI Writing Feedback

![CI](https://github.com/tanusree1522/ai-writing-feedbac/actions/workflows/ci.yml/badge.svg)

A web app where students submit a draft and get feedback on it from a large language model, and instructors see how the class is using the tool. It logs what users do (without storing their writing in the log) so the data can support learning-analytics research.

**Stack:** React (Vite) · Node.js / Express · MySQL · Claude API · Chart.js · Python (data export) · GitHub Actions

## Why I built this

I wanted to learn how to build the kind of tool that learning-technology researchers use: one that gives students AI feedback while it is useful to them, and that also gives instructors and researchers trustworthy data on how students use it. That meant handling the full stack, from accounts and roles to prompt design, activity logging, privacy and charts, rather than just calling an AI model from a script.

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

You need Node.js 20+ and MySQL 8, either a local install or Docker Desktop.

**1. Start MySQL** (or use your own and edit `server/.env` to match):

```bash
docker compose up -d
```

**2. Start the API:**

```bash
cd server
cp .env.example .env        # then set JWT_SECRET to a long random string
npm install
npm run db:init             # creates the tables
npm run dev                 # http://localhost:4000
```

On Windows PowerShell, use `copy .env.example .env` for the second line. The other commands are the same.

**3. Start the web app** in a second terminal:

```bash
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

The tests need the MySQL database from step 1.

macOS / Linux:

```bash
cd server
FEEDBACK_MODE=mock npm test
```

Windows PowerShell:

```powershell
cd server
$env:FEEDBACK_MODE="mock"; npm test
```

## Export the activity log for analysis

macOS / Linux:

```bash
pip install -r scripts/requirements.txt
EXPORT_SALT=some-long-secret python scripts/export_events.py --out events.csv --since 2027-01-01
```

Windows PowerShell:

```powershell
pip install -r scripts/requirements.txt
$env:EXPORT_SALT="some-long-secret"; python scripts/export_events.py --out events.csv --since 2027-01-01
```

## Deploy

The app deploys as **one web service on Render**: the server builds the React app and serves both the pages and the API. The database is a free hosted **MySQL on Aiven**.

1. **Database (Aiven):** create a free MySQL service. From its *Overview* page, note the host, port, user, password and database name, and download the **CA certificate**.
2. **Web service (Render):** choose *New → Blueprint* and pick this repository. Render reads `render.yaml` and asks for the database settings:
   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`: copied from Aiven
   - `DB_SSL_CA`: paste the whole text of the CA certificate file, so the connection is encrypted and verified
3. Render builds the app, creates the tables (`npm run db:init`) and starts it. `JWT_SECRET` is generated automatically.

`FEEDBACK_MODE` starts as `mock`. To give users real AI feedback, set it to `claude` and add `ANTHROPIC_API_KEY` in the Render dashboard. The free plan sleeps after 15 minutes without visitors, so the first page load after a break takes about a minute.

## Privacy decisions

- The event log never contains the student's writing, only event types and small facts such as word counts.
- Passwords are stored only as bcrypt hashes, and the API never sends them to the browser.
- Students can see and rate only their own drafts. The dashboard shows counts and averages, not drafts.
- Research exports replace user IDs with salted pseudonyms.
- Secrets live in `.env`, which is listed in `.gitignore`.

## Changing the AI prompt

Prompts live in `server/src/prompts/`. To try a new version, copy `writing-feedback.v1.js` to `v2`, edit it, and import the new file in `services/feedback.js`. Each feedback row records the prompt version that produced it, so the dashboard can compare average scores across versions.

## Problems I solved

- **Tests never ran in CI.** The first GitHub Actions run failed with `Cannot find module .../server/test`. Node 22 treats the arguments to `node --test` as file patterns, so a folder name no longer works. I changed the script to `node --test "test/**/*.test.js"`.
- **MySQL 8 refused the login.** The next run failed before any test started, with `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`. MySQL 8's default login method needs the server's public key, and the driver won't fetch it over an unencrypted connection unless you allow it. Allowing it is safe only when the database runs on the same machine, so I added a `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` setting that is off by default and on only for local development and CI. A remote database should use TLS instead.
- **Keeping research data safe to share.** I kept the writing itself out of the event log, limited which event types the browser may send, and made the export script replace user IDs with salted pseudonyms.

## Roadmap

- [ ] Instructors create assignments with their own rubric
- [ ] Students compare a revised draft with the original
- [ ] Deploy (e.g. Render or AWS) and pilot with real students
