/**
 * Tableau de bord de progression par niveau, avec réinitialisation.
 */

import { el } from "../dom.js";
import { navigate, modulePath } from "../router.js";
import { getModuleProgress, resetProgress, summarizeModules } from "../progress.js";
import { progressBar, statusBadge } from "./home.js";

/**
 * Rend le tableau de bord de suivi.
 *
 * @param {object} catalog - Catalogue chargé.
 * @param {() => void} onReset - Callback après réinitialisation (pour rerendre l'app).
 * @returns {HTMLElement}
 */
export function renderProgressPage(catalog, onReset) {
  const page = el("div", { class: "page", "data-testid": "progress-page" });
  const all = (catalog.levels || []).flatMap((level) => level.modules || []);
  const global = summarizeModules(all);

  page.append(el("h1", {}, "Votre progression"));
  const stats = el("div", { class: "stats-grid" });
  stats.append(
    stat("Modules publiés", String(global.published)),
    stat("Terminés", String(global.completed)),
    stat("En cours", String(global.inProgress)),
    stat("Avancement", `${global.percent} %`),
  );
  page.append(stats);

  for (const level of catalog.levels || []) {
    const summary = summarizeModules(level.modules || []);
    page.append(
      el("h2", {}, `Niveau ${level.number} — ${level.title}`),
      el(
        "div",
        { class: "progress-row" },
        progressBar(summary.percent, `Progression du niveau ${level.number}`),
        el("span", { class: "muted" }, `${summary.completed} / ${summary.published} publiés terminés`),
      ),
      levelTable(level),
    );
  }

  page.append(
    el("h2", {}, "Réinitialiser"),
    el("p", { class: "muted" }, "Cette action efface les modules terminés et les scores enregistrés sur cet appareil. Les contenus des cours ne sont pas modifiés."),
    el(
      "button",
      {
        type: "button",
        class: "btn btn-danger",
        "data-testid": "reset-progress",
        onClick: () => openResetModal(onReset),
      },
      "Réinitialiser la progression",
    ),
  );
  return page;
}

/**
 * Construit une tuile statistique.
 *
 * @param {string} label - Libellé.
 * @param {string} value - Valeur affichée.
 * @returns {HTMLElement}
 */
function stat(label, value) {
  return el("div", { class: "stat" }, el("div", { class: "stat-value" }, value), el("p", { class: "muted" }, label));
}

/**
 * Tableau des modules d'un niveau.
 *
 * @param {object} level - Niveau du catalogue.
 * @returns {HTMLElement}
 */
function levelTable(level) {
  const wrap = el("div", { class: "table-wrap" });
  const table = el("table", { class: "data-table" });
  const thead = el("thead");
  const header = el("tr");
  for (const label of ["Module", "Durée", "État", "Quiz"]) {
    header.append(el("th", { scope: "col" }, label));
  }
  thead.append(header);
  const tbody = el("tbody");
  for (const item of level.modules || []) {
    const state = getModuleProgress(item.id);
    const row = el("tr");
    const link = el(
      "a",
      {
        href: `#${modulePath(item.id)}`,
        onClick: (event) => {
          event.preventDefault();
          navigate(modulePath(item.id));
        },
      },
      `${item.number} ${item.title}`,
    );
    row.append(
      el("td", {}, link),
      el("td", {}, `${item.durationMinutes || "?"} min`),
      el("td", {}, statusBadge(item, state)),
      el("td", {}, quizLabel(item, state)),
    );
    tbody.append(row);
  }
  table.append(thead, tbody);
  wrap.append(table);
  return wrap;
}

/**
 * Libellé du score de quiz, ou tiret si absent.
 *
 * @param {object} item - Module catalogue.
 * @param {{quizScore: number|null, quizTotal: number|null}} state - Progression.
 * @returns {string}
 */
function quizLabel(item, state) {
  if (item.status !== "published") return "—";
  if (state.quizScore == null || state.quizTotal == null) return "Non passé";
  return `${state.quizScore} / ${state.quizTotal}`;
}

/**
 * Ouvre une modale de confirmation accessible avant d'effacer la progression.
 *
 * @param {() => void} onReset - Callback après confirmation.
 * @returns {void}
 */
function openResetModal(onReset) {
  const previous = document.activeElement;
  const backdrop = el("div", { class: "modal-backdrop", "data-testid": "reset-modal" });
  const dialog = el("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "reset-title" });
  const cancel = el(
    "button",
    {
      type: "button",
      class: "btn",
      "data-testid": "cancel-reset",
      onClick: () => close(),
    },
    "Annuler",
  );
  const confirm = el(
    "button",
    {
      type: "button",
      class: "btn btn-danger",
      "data-testid": "confirm-reset",
      onClick: () => {
        resetProgress();
        close();
        onReset();
      },
    },
    "Effacer la progression",
  );

  /**
   * Ferme la modale et restitue le focus.
   * @returns {void}
   */
  function close() {
    document.removeEventListener("keydown", onKey);
    backdrop.remove();
    if (previous && typeof previous.focus === "function") previous.focus();
  }

  /**
   * Ferme la modale sur Échap et piège le focus entre les deux boutons.
   * @param {KeyboardEvent} event - Événement clavier.
   * @returns {void}
   */
  function onKey(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    const focusables = [cancel, confirm];
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  dialog.append(
    el("h2", { id: "reset-title" }, "Réinitialiser la progression ?"),
    el("p", {}, "Les scores et l'état d'avancement enregistrés dans ce navigateur seront définitivement effacés."),
    el("div", { class: "btn-row" }, cancel, confirm),
  );
  backdrop.append(dialog);
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) close();
  });
  document.addEventListener("keydown", onKey);
  document.body.append(backdrop);
  confirm.focus();
}
