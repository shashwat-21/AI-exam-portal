const express = require("express");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const { db, initDb } = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "replace-this-secret-in-production";

initDb();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function authRequired(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace("Bearer ", "");

  if (!token) return res.status(401).json({ error: "Unauthorized" });

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    return next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

function roleRequired(role) {
  return (req, res, next) => {
    if (req.user.role !== role) return res.status(403).json({ error: "Forbidden" });
    return next();
  };
}

app.post("/api/auth/register", (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: "Missing fields" });
  }
  if (!["teacher", "student"].includes(role)) {
    return res.status(400).json({ error: "Invalid role" });
  }
  try {
    const hash = bcrypt.hashSync(password, 10);
    const result = db
      .prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)")
      .run(name, email, hash, role);

    return res.json({ id: result.lastInsertRowid, message: "Registered successfully" });
  } catch (err) {
    if (String(err).includes("UNIQUE")) {
      return res.status(409).json({ error: "Email already exists" });
    }
    return res.status(500).json({ error: "Registration failed" });
  }
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Missing credentials" });

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const ok = bcrypt.compareSync(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });

  const token = jwt.sign(
    { id: user.id, name: user.name, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: "12h" }
  );

  return res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});

app.get("/api/exams", authRequired, (req, res) => {
  const exams = db
    .prepare(
      `SELECT e.id, e.title, e.duration_minutes, e.scheduled_at, u.name AS created_by_name
       FROM exams e
       JOIN users u ON e.created_by = u.id
       ORDER BY e.created_at DESC`
    )
    .all();
  res.json(exams);
});

app.post("/api/exams", authRequired, roleRequired("teacher"), (req, res) => {
  const { title, duration_minutes, scheduled_at, questions } = req.body;
  if (!title || !duration_minutes || !Array.isArray(questions) || questions.length < 1) {
    return res.status(400).json({ error: "Invalid payload" });
  }

  const tx = db.transaction(() => {
    const examResult = db
      .prepare(
        "INSERT INTO exams (title, duration_minutes, scheduled_at, created_by) VALUES (?, ?, ?, ?)"
      )
      .run(title, Number(duration_minutes), scheduled_at || null, req.user.id);

    const examId = examResult.lastInsertRowid;
    const insertQ = db.prepare(
      `INSERT INTO questions
       (exam_id, prompt, option_a, option_b, option_c, option_d, correct_option)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    for (const q of questions) {
      insertQ.run(
        examId,
        q.prompt,
        q.option_a,
        q.option_b,
        q.option_c,
        q.option_d,
        q.correct_option
      );
    }

    return examId;
  });

  try {
    const examId = tx();
    return res.json({ message: "Exam created", examId });
  } catch (err) {
    return res.status(500).json({ error: "Could not create exam" });
  }
});

app.get("/api/exams/:id/questions", authRequired, (req, res) => {
  const examId = Number(req.params.id);
  const questions = db
    .prepare(
      `SELECT id, prompt, option_a, option_b, option_c, option_d
       FROM questions
       WHERE exam_id = ?`
    )
    .all(examId);

  // Randomize order on each attempt.
  questions.sort(() => Math.random() - 0.5);
  return res.json(questions);
});

app.post("/api/exams/:id/submit", authRequired, roleRequired("student"), (req, res) => {
  const examId = Number(req.params.id);
  const { answers, tab_switch_count, motion_events, screen_recording_enabled } = req.body;
  if (!Array.isArray(answers)) return res.status(400).json({ error: "Invalid answers" });

  const correctByQuestion = db
    .prepare("SELECT id, correct_option FROM questions WHERE exam_id = ?")
    .all(examId);

  const correctMap = new Map(correctByQuestion.map((r) => [r.id, r.correct_option]));
  const total = correctByQuestion.length;

  let score = 0;
  const evaluated = answers
    .filter((a) => correctMap.has(a.question_id))
    .map((a) => {
      const expected = correctMap.get(a.question_id);
      const isCorrect = expected === a.selected_option;
      if (isCorrect) score += 1;
      return { ...a, is_correct: isCorrect ? 1 : 0 };
    });

  const tx = db.transaction(() => {
    const subResult = db
      .prepare(
        `INSERT INTO submissions
         (exam_id, student_id, score, total, tab_switch_count, motion_events, screen_recording_enabled)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        examId,
        req.user.id,
        score,
        total,
        Number(tab_switch_count || 0),
        Number(motion_events || 0),
        screen_recording_enabled ? 1 : 0
      );

    const subId = subResult.lastInsertRowid;
    const insertAns = db.prepare(
      `INSERT INTO submission_answers
       (submission_id, question_id, selected_option, is_correct)
       VALUES (?, ?, ?, ?)`
    );

    for (const a of evaluated) {
      insertAns.run(subId, a.question_id, a.selected_option, a.is_correct);
    }
    return subId;
  });

  const submissionId = tx();
  return res.json({
    message: "Submitted successfully",
    submissionId,
    score,
    total,
    percentage: total === 0 ? 0 : Number(((score / total) * 100).toFixed(2)),
  });
});

app.get("/api/results/me", authRequired, roleRequired("student"), (req, res) => {
  const rows = db
    .prepare(
      `SELECT s.id, e.title, s.score, s.total, s.tab_switch_count, s.motion_events, s.screen_recording_enabled, s.submitted_at
       FROM submissions s
       JOIN exams e ON s.exam_id = e.id
       WHERE s.student_id = ?
       ORDER BY s.submitted_at DESC`
    )
    .all(req.user.id);
  res.json(rows);
});

app.get("/api/results/exam/:examId", authRequired, roleRequired("teacher"), (req, res) => {
  const examId = Number(req.params.examId);
  const rows = db
    .prepare(
      `SELECT s.id, u.name as student_name, u.email as student_email, s.score, s.total, s.tab_switch_count, s.motion_events, s.screen_recording_enabled, s.submitted_at
       FROM submissions s
       JOIN users u ON s.student_id = u.id
       WHERE s.exam_id = ?
       ORDER BY s.submitted_at DESC`
    )
    .all(examId);
  res.json(rows);
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
