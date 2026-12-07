-- Database schema for the AI writing feedback tool.
-- Safe to run more than once: every table uses IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  display_name  VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,           -- bcrypt hash, never the password
  role          ENUM('student', 'instructor', 'admin') NOT NULL DEFAULT 'student',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- One row per piece of writing a student submits for feedback.
CREATE TABLE IF NOT EXISTS submissions (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  title      VARCHAR(200) NOT NULL,
  body       TEXT NOT NULL,
  word_count INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_submissions_user (user_id)
);

-- The AI feedback for a submission. prompt_version records which prompt
-- produced it, so researchers can compare prompt versions later.
CREATE TABLE IF NOT EXISTS feedback (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  submission_id  INT NOT NULL,
  prompt_version VARCHAR(20) NOT NULL,
  model          VARCHAR(60) NOT NULL,
  result         JSON NOT NULL,
  student_rating TINYINT NULL,                   -- 1 to 5, set when the student rates it
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE
);

-- User behavior log. Stores what happened and when, but never the writing
-- itself, so the log can be shared with researchers more safely.
CREATE TABLE IF NOT EXISTS events (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  event_type VARCHAR(50) NOT NULL,                -- e.g. 'page_view', 'feedback_requested'
  details    JSON NULL,                           -- small extra facts, e.g. {"wordCount": 120}
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_events_user_time (user_id, created_at),
  INDEX idx_events_type_time (event_type, created_at)
);
