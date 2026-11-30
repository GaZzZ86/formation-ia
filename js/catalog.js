/**
 * Chargement du catalogue et des fichiers de modules (JSON statiques).
 */

import { appUrl } from "./base.js";


const cache = new Map();

/**
 * Charge et interprète un fichier JSON du site.
 *
 * @param {string} url - Chemin relatif à la racine du site.
 * @returns {Promise<any>}
 */
export async function loadJson(url) {
  if (cache.has(url)) return cache.get(url);
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) {
    throw new Error(`Impossible de charger ${url} (${response.status})`);
  }
  const data = await response.json();
  cache.set(url, data);
  return data;
}

/**
 * Charge le catalogue des niveaux et des modules.
 *
 * @returns {Promise<object>}
 */
export async function loadCatalog() {
  return loadJson(appUrl("content/catalog.json"));
}

/**
 * Charge le contenu détaillé d'un module à partir de son entrée catalogue.
 *
 * @param {{id: string, file: string}} entry - Entrée issue du catalogue.
 * @returns {Promise<object>}
 */
export async function loadModule(entry) {
  const relative = entry.file.startsWith("content/") ? entry.file : `content/${entry.file}`;
  return loadJson(appUrl(relative));
}

/**
 * Retrouve un module dans le catalogue par identifiant.
 *
 * @param {object} catalog - Catalogue chargé.
 * @param {string} moduleId - Identifiant recherché.
 * @returns {{level: object, module: object}|null}
 */
export function findModuleEntry(catalog, moduleId) {
  for (const level of catalog.levels || []) {
    const found = (level.modules || []).find((item) => item.id === moduleId);
    if (found) return { level, module: found };
  }
  return null;
}

/**
 * Aplatit tous les modules du catalogue, enrichis de leur niveau.
 *
 * @param {object} catalog - Catalogue chargé.
 * @returns {Array<object>}
 */
export function allModules(catalog) {
  const list = [];
  for (const level of catalog.levels || []) {
    for (const item of level.modules || []) {
      list.push({ ...item, levelId: level.id, levelTitle: level.title, levelNumber: level.number });
    }
  }
  return list;
}

/**
 * Renvoie le module suivant publié, ou le suivant tout court.
 *
 * @param {object} catalog - Catalogue chargé.
 * @param {string} moduleId - Module courant.
 * @returns {object|null}
 */
export function nextModule(catalog, moduleId) {
  const list = allModules(catalog);
  const index = list.findIndex((item) => item.id === moduleId);
  if (index < 0) return null;
  return list[index + 1] || null;
}
