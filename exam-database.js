"use strict";

const path = require("path");
const Database = require("better-sqlite3");
const { SecureAuthService } = require("./secure-auth");

class ExamDatabaseExtension {
  constructor(dbPath = path.join(__dirname, "..", "exam_portal_extension.db")) {
    this.db = new Database(dbPath);
    this.auth = new SecureAuthService();
    this.db.pragma("journal_mode = WAL");
    this.init();
  }

  init() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users_secure (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        role TEXT NOT NULL CHECK(role IN ('teacher','student','admin')),
        password_hash TEXT NOT NULL,
        salt_hex TEXT NOT NULL,
        failed_attempts INTEGER NOT NULL DEFAULT 0,
        locked_until_utc TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS mcq_bank (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        prompt TEXT NOT NULL,
        option_a TEXT NOT NULL,
        option_b TEXT NOT NULL,
        option_c TEXT NOT NULL,
        option_d TEXT NOT NULL,
        correct_option TEXT NOT NULL CHECK(correct_option IN ('A','B','C','D')),
        tags TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS exams_secure (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        duration_minutes INTEGER NOT NULL,
        created_by INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY(created_by) REFERENCES users_secure(id)
      );

      CREATE TABLE IF NOT EXISTS exam_mcq_map (
        exam_id INTEGER NOT NULL,
        mcq_id INTEGER NOT NULL,
        PRIMARY KEY (exam_id, mcq_id),
        FOREIGN KEY(exam_id) REFERENCES exams_secure(id) ON DELETE CASCADE,
        FOREIGN KEY(mcq_id) REFERENCES mcq_bank(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS submissions_secure (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id INTEGER NOT NULL,
        student_id INTEGER NOT NULL,
        score INTEGER NOT NULL,
        total INTEGER NOT NULL,
        answers_json TEXT NOT NULL,
        submitted_at_utc TEXT NOT NULL,
        FOREIGN KEY(exam_id) REFERENCES exams_secure(id),
        FOREIGN KEY(student_id) REFERENCES users_secure(id)
      );
    `);
  }

  registerUser({ name, email, password, role }) {
    const secure = this.auth.hashPassword(password);
    const result = this.db
      .prepare(
        `INSERT INTO users_secure(name, email, role, password_hash, salt_hex)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(name, email.toLowerCase().trim(), role, secure.passwordHash, secure.saltHex);
    return Number(result.lastInsertRowid);
  }

  login({ email, password }) {
    const user = this.db
      .prepare("SELECT * FROM users_secure WHERE email = ?")
      .get(email.toLowerCase().trim());
    if (!user) return { ok: false, error: "Invalid credentials." };
    if (this.auth.isLocked(user)) return { ok: false, error: "Account temporarily locked." };

    const isValid = this.auth.verifyPassword(password, user.salt_hex, user.password_hash);
    if (!isValid) {
      const failedState = this.auth.applyFailedAttemptState(user);
      this.db
        .prepare("UPDATE users_secure SET failed_attempts = ?, locked_until_utc = ? WHERE id = ?")
        .run(failedState.failed_attempts, failedState.locked_until_utc, user.id);
      return { ok: false, error: "Invalid credentials." };
    }

    const clearState = this.auth.clearFailedAttemptState();
    this.db
      .prepare("UPDATE users_secure SET failed_attempts = ?, locked_until_utc = ? WHERE id = ?")
      .run(clearState.failed_attempts, clearState.locked_until_utc, user.id);

    const token = this.auth.createSession(user);
    return {
      ok: true,
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  }

  addMcq(question) {
    const result = this.db
      .prepare(
        `INSERT INTO mcq_bank(prompt, option_a, option_b, option_c, option_d, correct_option, tags)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        question.prompt,
        question.option_a,
        question.option_b,
        question.option_c,
        question.option_d,
        question.correct_option,
        question.tags || null
      );
    return Number(result.lastInsertRowid);
  }
}

module.exports = { ExamDatabaseExtension };
