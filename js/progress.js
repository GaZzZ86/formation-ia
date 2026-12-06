/**
 * Suivi de progression dans localStorage.
 * Clé par utilisateur Google si disponible.
 */

const BASE_KEY = "formation-ia-progress";

function storageKey() {
  try {
    const raw = localStorage.getItem("formation-ia-google-user");
    if (raw) {
      const user = JSON.parse(raw);
      if (user?.sub) return `${BASE_KEY}:${user.sub}`;
    }
  } catch { /* ignore */ }
  return BASE_KEY;
}

export function emptyProgress() {
  return { modules: {} };
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return emptyProgress();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || typeof parsed.modules !== "object") {
      return emptyProgress();
    }
    return parsed;
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(data) {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(data));
  } catch { /* ignore */ }
}

export function getModuleProgress(moduleId) {
  const all = loadProgress();
  const current = all.modules[moduleId];
  if (current && typeof current === "object") {
    return {
      status: current.status || "not-started",
      step: current.step || "hook",
      sectionIndex: Number(current.sectionIndex) || 0,
      exercises: current.exercises || {},
      quizScore: current.quizScore ?? null,
      quizTotal: current.quizTotal ?? null,
      completedAt: current.completedAt || null,
    };
  }
  return {
    status: "not-started",
    step: "hook",
    sectionIndex: 0,
    exercises: {},
    quizScore: null,
    quizTotal: null,
    completedAt: null,
  };
}

export function setModuleProgress(moduleId, patch) {
  const all = loadProgress();
  all.modules[moduleId] = { ...(all.modules[moduleId] || {}), ...patch };
  saveProgress(all);
}

export function updateModuleProgress(moduleId, patch) {
  setModuleProgress(moduleId, patch);
}

export function recordQuiz(moduleId, score, total) {
  const all = loadProgress();
  const current = all.modules[moduleId] || {};
  const prev = current.quizScore ?? -1;
  if (score > prev) {
    all.modules[moduleId] = { ...current, quizScore: score, quizTotal: total };
    saveProgress(all);
  }
}

export function markCompleted(moduleId) {
  const all = loadProgress();
  const current = all.modules[moduleId] || {};
  all.modules[moduleId] = {
    ...current,
    status: "completed",
    completedAt: current.completedAt || new Date().toISOString(),
  };
  saveProgress(all);
}

export function resetProgress() {
  try { localStorage.removeItem(storageKey()); } catch { /* ignore */ }
}

export function summarizeModules(modules) {
  const published = (modules || []).filter((m) => m.status === "published");
  let completed = 0;
  for (const m of published) {
    if (getModuleProgress(m.id).status === "completed") completed++;
  }
  return {
    published: published.length,
    completed,
    percent: published.length ? Math.round((completed / published.length) * 100) : 0,
  };
}

export function recordExercise(moduleId, exerciseId, result) {
  const all = loadProgress();
  const current = all.modules[moduleId] || { exercises: {} };
  if (!current.exercises) current.exercises = {};
  current.exercises[exerciseId] = {
    ...(current.exercises[exerciseId] || {}),
    ...result,
    at: new Date().toISOString(),
  };
  all.modules[moduleId] = current;
  saveProgress(all);
}
