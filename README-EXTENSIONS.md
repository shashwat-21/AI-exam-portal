# AI Exam Portal Extensions (Non-Breaking)

This folder contains additive work requested from `FS-VI-T249` without changing existing project files.

## Added modules

- `secure-auth.js`
  - Stronger password hashing (PBKDF2 with high iterations)
  - Timing-safe password comparison
  - Failed-login lockout policy
  - Session token creation/validation

- `exam-database.js`
  - Additional secure database schema:
    - `users_secure`
    - `mcq_bank`
    - `exams_secure`
    - `exam_mcq_map`
    - `submissions_secure`
  - Registration/login using secure auth service
  - MCQ bank insertion utility

- `future-scope.js`
  - Tracks roadmap items from proposal future scope

- `remaining-work.js`
  - Tracks completed and pending items from proposal status

## Important

- Existing files (`server.js`, `db.js`, frontend assets) remain unchanged.
- These modules are ready to be wired into a v2 API when you want integration.

## Optional quick usage

```js
const { ExamDatabaseExtension } = require("./extensions/exam-database");
const dbx = new ExamDatabaseExtension();
const userId = dbx.registerUser({
  name: "Teacher 2",
  email: "teacher2@example.com",
  password: "StrongPassword@123",
  role: "teacher",
});
console.log("Created user:", userId);
```
