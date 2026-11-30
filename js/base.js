/**
 * Résolution des chemins par rapport à la racine de l'application.
 * Fonctionne à la racine d'un domaine comme sous un sous-chemin (/formation-ia/).
 */

/** Racine de l'application, déduite de l'emplacement de ce module. */
export const APP_BASE = new URL("../", import.meta.url);

/**
 * Transforme un chemin relatif à la racine de l'app en URL absolue utilisable.
 *
 * @param {string|null|undefined} path - Chemin interne ou URL déjà absolue.
 * @returns {string} URL résolue, ou chaîne vide si le chemin est vide.
 */
export function appUrl(path) {
  if (path == null || path === "") return "";
  const value = String(path);
  if (/^(https?:|data:|blob:)/i.test(value) || value.startsWith("//")) {
    return value;
  }
  const clean = value.replace(/^\//, "").replace(/^\.\//, "");
  return new URL(clean, APP_BASE).href;
}
