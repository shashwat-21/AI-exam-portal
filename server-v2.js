"use strict";

const express = require("express");
const cors = require("cors");
const path = require("path");
const { ExamDatabaseExtension } = require("./extensions/exam-database");
const { getFutureScopeItems, summarizeFutureScope } = require("./extensions/future-scope");
const { getRemainingWork } = require("./extensions/remaining-work");

const app = express();
const PORT = process.env.PORT || 3001;
const dbx = new ExamDatabaseExtension();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function authRequired(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace("Bearer ", "").trim();
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  const session = dbx.auth.validateSession(token);
  if (!session) return res.status(401).json({ error: "Invalid or expired session" });
  req.session = session;
  req.sessionToken = token;
  return next();
}

function roleRequired(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.session.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    return next();
  };
}

app.get("/api/v2/health", (req, res) => {
  res.json({
    status: "ok",
    service: "ai-exam-portal-v2-extension",
    secure_auth: true,
    db_extension: true,
  });
});

app.post("/api/v2/auth/register", (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: "Missing required fields." });
  }
  if (!["teacher", "student", "admin"].includes(role)) {
    return res.status(400).json({ error: "Invalid role." });
  }
  try {
    const userId = dbx.registerUser({ name, email, password, role });
    return res.json({ message: "Registered successfully.", userId });
  } catch (error) {
    if (String(error).includes("UNIQUE")) {
      return res.status(409).json({ error: "Email already exists." });
    }
    return res.status(500).json({ error: "Registration failed." });
  }
});

app.post("/api/v2/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Missing credentials." });
  const result = dbx.login({ email, password });
  if (!result.ok) return res.status(401).json({ error: result.error });
  return res.json({ token: result.token, user: result.user });
});

app.get("/api/v2/auth/me", authRequired, (req, res) => {
  return res.json({ session: req.session });
});

app.post("/api/v2/auth/logout", authRequired, (req, res) => {
  dbx.auth.revokeSession(req.sessionToken);
  return res.json({ message: "Logged out." });
});

app.post("/api/v2/mcq", authRequired, roleRequired("teacher", "admin"), (req, res) => {
  const { prompt, option_a, option_b, option_c, option_d, correct_option, tags } = req.body;
  if (!prompt || !option_a || !option_b || !option_c || !option_d || !correct_option) {
    return res.status(400).json({ error: "Invalid MCQ payload." });
  }
  if (!["A", "B", "C", "D"].includes(String(correct_option).toUpperCase())) {
    return res.status(400).json({ error: "correct_option must be A/B/C/D." });
  }
  const mcqId = dbx.addMcq({
    prompt,
    option_a,
    option_b,
    option_c,
    option_d,
    correct_option: String(correct_option).toUpperCase(),
    tags: tags || null,
  });
  return res.json({ message: "MCQ added.", mcqId });
});

app.get("/api/v2/mcq", authRequired, roleRequired("teacher", "admin"), (req, res) => {
  const rows = dbx.db
    .prepare(
      `SELECT id, prompt, option_a, option_b, option_c, option_d, correct_option, tags, created_at
       FROM mcq_bank ORDER BY created_at DESC`
    )
    .all();
  return res.json(rows);
});

app.get("/api/v2/future-scope", authRequired, (req, res) => {
  return res.json({
    items: getFutureScopeItems(),
    summary: summarizeFutureScope(),
  });
});

app.get("/api/v2/remaining-work", authRequired, (req, res) => {
  return res.json({ items: getRemainingWork() });
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`V2 extension server running at http://localhost:${PORT}`);
});
