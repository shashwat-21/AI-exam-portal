"use strict";

const remainingWork = [
  {
    title: "More secure user authentication",
    status: "done_in_extension",
    detail: "Implemented PBKDF2 hashing, lockout policy, and secure session token service.",
  },
  {
    title: "Add database for MCQ hardening",
    status: "done_in_extension",
    detail: "Added normalized MCQ bank, secure exam mapping, and secure submissions tables.",
  },
  {
    title: "Database testing completion",
    status: "pending",
    detail: "Add integration tests for submit/score/analytics edge cases.",
  },
  {
    title: "Advanced AI cheating detection",
    status: "planned",
    detail: "Integrate actual camera model pipeline and calibration thresholds.",
  },
  {
    title: "Live teacher dashboard",
    status: "planned",
    detail: "Implement websocket channel and risk event timeline.",
  },
  {
    title: "Judge0 coding execution",
    status: "planned",
    detail: "Implement queue worker and execution policy controls.",
  },
  {
    title: "Mobile support",
    status: "planned",
    detail: "Add mobile API constraints and separate frontend app.",
  },
];

function getRemainingWork() {
  return remainingWork;
}

module.exports = { getRemainingWork };
