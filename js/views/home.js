/**
 * Accueil et pages de niveau : présentation du parcours et des modules.
 */

import { el } from "../dom.js";
import { navigate, modulePath, levelPath } from "../router.js";
import { getModuleProgress, summarizeModules } from "../progress.js";
import { appUrl } from "../base.js";

/**
 * Rend la page d'accueil du parcours.
 *
 * @param {object} catalog - Catalogue chargé.
 * @returns {HTMLElement}
 */
export function renderHome(catalog) {
  const page = el("div", { class: "page", "data-testid": "home" });
  const published = (catalog.levels || []).flatMap((level) => level.modules || []).filter((item) => item.status === "published");
  const summary = summarizeModules(published);

  const heroContent = el(
    "div",
    { class: "hero-content" },
    el("p", { class: "kicker" }, "Parcours de formation"),
    el("h1", {}, catalog.app?.name || "Formation IA"),
    el("p", { class: "lede" }, catalog.app?.tagline || ""),
    el(
      "p",
      { class: "muted" },
      "Quatre niveaux et 37 modules. Chaque cours combine texte, schémas, narration vocale et une courte animation. Les exercices sont corrigés à l'avance, sans appel à une IA en ligne.",
    ),
    el(
      "div",
      { class: "progress-row" },
      progressBar(summary.percent, "Progression globale"),
      el("span", {}, `${summary.completed} / ${summary.published} modules publiés terminés`),
    ),
  );

  const heroIllu = el("img", {
    class: "hero-illustration",
    src: appUrl("assets/svg/hero-illustration.svg"),
    alt: "Illustration d'un réseau de neurones stylisé représentant l'apprentissage de l'IA",
  });

  page.append(
    el(
      "section",
      { class: "hero" },
      heroContent,
      heroIllu,
    ),
  );

  const grid = el("div", { class: "grid-levels" });
  for (const level of catalog.levels || []) {
    grid.append(levelCard(level));
  }
  page.append(el("h2", {}, "Les quatre niveaux"), grid);

  page.append(el("h2", {}, "Tous les modules"));
  page.append(moduleList((catalog.levels || []).flatMap((level) =>
    (level.modules || []).map((item) => ({ ...item, levelTitle: level.title, levelNumber: level.number })),
  )));
  return page;
}

/**
 * Rend la page d'un niveau (liste de ses modules).
 *
 * @param {object} catalog - Catalogue chargé.
 * @param {string} levelId - Identifiant du niveau.
 * @returns {HTMLElement}
 */
export function renderLevel(catalog, levelId) {
  const level = (catalog.levels || []).find((item) => item.id === levelId);
  const page = el("div", { class: "page", "data-testid": "level-page" });
  if (!level) {
    page.append(el("h1", {}, "Niveau introuvable"), el("p", {}, "Ce niveau n'existe pas dans le catalogue."));
    return page;
  }
  const summary = summarizeModules(level.modules || []);
  page.append(
    el("p", { class: "kicker" }, `Niveau ${level.number}`),
    el("h1", {}, level.title),
    el("p", { class: "lede" }, level.intention || ""),
    el("p", { class: "muted" }, `Durée indicative : ${level.durationLabel || "à préciser"}.`),
    el(
      "div",
      { class: "progress-row" },
      progressBar(summary.percent, `Progression du niveau ${level.number}`),
      el("span", {}, `${summary.completed} / ${summary.published} modules publiés terminés`),
    ),
    moduleList((level.modules || []).map((item) => ({ ...item, levelTitle: level.title, levelNumber: level.number }))),
  );
  return page;
}

/**
 * Construit une carte cliquable de niveau.
 *
 * @param {object} level - Niveau du catalogue.
 * @returns {HTMLElement}
 */
function levelCard(level) {
  const summary = summarizeModules(level.modules || []);
  const card = el("a", {
    class: "level-card",
    href: `#${levelPath(level.id)}`,
    "data-testid": `level-card-${level.id}`,
    onClick: (event) => {
      event.preventDefault();
      navigate(levelPath(level.id));
    },
  });
  card.append(
    el("span", { class: "level-num" }, `Niveau ${level.number}`),
    el("h3", {}, level.title),
    el("p", { class: "muted" }, level.intention || ""),
    el("p", { class: "muted" }, `${(level.modules || []).length} modules · ${level.durationLabel || ""}`),
    el(
      "div",
      { class: "progress-row" },
      progressBar(summary.percent, `Progression du niveau ${level.number}`),
      el("span", {}, `${summary.percent} %`),
    ),
  );
  return card;
}

/**
 * Construit une barre de progression accessible.
 *
 * @param {number} percent - Pourcentage 0-100.
 * @param {string} label - Libellé accessible.
 * @returns {HTMLProgressElement}
 */
export function progressBar(percent, label) {
  const value = Math.max(0, Math.min(100, Number(percent) || 0));
  return el("progress", {
    max: "100",
    value: String(value),
    "aria-label": label,
  });
}

/**
 * Liste des cartes modules.
 *
 * @param {Array<object>} modules - Modules enrichis.
 * @returns {HTMLElement}
 */
function moduleList(modules) {
  const list = el("div", { class: "module-list" });
  for (const item of modules) {
    list.append(moduleCard(item));
  }
  return list;
}

/**
 * Construit une carte de module (publié ou bientôt disponible).
 *
 * @param {object} item - Entrée catalogue.
 * @returns {HTMLElement}
 */
function moduleCard(item) {
  const state = getModuleProgress(item.id);
  const badge = statusBadge(item, state);
  const card = el("a", {
    class: "module-card",
    href: `#${modulePath(item.id)}`,
    "data-testid": `module-card-${item.id}`,
    onClick: (event) => {
      event.preventDefault();
      navigate(modulePath(item.id));
    },
  });
  card.append(
    el("span", { class: "module-index" }, item.number || ""),
    el(
      "div",
      {},
      el("strong", {}, item.title),
      el("p", { class: "muted" }, `${item.durationMinutes || "?"} min · Niveau ${item.levelNumber || ""} ${item.levelTitle || ""}`),
    ),
    badge,
  );
  return card;
}

/**
 * Badge d'état d'un module (publié, en cours, terminé, bientôt).
 *
 * @param {object} item - Entrée catalogue.
 * @param {{status: string}} state - Progression enregistrée.
 * @returns {HTMLElement}
 */
export function statusBadge(item, state) {
  if (item.status !== "published") {
    return el("span", { class: "badge badge-soon" }, "Bientôt disponible");
  }
  if (state.status === "completed") return el("span", { class: "badge badge-ok" }, "Terminé");
  if (state.status === "in-progress") return el("span", { class: "badge badge-progress" }, "En cours");
  return el("span", { class: "badge" }, "À commencer");
}
