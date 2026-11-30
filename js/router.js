/**
 * Routeur fondé sur le hash, adapté à un hébergement statique.
 */

/**
 * Analyse le hash courant et renvoie une route typée.
 *
 * @param {string} [hash] - Hash brut (avec ou sans #).
 * @returns {{name: string, params: Record<string, string>}}
 */
export function parseRoute(hash = window.location.hash) {
  const raw = String(hash || "").replace(/^#/, "").replace(/^\/+|\/+$/g, "");
  if (!raw) return { name: "home", params: {} };
  const parts = raw.split("/").filter(Boolean);
  if (parts[0] === "progression") return { name: "progress", params: {} };
  if (parts[0] === "niveau" && parts[1]) {
    return { name: "level", params: { id: parts[1] } };
  }
  if (parts[0] === "module" && parts[1]) {
    return { name: "module", params: { id: parts[1] } };
  }
  return { name: "home", params: {} };
}

/**
 * Navigue vers une route interne (hash).
 *
 * @param {string} path - Chemin sans dièse, ex. "/module/n1-m1-generalites".
 * @returns {void}
 */
export function navigate(path) {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const next = `#${normalized}`;
  if (window.location.hash === next) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    return;
  }
  window.location.hash = normalized;
}

/**
 * Enregistre un écouteur de changement de route et l'appelle immédiatement.
 *
 * @param {(route: {name: string, params: Record<string, string>}) => void} handler - Callback.
 * @returns {() => void} Fonction de désabonnement.
 */
export function onRouteChange(handler) {
  /**
   * Relaye le hash courant vers le callback fourni.
   * @returns {void}
   */
  const emit = () => handler(parseRoute());
  window.addEventListener("hashchange", emit);
  emit();
  return () => window.removeEventListener("hashchange", emit);
}

/**
 * Construit une URL interne vers un module.
 *
 * @param {string} moduleId - Identifiant du module.
 * @returns {string}
 */
export function modulePath(moduleId) {
  return `/module/${moduleId}`;
}

/**
 * Construit une URL interne vers un niveau.
 *
 * @param {string} levelId - Identifiant du niveau.
 * @returns {string}
 */
export function levelPath(levelId) {
  return `/niveau/${levelId}`;
}
