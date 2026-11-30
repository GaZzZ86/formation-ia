/**
 * Fabrique des exercices formatifs : QCM, vrai/faux, textes à trous,
 * associations, ordonnancement, amélioration de prompt, étude de cas.
 */

import { el } from "../dom.js";
import { recordExercise } from "../progress.js";

/**
 * Construit le rendu d'un exercice et branche l'enregistrement du score.
 *
 * @param {object} exercise - Descripteur issu du JSON du module.
 * @param {string} moduleId - Identifiant du module parent.
 * @returns {HTMLElement}
 */
export function renderExercise(exercise, moduleId) {
  const root = el("section", {
    class: "exercise",
    "data-testid": "exercise",
    "data-exercise-id": exercise.id,
    "aria-labelledby": `${exercise.id}-title`,
  });
  root.append(
    el("h3", { id: `${exercise.id}-title` }, exercise.title || "Exercice"),
  );
  if (exercise.lead) root.append(el("p", {}, exercise.lead));

  const type = exercise.type;
  if (type === "mcq" || type === "truefalse") {
    root.append(renderChoices(exercise, moduleId, type === "truefalse"));
  } else if (type === "cloze") {
    root.append(renderCloze(exercise, moduleId));
  } else if (type === "match") {
    root.append(renderMatch(exercise, moduleId));
  } else if (type === "order") {
    root.append(renderOrder(exercise, moduleId));
  } else if (type === "prompt") {
    root.append(renderPrompt(exercise, moduleId));
  } else if (type === "case") {
    root.append(renderCase(exercise, moduleId));
  } else {
    root.append(el("p", {}, "Type d'exercice non pris en charge."));
  }
  return root;
}

/**
 * Affiche un encadré de feedback et, le cas échéant, la correction.
 *
 * @param {HTMLElement} container - Zone où insérer le feedback.
 * @param {boolean} ok - Réponse considérée comme juste.
 * @param {string} [explain] - Explication pédagogique.
 * @param {string} [correction] - Correction type.
 * @returns {void}
 */
function showFeedback(container, ok, explain, correction) {
  const existing = container.querySelector(".feedback");
  if (existing) existing.remove();
  const box = el("div", {
    class: ok ? "feedback feedback-ok" : "feedback feedback-ko",
    role: "status",
    "data-testid": "feedback",
  });
  box.append(el("p", {}, ok ? "Bonne réponse." : "Ce n'est pas tout à fait ça."));
  if (explain) box.append(el("p", {}, explain));
  if (correction) {
    box.append(el("p", {}, "Correction : "), el("p", {}, correction));
  }
  container.append(box);
}

/**
 * Normalise une réponse textuelle pour comparaison (casse, accents, espaces).
 *
 * @param {string} value - Saisie brute.
 * @returns {string}
 */
export function normalizeAnswer(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "'")
    .replace(/\s+/g, " ");
}

/**
 * Indique si une saisie correspond à l'une des réponses acceptées.
 *
 * @param {string} value - Saisie.
 * @param {string[]} accepted - Réponses admissibles.
 * @returns {boolean}
 */
export function matchesAccepted(value, accepted) {
  const got = normalizeAnswer(value);
  return (accepted || []).some((item) => normalizeAnswer(item) === got);
}

/**
 * Rendu d'un QCM ou d'un vrai/faux (un seul choix).
 *
 * @param {object} exercise - Descripteur.
 * @param {string} moduleId - Module parent.
 * @param {boolean} isTf - Vrai si l'exercice est un vrai/faux.
 * @returns {HTMLElement}
 */
function renderChoices(exercise, moduleId, isTf) {
  const wrap = el("div");
  const choices = isTf
    ? [
        { id: "true", text: "Vrai" },
        { id: "false", text: "Faux" },
      ]
    : exercise.choices || [];
  const correctId = isTf
    ? exercise.correct
      ? "true"
      : "false"
    : exercise.correct;
  /** @type {string|null} */
  let selected = null;
  const list = el("div", { class: "choice-list", role: "list" });

  const buttons = choices.map((choice, index) => {
    const btn = el(
      "button",
      {
        type: "button",
        class: "choice",
        role: "listitem",
        "data-testid": `choice-${index}`,
        "data-choice-id": choice.id,
        onClick: () => {
          selected = choice.id;
          for (const other of buttons) {
            other.classList.toggle("is-selected", other === btn);
          }
        },
      },
      choice.text,
    );
    return btn;
  });
  for (const btn of buttons) list.append(btn);

  const check = el(
    "button",
    {
      type: "button",
      class: "btn btn-primary",
      "data-testid": "check-answer",
      onClick: () => {
        if (selected == null) return;
        const ok = String(selected) === String(correctId);
        for (const btn of buttons) {
          const id = btn.getAttribute("data-choice-id");
          btn.disabled = true;
          if (String(id) === String(correctId)) btn.classList.add("is-correct");
          else if (id === selected) btn.classList.add("is-wrong");
        }
        check.disabled = true;
        showFeedback(wrap, ok, exercise.explain, exercise.correction);
        recordExercise(moduleId, exercise.id, { correct: ok });
      },
    },
    "Valider",
  );

  wrap.append(list, el("div", { class: "btn-row" }, check));
  return wrap;
}

/**
 * Rendu d'un texte à trous.
 *
 * @param {object} exercise - Descripteur.
 * @param {string} moduleId - Module parent.
 * @returns {HTMLElement}
 */
function renderCloze(exercise, moduleId) {
  const wrap = el("div");
  const paragraph = el("p", { class: "cloze-text" });
  const parts = String(exercise.text || "").split(/(\{\{[^}]+\}\})/g);
  /** @type {Record<string, HTMLInputElement>} */
  const inputs = {};
  for (const part of parts) {
    const match = part.match(/^\{\{([^}]+)\}\}$/);
    if (match) {
      const id = match[1];
      const input = el("input", {
        class: "cloze-input",
        type: "text",
        "data-testid": `cloze-${id}`,
        "aria-label": `Trou ${id}`,
        autocomplete: "off",
        spellcheck: "false",
      });
      inputs[id] = input;
      paragraph.append(input);
    } else {
      paragraph.append(document.createTextNode(part));
    }
  }

  const check = el(
    "button",
    {
      type: "button",
      class: "btn btn-primary",
      "data-testid": "check-answer",
      onClick: () => {
        const blanks = exercise.blanks || {};
        const ids = Object.keys(blanks);
        let good = 0;
        for (const id of ids) {
          const accepted = blanks[id].accepted || blanks[id];
          const ok = matchesAccepted(inputs[id].value, Array.isArray(accepted) ? accepted : [accepted]);
          inputs[id].disabled = true;
          inputs[id].classList.add(ok ? "is-correct" : "is-wrong");
          if (ok) good += 1;
        }
        check.disabled = true;
        const allOk = good === ids.length;
        const correction = ids
          .map((id) => {
            const accepted = blanks[id].accepted || blanks[id];
            const first = Array.isArray(accepted) ? accepted[0] : accepted;
            return `${id} : ${first}`;
          })
          .join(" ; ");
        showFeedback(wrap, allOk, exercise.explain, allOk ? "" : correction);
        recordExercise(moduleId, exercise.id, { correct: allOk, score: good, total: ids.length });
      },
    },
    "Valider",
  );

  wrap.append(paragraph, el("div", { class: "btn-row" }, check));
  return wrap;
}

/**
 * Rendu d'une association (clic à gauche puis à droite, clavier inclus).
 *
 * @param {object} exercise - Descripteur.
 * @param {string} moduleId - Module parent.
 * @returns {HTMLElement}
 */
function renderMatch(exercise, moduleId) {
  const wrap = el("div");
  if (exercise.instruction) wrap.append(el("p", {}, exercise.instruction));
  const left = exercise.left || [];
  const right = exercise.right || [];
  /** @type {Record<string, string>} */
  const pairs = {};
  /** @type {string|null} */
  let picked = null;

  const leftCol = el("div", { class: "match-col", "aria-label": "Éléments à associer" });
  const rightCol = el("div", { class: "match-col", "aria-label": "Correspondances" });
  const board = el("div", { class: "match-board" }, leftCol, rightCol);

  /**
   * Met à jour les classes visuelles des pastilles.
   * @returns {void}
   */
  function refresh() {
    for (const btn of leftCol.querySelectorAll(".chip")) {
      const id = btn.getAttribute("data-id");
      btn.classList.toggle("is-picked", picked === id);
      btn.classList.toggle("is-paired", Boolean(pairs[id]));
    }
    const used = new Set(Object.values(pairs));
    for (const btn of rightCol.querySelectorAll(".chip")) {
      const id = btn.getAttribute("data-id");
      btn.classList.toggle("is-paired", used.has(id));
    }
  }

  for (const item of left) {
    leftCol.append(
      el(
        "button",
        {
          type: "button",
          class: "chip",
          "data-id": item.id,
          onClick: () => {
            picked = item.id;
            refresh();
          },
        },
        item.text,
      ),
    );
  }
  for (const item of right) {
    rightCol.append(
      el(
        "button",
        {
          type: "button",
          class: "chip",
          "data-id": item.id,
          onClick: () => {
            if (!picked) return;
            for (const [key, value] of Object.entries(pairs)) {
              if (value === item.id) delete pairs[key];
            }
            pairs[picked] = item.id;
            picked = null;
            refresh();
          },
        },
        item.text,
      ),
    );
  }

  const check = el(
    "button",
    {
      type: "button",
      class: "btn btn-primary",
      "data-testid": "check-answer",
      onClick: () => {
        const expected = exercise.pairs || {};
        const keys = Object.keys(expected);
        let good = 0;
        for (const key of keys) {
          if (String(pairs[key]) === String(expected[key])) good += 1;
        }
        check.disabled = true;
        const allOk = good === keys.length;
        const correction = keys
          .map((key) => {
            const leftLabel = left.find((item) => item.id === key)?.text || key;
            const rightLabel = right.find((item) => item.id === expected[key])?.text || expected[key];
            return `${leftLabel} → ${rightLabel}`;
          })
          .join(" ; ");
        showFeedback(wrap, allOk, exercise.explain, allOk ? "" : correction);
        recordExercise(moduleId, exercise.id, { correct: allOk, score: good, total: keys.length });
      },
    },
    "Valider",
  );

  wrap.append(board, el("div", { class: "btn-row" }, check));
  return wrap;
}

/**
 * Rendu d'un exercice d'ordonnancement (boutons monter / descendre).
 *
 * @param {object} exercise - Descripteur.
 * @param {string} moduleId - Module parent.
 * @returns {HTMLElement}
 */
function renderOrder(exercise, moduleId) {
  const wrap = el("div");
  if (exercise.instruction) wrap.append(el("p", {}, exercise.instruction));
  /** @type {Array<{id: string, text: string}>} */
  const items = (exercise.items || []).map((item) => ({ ...item }));
  const list = el("ol", { class: "order-list" });

  /**
   * Reconstruit la liste dans l'ordre actuel.
   * @returns {void}
   */
  function redraw() {
    while (list.firstChild) list.removeChild(list.firstChild);
    items.forEach((item, index) => {
      const row = el("li", { class: "order-item", "data-id": item.id });
      row.append(
        el("span", {}, `${index + 1}. ${item.text}`),
        el(
          "button",
          {
            type: "button",
            class: "icon-btn",
            "aria-label": `Monter ${item.text}`,
            disabled: index === 0,
            onClick: () => {
              if (index === 0) return;
              const tmp = items[index - 1];
              items[index - 1] = items[index];
              items[index] = tmp;
              redraw();
            },
          },
          "↑",
        ),
        el(
          "button",
          {
            type: "button",
            class: "icon-btn",
            "aria-label": `Descendre ${item.text}`,
            disabled: index === items.length - 1,
            onClick: () => {
              if (index === items.length - 1) return;
              const tmp = items[index + 1];
              items[index + 1] = items[index];
              items[index] = tmp;
              redraw();
            },
          },
          "↓",
        ),
      );
      list.append(row);
    });
  }
  redraw();

  const check = el(
    "button",
    {
      type: "button",
      class: "btn btn-primary",
      "data-testid": "check-answer",
      onClick: () => {
        const expected = exercise.correctOrder || [];
        const got = items.map((item) => item.id);
        const ok = expected.every((id, index) => id === got[index]);
        check.disabled = true;
        const correction = expected
          .map((id, index) => {
            const label = (exercise.items || []).find((item) => item.id === id)?.text || id;
            return `${index + 1}. ${label}`;
          })
          .join(" ");
        showFeedback(wrap, ok, exercise.explain, ok ? "" : correction);
        recordExercise(moduleId, exercise.id, { correct: ok });
      },
    },
    "Valider",
  );

  wrap.append(list, el("div", { class: "btn-row" }, check));
  return wrap;
}

/**
 * Rendu d'un exercice « améliorer un prompt » : saisie, auto-évaluation des critères, corrigé.
 *
 * @param {object} exercise - Descripteur.
 * @param {string} moduleId - Module parent.
 * @returns {HTMLElement}
 */
function renderPrompt(exercise, moduleId) {
  const wrap = el("div");
  if (exercise.original) {
    wrap.append(el("p", {}, "Prompt de départ :"), el("p", {}, exercise.original));
  }
  const area = el("textarea", {
    class: "prompt-input",
    "data-testid": "prompt-input",
    "aria-label": "Votre prompt amélioré",
  });
  if (exercise.starter) area.value = exercise.starter;
  const criteriaList = el("ul", { class: "criteria" });
  const checks = (exercise.criteria || []).map((criterion) => {
    const box = el("input", {
      type: "checkbox",
      id: `${exercise.id}-${criterion.id}`,
    });
    const item = el(
      "li",
      {},
      box,
      el("label", { htmlFor: `${exercise.id}-${criterion.id}` }, criterion.label),
    );
    criteriaList.append(item);
    return { criterion, box };
  });

  const check = el(
    "button",
    {
      type: "button",
      class: "btn btn-primary",
      "data-testid": "check-answer",
      onClick: () => {
        const text = area.value || "";
        let autoHits = 0;
        let requiredHits = 0;
        let requiredTotal = 0;
        for (const { criterion, box } of checks) {
          const needles = criterion.keywords || [];
          const hit = needles.length === 0 ? box.checked : needles.some((word) => normalizeAnswer(text).includes(normalizeAnswer(word)));
          if (hit) {
            box.checked = true;
            autoHits += 1;
          }
          if (criterion.required) {
            requiredTotal += 1;
            if (hit || box.checked) requiredHits += 1;
          }
        }
        const ok = requiredTotal ? requiredHits === requiredTotal : autoHits > 0 || checks.every((item) => item.box.checked);
        area.disabled = true;
        check.disabled = true;
        const correction = exercise.modelAnswer || exercise.correction || "";
        showFeedback(wrap, ok, exercise.explain, correction);
        recordExercise(moduleId, exercise.id, {
          correct: ok,
          score: requiredTotal ? requiredHits : autoHits,
          total: requiredTotal || checks.length || 1,
        });
      },
    },
    "Comparer au corrigé",
  );

  wrap.append(
    el("label", { class: "muted" }, "Votre version améliorée"),
    area,
    el("p", {}, "Cochez les critères que vous pensez avoir couverts (certains sont détectés automatiquement) :"),
    criteriaList,
    el("div", { class: "btn-row" }, check),
  );
  return wrap;
}

/**
 * Rendu d'une étude de cas : scénario, question, soit QCM, soit réponse libre + corrigé.
 *
 * @param {object} exercise - Descripteur.
 * @param {string} moduleId - Module parent.
 * @returns {HTMLElement}
 */
function renderCase(exercise, moduleId) {
  const wrap = el("div");
  if (exercise.scenario) wrap.append(el("p", {}, exercise.scenario));
  if (exercise.question) wrap.append(el("p", {}, exercise.question));
  if (exercise.choices && exercise.correct) {
    wrap.append(renderChoices(exercise, moduleId, false));
    return wrap;
  }
  const area = el("textarea", {
    class: "case-input",
    "data-testid": "case-input",
    "aria-label": "Votre analyse",
  });
  const check = el(
    "button",
    {
      type: "button",
      class: "btn btn-primary",
      "data-testid": "check-answer",
      onClick: () => {
        const text = normalizeAnswer(area.value);
        const needles = exercise.keywords || [];
        const hits = needles.filter((word) => text.includes(normalizeAnswer(word))).length;
        const ok = needles.length ? hits >= Math.ceil(needles.length * 0.5) : text.length > 40;
        area.disabled = true;
        check.disabled = true;
        showFeedback(wrap, ok, exercise.explain, exercise.modelAnswer || exercise.correction);
        recordExercise(moduleId, exercise.id, {
          correct: ok,
          score: needles.length ? hits : ok ? 1 : 0,
          total: needles.length || 1,
        });
      },
    },
    "Voir le corrigé",
  );
  wrap.append(area, el("div", { class: "btn-row" }, check));
  return wrap;
}
