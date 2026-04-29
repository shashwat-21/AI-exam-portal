const bcrypt = require("bcryptjs");
const { db, initDb } = require("./db");

initDb();

const teacherEmail = "teacher@example.com";
const studentEmail = "student@example.com";
const defaultPassword = "Password@123";

const teacherExists = db
  .prepare("SELECT id FROM users WHERE email = ?")
  .get(teacherEmail);
const studentExists = db
  .prepare("SELECT id FROM users WHERE email = ?")
  .get(studentEmail);

if (!teacherExists) {
  const teacherHash = bcrypt.hashSync(defaultPassword, 10);
  db.prepare(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'teacher')"
  ).run("Demo Teacher", teacherEmail, teacherHash);
}

if (!studentExists) {
  const studentHash = bcrypt.hashSync(defaultPassword, 10);
  db.prepare(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'student')"
  ).run("Demo Student", studentEmail, studentHash);
}

const teacher = db
  .prepare("SELECT id FROM users WHERE email = ?")
  .get(teacherEmail);

const examSeedData = [
  {
    title: "Sample JavaScript Quiz",
    duration_minutes: 10,
    questions: [
      [
        "What does DOM stand for?",
        "Document Object Model",
        "Data Object Management",
        "Digital Ordinance Model",
        "Desktop Oriented Mode",
        "A",
      ],
      [
        "Which keyword declares a constant in JavaScript?",
        "let",
        "var",
        "const",
        "static",
        "C",
      ],
      [
        "Which method converts JSON string to object?",
        "JSON.parse()",
        "JSON.stringify()",
        "JSON.convert()",
        "JSON.toObject()",
        "A",
      ],
      [
        "What is the output type of typeof []?",
        "array",
        "list",
        "object",
        "undefined",
        "C",
      ],
    ],
  },
  {
    title: "Python Fundamentals Quiz",
    duration_minutes: 12,
    questions: [
      [
        "Which keyword is used to define a function in Python?",
        "func",
        "define",
        "def",
        "function",
        "C",
      ],
      [
        "What is the output type of: type([1, 2, 3])?",
        "tuple",
        "list",
        "dict",
        "set",
        "B",
      ],
      [
        "Which operator is used for exponentiation in Python?",
        "^",
        "**",
        "pow",
        "//",
        "B",
      ],
      [
        "Which data type is immutable?",
        "list",
        "dict",
        "set",
        "tuple",
        "D",
      ],
    ],
  },
  {
    title: "Database and SQL Basics Quiz",
    duration_minutes: 12,
    questions: [
      [
        "Which SQL statement is used to retrieve data?",
        "GET",
        "SELECT",
        "FETCH",
        "OPEN",
        "B",
      ],
      [
        "Which clause is used to filter rows?",
        "ORDER BY",
        "GROUP BY",
        "WHERE",
        "HAVING",
        "C",
      ],
      [
        "Which command removes a table and its data permanently?",
        "DELETE TABLE",
        "DROP TABLE",
        "REMOVE TABLE",
        "TRUNCATE TABLE",
        "B",
      ],
      [
        "Which key uniquely identifies each row in a table?",
        "Foreign Key",
        "Composite Key",
        "Primary Key",
        "Unique Index",
        "C",
      ],
    ],
  },
  {
    title: "Computer Networks Quiz",
    duration_minutes: 10,
    questions: [
      [
        "What does HTTP stand for?",
        "HyperText Transfer Protocol",
        "HighText Transmission Process",
        "HyperTransfer Text Protocol",
        "Host Transfer Text Process",
        "A",
      ],
      [
        "Which protocol is primarily used for secure web browsing?",
        "FTP",
        "HTTP",
        "HTTPS",
        "SMTP",
        "C",
      ],
      [
        "Which layer of the OSI model handles routing?",
        "Transport",
        "Network",
        "Data Link",
        "Session",
        "B",
      ],
      [
        "What is the default port for HTTPS?",
        "80",
        "22",
        "443",
        "21",
        "C",
      ],
    ],
  },
  {
    title: "Aptitude and Reasoning Quiz",
    duration_minutes: 15,
    questions: [
      [
        "If 3x = 21, what is x?",
        "6",
        "7",
        "8",
        "9",
        "B",
      ],
      [
        "Find the next number: 2, 4, 8, 16, ?",
        "18",
        "24",
        "32",
        "34",
        "C",
      ],
      [
        "A train covers 60 km in 1 hour. Its speed is:",
        "60 km/h",
        "30 km/h",
        "120 km/h",
        "45 km/h",
        "A",
      ],
      [
        "If ALL CATS are ANIMALS and some ANIMALS are PETS, which is true?",
        "All pets are cats",
        "Some cats may be pets",
        "No cats are pets",
        "All animals are cats",
        "B",
      ],
    ],
  },
];

const insertExam = db.prepare(
  "INSERT INTO exams (title, duration_minutes, scheduled_at, created_by) VALUES (?, ?, ?, ?)"
);
const examByTitle = db.prepare("SELECT id FROM exams WHERE title = ?");
const insertQuestion = db.prepare(`
  INSERT INTO questions
  (exam_id, prompt, option_a, option_b, option_c, option_d, correct_option)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);

for (const exam of examSeedData) {
  const exists = examByTitle.get(exam.title);
  if (exists) continue;

  const examResult = insertExam.run(
    exam.title,
    exam.duration_minutes,
    new Date().toISOString(),
    teacher.id
  );

  const examId = examResult.lastInsertRowid;
  for (const q of exam.questions) {
    insertQuestion.run(examId, ...q);
  }
}

console.log("Seed complete.");
console.log("Teacher Login:", teacherEmail, "/", defaultPassword);
console.log("Student Login:", studentEmail, "/", defaultPassword);
