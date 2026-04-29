"use strict";

const futureScopeItems = [
  {
    id: "advanced-ai-cheating-detection",
    title: "Advanced AI cheating detection",
    status: "planned",
    notes: "Add face absence, multi-face, gaze tracking and anomaly score confidence.",
  },
  {
    id: "live-monitoring-dashboard",
    title: "Live monitoring dashboard for teachers",
    status: "planned",
    notes: "Stream risk events in real time and prioritize highest-risk sessions.",
  },
  {
    id: "judge0-code-execution",
    title: "Online code execution using Judge0 API",
    status: "planned",
    notes: "Run coding questions in sandbox and store compile/run verdict history.",
  },
  {
    id: "performance-analytics-reports",
    title: "Performance analytics and reports",
    status: "in_progress",
    notes: "Track cohort trends, skill gaps and exam-level outlier metrics.",
  },
  {
    id: "mobile-application-support",
    title: "Mobile application support",
    status: "planned",
    notes: "Prepare API contracts and responsive UX for mobile clients.",
  },
];

function getFutureScopeItems() {
  return futureScopeItems;
}

function summarizeFutureScope() {
  return futureScopeItems.map((item) => `[${item.status}] ${item.title}: ${item.notes}`);
}

module.exports = {
  getFutureScopeItems,
  summarizeFutureScope,
};
