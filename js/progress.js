/**
 * Suivi de progression dans localStorage : modules parcourus, scores, réinitialisation.
 */

const STORAGE_KEY = "formation-ia-progress";

/**
 * Renvoie une structure de progression vide.
 *
 * @returns {{modules: Record<string, object>}}
 */
export function emptyProgress() {
  return { modules: {} };
}

/**
 * Charge la progression depuis le stockage local.
 *
 * @returns {{modules: Record<string, object>}}
 */
export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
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

/**
 * Enregistre la progression.
 *
 * @param {{modules: Record<string, object>}} data - État à sauvegarder.
 * @returns {void}
 */
export function saveProgress(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* quota ou mode privé */
  }
}

/**
 * Lit l'état d'un module, ou un état par défaut.
 *
 * @param {string} moduleId - Identifiant du module.
 * @returns {{status: string, step: string, sectionIndex: number, exercises: Record<string, object>, quizScore: number|null, quizTotal: number|null, completedAt: string|null}}
 */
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

/**
 * Fusionne une mise à jour d'état pour un module.
 *
 * @param {string} moduleId - Identifiant du module.
 * @param {Record<string, any>} patch - Champs à mettre à jour.
 * @returns {void}
 */
export function updateModuleProgress(moduleId, patch) {
  const all = loadProgress();
  const previous = getModuleProgress(moduleId);
  all.modules[moduleId] = { ...previous, ...patch };
  saveProgress(all);
}

/**
 * Enregistre le résultat d'un exercice formatif.
 *
 * @param {string} moduleId - Identifiant du module.
 * @param {string} exerciseId - Identifiant de l'exercice.
 * @param {{correct: boolean, score?: number, total?: number}} result - Résultat.
 * @returns {void}
 */
export function recordExercise(moduleId, exerciseId, result) {
  const current = getModuleProgress(moduleId);
  const prev = current.exercises[exerciseId] || { attempts: 0 };
  current.exercises[exerciseId] = {
    attempts: prev.attempts + 1,
    correct: Boolean(result.correct),
    score: result.score ?? (result.correct ? 1 : 0),
    total: result.total ?? 1,
  };
  if (current.status === "not-started") current.status = "in-progress";
  updateModuleProgress(moduleId, current);
}

/**
 * Enregistre le score du quiz final et, en cas de réussite, marque le module terminé.
 *
 * @param {string} moduleId - Identifiant du module.
 * @param {number} score - Bonnes réponses.
 * @param {number} total - Nombre de questions.
 * @param {number} [passRatio=0.6] - Seuil de réussite.
 * @returns {boolean} Vrai si le module est considéré comme terminé.
 */
export function recordQuiz(moduleId, score, total, passRatio = 0.6) {
  const passed = total > 0 && score / total >= passRatio;
  const current = getModuleProgress(moduleId);
  const best = current.quizScore != null ? Math.max(current.quizScore, score) : score;
  const done = passed || current.status === "completed";
  updateModuleProgress(moduleId, {
    ...current,
    status: done ? "completed" : "in-progress",
    quizScore: best,
    quizTotal: total,
    completedAt: done ? current.completedAt || new Date().toISOString() : current.completedAt,
  });
  return done;
}

/**
 * Marque un module comme terminé (après le récapitulatif, même en cas de quiz déjà réussi).
 *
 * @param {string} moduleId - Identifiant du module.
 * @returns {void}
 */
export function markCompleted(moduleId) {
  const current = getModuleProgress(moduleId);
  updateModuleProgress(moduleId, {
    ...current,
    status: "completed",
    completedAt: current.completedAt || new Date().toISOString(),
  });
}

/**
 * Efface toute la progression enregistrée.
 *
 * @returns {void}
 */
export function resetProgress() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    saveProgress(emptyProgress());
  }
}

/**
 * Agrège la progression pour un ensemble de modules publiés.
 *
 * @param {Array<{id: string, status?: string}>} modules - Modules du catalogue.
 * @returns {{published: number, completed: number, inProgress: number, percent: number}}
 */
export function summarizeModules(modules) {
  const published = modules.filter((item) => item.status === "published");
  let completed = 0;
  let inProgress = 0;
  for (const item of published) {
    const state = getModuleProgress(item.id);
    if (state.status === "completed") completed += 1;
    else if (state.status === "in-progress") inProgress += 1;
  }
  const percent = published.length ? Math.round((completed / published.length) * 100) : 0;
  return { published: published.length, completed, inProgress, percent };
}
