/**
 * Thème clair / sombre, persisté dans localStorage, respectant le système au premier lancement.
 */

const STORAGE_KEY = "formation-ia-theme";

/**
 * Lit le thème enregistré, ou déduit la préférence système.
 *
 * @returns {"light"|"dark"}
 */
export function getTheme() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* stockage indisponible */
  }
  if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

/**
 * Applique un thème sur l'élément racine et le mémorise.
 *
 * @param {"light"|"dark"} theme - Thème cible.
 * @returns {void}
 */
export function setTheme(theme) {
  const value = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", value);
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* stockage indisponible */
  }
}

/**
 * Inverse le thème courant.
 *
 * @returns {"light"|"dark"} Le thème désormais actif.
 */
export function toggleTheme() {
  const next = getTheme() === "dark" ? "light" : "dark";
  setTheme(next);
  return next;
}

/**
 * Initialise le thème au chargement de l'application.
 *
 * @returns {"light"|"dark"}
 */
export function initTheme() {
  const theme = getTheme();
  document.documentElement.setAttribute("data-theme", theme);
  return theme;
}
