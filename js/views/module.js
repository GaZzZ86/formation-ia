/**
 * Lecteur de module : accroche, cours, exemples, exercices, quiz, récapitulatif.
 */

import { el, clear } from "../dom.js";
import { navigate, modulePath } from "../router.js";
import { nextModule } from "../catalog.js";
import { getModuleProgress, updateModuleProgress, recordQuiz, markCompleted } from "../progress.js";
import { renderExercise } from "../exercises/index.js";
import { renderMedia, renderFigure } from "../media/animations.js";
import { startNarration, stopSpeech, pauseSpeech, resumeSpeech, setRate, getRate, createVoiceSelector } from "../speech.js";
import { statusBadge } from "./home.js";

const STEPS = [
  { id: "hook", label: "Accroche" },
  { id: "course", label: "Cours" },
  { id: "examples", label: "Exemples" },
  { id: "exercises", label: "Exercices" },
  { id: "quiz", label: "Quiz final" },
  { id: "recap", label: "Récapitulatif" },
];

/**
 * Rend le lecteur de module, ou l'écran « bientôt disponible » pour un squelette.
 *
 * @param {object} catalog - Catalogue chargé.
 * @param {object} entry - Entrée catalogue du module.
 * @param {object} data - Contenu JSON du module.
 * @param {object} level - Niveau parent.
 * @returns {HTMLElement}
 */
export function renderModulePage(catalog, entry, data, level) {
  stopSpeech();
  if (data.status !== "published") {
    return renderComingSoon(data, entry, level);
  }
  const state = getModuleProgress(data.id);
  /** @type {{step: string, sectionIndex: number, quizIndex: number, exerciseIndex: number, root: HTMLElement}} */
  const ctx = {
    step: STEPS.some((item) => item.id === state.step) ? state.step : "hook",
    sectionIndex: state.sectionIndex || 0,
    exerciseIndex: 0,
    quizIndex: 0,
    root: el("div"),
  };

  const layout = el("div", { class: "module-layout", "data-testid": "module-page" });
  const aside = el("aside", { class: "module-aside", "aria-label": "Étapes du module" });
  const main = el("div", { class: "module-main", id: "module-main", tabindex: "-1" });
  layout.append(aside, main);

  /**
   * Reconstruit le sommaire et le contenu de l'étape courante.
   * @returns {void}
   */
  function refresh() {
    updateModuleProgress(data.id, {
      ...getModuleProgress(data.id),
      status: getModuleProgress(data.id).status === "completed" ? "completed" : "in-progress",
      step: ctx.step,
      sectionIndex: ctx.sectionIndex,
    });
    clear(aside);
    aside.append(renderStepper(ctx, (stepId, sectionIndex) => {
      ctx.step = stepId;
      if (typeof sectionIndex === "number") ctx.sectionIndex = sectionIndex;
      ctx.exerciseIndex = 0;
      ctx.quizIndex = 0;
      refresh();
    }, data));
    clear(main);
    const content = renderStep(data, ctx, {
      onChange: refresh,
      catalog,
      level,
    });
    main.append(content);
    window.scrollTo(0, 0);
  }

  bindRefresh(ctx, refresh);
  refresh();
  return layout;
}

/**
 * Affiche un module non encore rédigé, à partir des éléments de la trame.
 *
 * @param {object} data - JSON squelette.
 * @param {object} entry - Entrée catalogue.
 * @param {object} level - Niveau parent.
 * @returns {HTMLElement}
 */
function renderComingSoon(data, entry, level) {
  const page = el("div", { class: "page page-narrow soon-panel", "data-testid": "coming-soon" });
  page.append(
    el("p", { class: "kicker" }, `Niveau ${level?.number || ""} · ${level?.title || ""}`),
    el("h1", {}, data.title || entry.title),
    statusBadge({ status: "coming-soon" }, { status: "not-started" }),
    el("p", {}, `Durée prévue : ${data.durationMinutes || entry.durationMinutes || "?"} minutes.`),
    el("p", { class: "callout" }, "Ce module est bientôt disponible. La trame ci-dessous est déjà fixée ; le cours détaillé sera ajouté dans un prochain lot."),
  );
  if (data.prerequisites?.length) {
    page.append(
      el("h2", {}, "Prérequis"),
      el("p", {}, data.prerequisites.map((item) => item.label || item.id).join(", ")),
    );
  }
  if (data.objectives?.length) {
    page.append(el("h2", {}, "Objectifs pédagogiques"), list(data.objectives));
  }
  if (data.plan?.length) {
    page.append(el("h2", {}, "Plan prévu"), list(data.plan, true));
  }
  if (data.hook?.video?.script) {
    page.append(
      el("h2", {}, "Vidéo prévue"),
      el("div", { class: "video-placeholder" }, el("strong", {}, "Vidéo à venir"), el("p", {}, data.hook.video.script)),
    );
  }
  if (data.narration?.theme) {
    page.append(el("h2", {}, "Narration"), el("p", {}, data.narration.theme));
  }
  if (data.exercises?.length) {
    page.append(
      el("h2", {}, "Exercices prévus"),
      list(data.exercises.map((item) => `${labelType(item.type)} : ${item.title || item.lead || "à rédiger"}`)),
    );
  }
  return page;
}

/**
 * Libellé français d'un type d'exercice.
 *
 * @param {string} type - Type technique.
 * @returns {string}
 */
function labelType(type) {
  const map = {
    mcq: "QCM",
    truefalse: "Vrai/faux",
    cloze: "Texte à trous",
    match: "Association",
    order: "Ordonnancement",
    prompt: "Améliorer un prompt",
    case: "Étude de cas",
  };
  return map[type] || type || "Exercice";
}

/**
 * Construit une liste à puces ou numérotée.
 *
 * @param {string[]} items - Éléments.
 * @param {boolean} [ordered=false] - Liste numérotée.
 * @returns {HTMLElement}
 */
function list(items, ordered = false) {
  const node = el(ordered ? "ol" : "ul", { class: "content-list" });
  for (const item of items) node.append(el("li", {}, item));
  return node;
}

/**
 * Sommaire des étapes du module, avec sous-navigation du cours.
 *
 * @param {string} current - Étape active.
 * @param {(id: string) => void} onSelect - Changement d'étape.
 * @param {object} data - Module.
 * @returns {HTMLElement}
 */
function renderStepper(ctx, onSelect, data) {
  const current = ctx.step;
  const nav = el("nav", { "aria-label": "Progression dans le module" });
  const listEl = el("ol", { class: "stepper" });
  const reached = STEPS.findIndex((item) => item.id === current);
  STEPS.forEach((step, index) => {
    const btn = el(
      "button",
      {
        type: "button",
        class: `${index === reached ? "is-current" : ""} ${index < reached ? "is-done" : ""}`.trim(),
        "aria-current": index === reached ? "step" : undefined,
        "data-testid": `step-${step.id}`,
        onClick: () => onSelect(step.id),
      },
      `${index + 1}. ${step.label}`,
    );
    listEl.append(el("li", {}, btn));
  });
  nav.append(listEl);
  if (current === "course" && data.sections?.length) {
    const sub = el("ul", { class: "section-nav", "aria-label": "Sections du cours" });
    data.sections.forEach((section, index) => {
      sub.append(
        el(
          "li",
          {},
          el(
            "button",
            {
              type: "button",
              class: index === (ctx.sectionIndex || 0) ? "is-current" : "",
              onClick: () => onSelect("course", index),
            },
            section.title,
          ),
        ),
      );
    });
    nav.append(sub);
  }
  return nav;
}

/**
 * Aiguille le contenu d'une étape.
 *
 * @param {object} data - Module.
 * @param {object} ctx - État du lecteur.
 * @param {object} helpers - Callbacks et catalogue.
 * @returns {HTMLElement}
 */
function renderStep(data, ctx, helpers) {
  if (ctx.step === "hook") return renderHook(data, ctx);
  if (ctx.step === "course") return renderCourse(data, ctx);
  if (ctx.step === "examples") return renderExamples(data, ctx);
  if (ctx.step === "exercises") return renderExercises(data, ctx);
  if (ctx.step === "quiz") return renderQuiz(data, ctx);
  return renderRecap(data, ctx, helpers);
}

/**
 * Barre de narration (synthèse vocale ou fichier audio).
 *
 * @param {() => {text: string, audioSrc?: string|null}} getPayload - Texte ou audio à lire.
 * @returns {HTMLElement}
 */
function speechBar(getPayload) {
  const status = el("span", { class: "muted", "data-testid": "speech-status" }, "Lecture arrêtée");
  const play = el(
    "button",
    {
      type: "button",
      class: "btn",
      "data-testid": "speech-play",
      onClick: () => {
        startNarration(getPayload());
        status.textContent = "Lecture en cours";
      },
    },
    "Lire",
  );
  const pause = el(
    "button",
    {
      type: "button",
      class: "btn",
      "data-testid": "speech-pause",
      onClick: () => {
        pauseSpeech();
        status.textContent = "Lecture en pause";
      },
    },
    "Pause",
  );
  const resume = el(
    "button",
    {
      type: "button",
      class: "btn",
      "data-testid": "speech-resume",
      onClick: () => {
        resumeSpeech();
        status.textContent = "Lecture en cours";
      },
    },
    "Reprendre",
  );
  const stop = el(
    "button",
    {
      type: "button",
      class: "btn",
      "data-testid": "speech-stop",
      onClick: () => {
        stopSpeech();
        status.textContent = "Lecture arrêtée";
      },
    },
    "Arrêter",
  );
  const rate = el("select", {
    "aria-label": "Vitesse de lecture",
    "data-testid": "speech-rate",
    onChange: (event) => setRate(event.target.value),
  });
  for (const value of ["0.75", "1", "1.25", "1.5"]) {
    const option = el("option", { value }, value === "1" ? "Vitesse 1×" : `${value}×`);
    if (Number(value) === getRate()) option.selected = true;
    rate.append(option);
  }
  const voiceSelect = createVoiceSelector();
  return el("div", { class: "speech-bar", "data-testid": "speech-bar" }, play, pause, resume, stop, rate, voiceSelect, status);
}

/**
 * Concatène les paragraphes d'une liste de blocs textuels.
 *
 * @param {object[]} blocks - Blocs de contenu.
 * @returns {string}
 */
function textFromBlocks(blocks) {
  return (blocks || [])
    .map((block) => {
      if (block.type === "p" || block.type === "callout") return block.text || "";
      if (block.type === "list") return (block.items || []).join(". ");
      return "";
    })
    .filter(Boolean)
    .join("\n");
}

/**
 * Rend un bloc de contenu de cours (paragraphe, liste, encadré, figure).
 *
 * @param {object} block - Bloc typé.
 * @returns {HTMLElement | null}
 */
export function renderBlock(block) {
  if (!block) return null;
  if (block.type === "p") return el("p", {}, block.text || "");
  if (block.type === "list") return list(block.items || [], Boolean(block.ordered));
  if (block.type === "callout") {
    return el("div", { class: `callout${block.tone ? ` callout-${block.tone}` : ""}`, role: "note" }, block.text || "");
  }
  if (block.type === "figure") {
    return renderFigure({ src: block.src, alt: block.alt, caption: block.caption });
  }
  if (block.type === "quote") {
    const quote = el("blockquote", { class: "callout" }, el("p", {}, block.text || ""));
    if (block.cite) quote.append(el("p", { class: "muted" }, block.cite));
    return quote;
  }
  if (block.type === "media") return renderMedia(block);
  return el("p", {}, block.text || "");
}

/**
 * Boutons de navigation entre étapes.
 *
 * @param {object} ctx - État du lecteur.
 * @param {string} [nextStep] - Étape suivante.
 * @param {string} [prevStep] - Étape précédente.
 * @param {string} [nextLabel] - Libellé du bouton suivant.
 * @returns {HTMLElement}
 */
function stepNav(ctx, nextStep, prevStep, nextLabel) {
  const row = el("div", { class: "btn-row" });
  if (prevStep) {
    row.append(
      el(
        "button",
        {
          type: "button",
          class: "btn",
          "data-testid": "prev-step",
          onClick: () => {
            ctx.step = prevStep;
            ctx.root.dispatchEvent?.(new Event("change"));
          },
        },
        "Étape précédente",
      ),
    );
  }
  if (nextStep) {
    row.append(
      el(
        "button",
        {
          type: "button",
          class: "btn btn-primary",
          "data-testid": "next-step",
          onClick: () => {
            ctx.step = nextStep;
          },
        },
        nextLabel || "Étape suivante",
      ),
    );
  }
  return row;
}

/**
 * Accroche du module.
 *
 * @param {object} data - Module.
 * @param {object} ctx - État.
 * @returns {HTMLElement}
 */
function renderHook(data, ctx) {
  const hook = data.hook || {};
  const wrap = el("article", { "data-testid": "step-hook-content" });
  wrap.append(
    el("p", { class: "kicker" }, `${data.number} · ${data.durationMinutes} min`),
    el("h1", {}, data.title),
    speechBar(() => ({
      text: [hook.title, ...(hook.blocks ? hook.blocks.map((b) => b.text).filter(Boolean) : hook.text || [])].join(". "),
      audioSrc: data.narration?.audioSrc || hook.audioSrc || null,
    })),
  );
  if (hook.video) wrap.append(renderMedia(hook.video));
  if (hook.title && hook.title !== data.title) wrap.append(el("h2", {}, hook.title));
  const blocks = hook.blocks || (hook.text || []).map((text) => ({ type: "p", text }));
  for (const block of blocks) {
    const node = renderBlock(block);
    if (node) wrap.append(node);
  }
  if (data.objectives?.length) {
    wrap.append(el("h2", {}, "À l'issue de ce module, vous serez capable de :"), list(data.objectives));
  }
  const nav = stepNav(ctx, "course", null, "Commencer le cours");
  const nextBtn = nav.querySelector("[data-testid=next-step]");
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      ctx.step = "course";
      ctx.sectionIndex = 0;
    });
  }
  /* Les boutons stepNav ne rafraîchissent pas seuls : on les reconnecte ci-dessous. */
  wrap.append(hookNav(ctx));
  return wrap;
}

/**
 * Navigation de l'accroche vers le cours, avec rafraîchissement assuré par le parent.
 * Les boutons émettent une action sur ctx puis le parent s'en sert via des écouteurs posés ici.
 *
 * @param {object} ctx - État du lecteur (muté, puis relancé par le rendu parent).
 * @returns {HTMLElement}
 */
function hookNav(ctx) {
  return el(
    "div",
    { class: "btn-row" },
    el(
      "button",
      {
        type: "button",
        class: "btn btn-primary",
        "data-testid": "next-step",
        onClick: () => {
          ctx.step = "course";
          ctx.sectionIndex = 0;
          ctx.refresh?.();
        },
      },
      "Commencer le cours",
    ),
  );
}

/**
 * Cours : une section à la fois.
 *
 * @param {object} data - Module.
 * @param {object} ctx - État.
 * @returns {HTMLElement}
 */
function renderCourse(data, ctx) {
  const sections = data.sections || [];
  const index = Math.min(Math.max(0, ctx.sectionIndex || 0), Math.max(0, sections.length - 1));
  ctx.sectionIndex = index;
  const section = sections[index] || { title: "Cours", blocks: [] };
  const wrap = el("article", { "data-testid": "step-course-content" });
  wrap.append(
    el("h2", {}, section.title),
    speechBar(() => ({
      text: `${section.title}. ${textFromBlocks(section.blocks)}`,
      audioSrc: section.audioSrc || data.narration?.audioSrc || null,
    })),
  );
  for (const block of section.blocks || []) {
    const node = renderBlock(block);
    if (node) wrap.append(node);
  }
  const row = el("div", { class: "btn-row" });
  if (index > 0) {
    row.append(
      el(
        "button",
        {
          type: "button",
          class: "btn",
          "data-testid": "prev-section",
          onClick: () => {
            ctx.sectionIndex = index - 1;
            ctx.refresh?.();
          },
        },
        "Section précédente",
      ),
    );
  }
  if (index < sections.length - 1) {
    row.append(
      el(
        "button",
        {
          type: "button",
          class: "btn btn-primary",
          "data-testid": "next-section",
          onClick: () => {
            ctx.sectionIndex = index + 1;
            ctx.refresh?.();
          },
        },
        "Section suivante",
      ),
    );
  } else {
    row.append(
      el(
        "button",
        {
          type: "button",
          class: "btn btn-primary",
          "data-testid": "next-step",
          onClick: () => {
            ctx.step = "examples";
            ctx.refresh?.();
          },
        },
        "Voir les exemples",
      ),
    );
  }
  wrap.append(row);
  return wrap;
}

/**
 * Exemples commentés.
 *
 * @param {object} data - Module.
 * @param {object} ctx - État.
 * @returns {HTMLElement}
 */
function renderExamples(data, ctx) {
  const wrap = el("article", { "data-testid": "step-examples-content" });
  wrap.append(el("h2", {}, "Exemples"), speechBar(() => ({
    text: (data.examples || []).map((item) => `${item.title || ""}. ${textFromBlocks(item.blocks || [])}`).join("\n"),
    audioSrc: data.narration?.audioSrc || null,
  })));
  for (const example of data.examples || []) {
    wrap.append(el("h3", {}, example.title || "Exemple"));
    for (const block of example.blocks || []) {
      const node = renderBlock(block);
      if (node) wrap.append(node);
    }
  }
  if (!(data.examples || []).length) {
    wrap.append(el("p", {}, "Les exemples de ce module sont intégrés au fil du cours."));
  }
  wrap.append(stepButtons(ctx, "exercises", "course", "Passer aux exercices"));
  return wrap;
}

/**
 * Exercices formatifs, un à la fois.
 *
 * @param {object} data - Module.
 * @param {object} ctx - État.
 * @returns {HTMLElement}
 */
function renderExercises(data, ctx) {
  const exercises = data.exercises || [];
  const wrap = el("article", { "data-testid": "step-exercises-content" });
  if (!exercises.length) {
    wrap.append(el("h2", {}, "Exercices"), el("p", {}, "Aucun exercice formatif dans ce module."), stepButtons(ctx, "quiz", "examples", "Passer au quiz"));
    return wrap;
  }
  const index = Math.min(ctx.exerciseIndex || 0, exercises.length - 1);
  ctx.exerciseIndex = index;
  const exercise = exercises[index];
  wrap.append(el("p", { class: "muted" }, `Exercice ${index + 1} sur ${exercises.length}`));
  wrap.append(renderExercise(exercise, data.id));
  const row = el("div", { class: "btn-row" });
  if (index > 0) {
    row.append(
      el(
        "button",
        {
          type: "button",
          class: "btn",
          onClick: () => {
            ctx.exerciseIndex = index - 1;
            ctx.refresh?.();
          },
        },
        "Exercice précédent",
      ),
    );
  }
  if (index < exercises.length - 1) {
    row.append(
      el(
        "button",
        {
          type: "button",
          class: "btn btn-primary",
          "data-testid": "next-exercise",
          onClick: () => {
            ctx.exerciseIndex = index + 1;
            ctx.refresh?.();
          },
        },
        "Exercice suivant",
      ),
    );
  } else {
    row.append(
      el(
        "button",
        {
          type: "button",
          class: "btn btn-primary",
          "data-testid": "next-step",
          onClick: () => {
            ctx.step = "quiz";
            ctx.refresh?.();
          },
        },
        "Passer au quiz final",
      ),
    );
  }
  wrap.append(row);
  return wrap;
}

/**
 * Quiz final, questions une à une, score à la fin.
 *
 * @param {object} data - Module.
 * @param {object} ctx - État.
 * @returns {HTMLElement}
 */
function renderQuiz(data, ctx) {
  const questions = data.quiz || [];
  const wrap = el("article", { "data-testid": "step-quiz-content" });
  wrap.append(el("h2", {}, "Quiz final"));
  if (!questions.length) {
    wrap.append(el("p", {}, "Pas de quiz dans ce module."), stepButtons(ctx, "recap", "exercises", "Voir le récapitulatif"));
    return wrap;
  }
  if (!ctx.quizAnswers) ctx.quizAnswers = [];
  if (ctx.quizDone) {
    const score = ctx.quizAnswers.filter(Boolean).length;
    recordQuiz(data.id, score, questions.length);
    wrap.append(
      el("p", { "data-testid": "quiz-score" }, `Score : ${score} / ${questions.length}`),
      el("p", {}, score / questions.length >= 0.6
        ? "Vous avez atteint le seuil de validation de ce module (60 %)."
        : "Vous pouvez relire le cours et retenter le quiz. Le meilleur score est conservé."),
      el(
        "div",
        { class: "btn-row" },
        el(
          "button",
          {
            type: "button",
            class: "btn",
            "data-testid": "retry-quiz",
            onClick: () => {
              ctx.quizIndex = 0;
              ctx.quizAnswers = [];
              ctx.quizDone = false;
              ctx.refresh?.();
            },
          },
          "Retenter le quiz",
        ),
        el(
          "button",
          {
            type: "button",
            class: "btn btn-primary",
            "data-testid": "next-step",
            onClick: () => {
              ctx.step = "recap";
              ctx.refresh?.();
            },
          },
          "Voir le récapitulatif",
        ),
      ),
    );
    return wrap;
  }
  const index = ctx.quizIndex || 0;
  const question = questions[index];
  wrap.append(el("p", { class: "muted" }, `Question ${index + 1} sur ${questions.length}`));
  const questionUi = renderExercise({ ...question, id: question.id || `quiz-${index}`, title: question.title || `Question ${index + 1}` }, data.id);
  wrap.append(questionUi);
  wrap.append(
    el(
      "div",
      { class: "btn-row" },
      el(
        "button",
        {
          type: "button",
          class: "btn btn-primary",
          "data-testid": "next-question",
          onClick: () => {
            const feedback = questionUi.querySelector("[data-testid=feedback]");
            if (!feedback) return;
            ctx.quizAnswers[index] = feedback.classList.contains("feedback-ok");
            if (index < questions.length - 1) {
              ctx.quizIndex = index + 1;
            } else {
              ctx.quizDone = true;
            }
            ctx.refresh?.();
          },
        },
        index < questions.length - 1 ? "Question suivante" : "Voir mon score",
      ),
    ),
  );
  return wrap;
}

/**
 * Récapitulatif, lien vers le module suivant, marquage comme terminé.
 *
 * @param {object} data - Module.
 * @param {object} ctx - État.
 * @param {object} helpers - Catalogue et callbacks.
 * @returns {HTMLElement}
 */
function renderRecap(data, ctx, helpers) {
  markCompleted(data.id);
  const wrap = el("article", { "data-testid": "step-recap-content" });
  wrap.append(
    el("h2", {}, "Récapitulatif"),
    speechBar(() => ({
      text: `${data.title}. ${(data.recap?.points || []).join(". ")}`,
      audioSrc: data.narration?.audioSrc || null,
    })),
    list(data.recap?.points || ["Vous avez terminé ce module."]),
  );
  if (data.recap?.next) wrap.append(el("p", {}, data.recap.next));
  const following = nextModule(helpers.catalog, data.id);
  const row = el("div", { class: "btn-row" });
  row.append(
    el(
      "button",
      {
        type: "button",
        class: "btn",
        onClick: () => {
          ctx.step = "hook";
          ctx.refresh?.();
        },
      },
      "Revenir à l'accroche",
    ),
  );
  if (following) {
    row.append(
      el(
        "button",
        {
          type: "button",
          class: "btn btn-primary",
          "data-testid": "next-module",
          onClick: () => navigate(modulePath(following.id)),
        },
        `Module suivant : ${following.title}`,
      ),
    );
  }
  wrap.append(row);
  return wrap;
}

/**
 * Boutons précédent / suivant qui s'appuient sur ctx.refresh.
 *
 * @param {object} ctx - État.
 * @param {string} nextStep - Étape suivante.
 * @param {string} prevStep - Étape précédente.
 * @param {string} nextLabel - Libellé.
 * @returns {HTMLElement}
 */
function stepButtons(ctx, nextStep, prevStep, nextLabel) {
  const row = el("div", { class: "btn-row" });
  if (prevStep) {
    row.append(
      el(
        "button",
        {
          type: "button",
          class: "btn",
          "data-testid": "prev-step",
          onClick: () => {
            ctx.step = prevStep;
            ctx.refresh?.();
          },
        },
        "Étape précédente",
      ),
    );
  }
  if (nextStep) {
    row.append(
      el(
        "button",
        {
          type: "button",
          class: "btn btn-primary",
          "data-testid": "next-step",
          onClick: () => {
            ctx.step = nextStep;
            ctx.refresh?.();
          },
        },
        nextLabel || "Étape suivante",
      ),
    );
  }
  return row;
}

/**
 * Injecte la fonction refresh dans le contexte après création du layout.
 * Appelée par renderModulePage.
 *
 * @param {object} ctx - Contexte.
 * @param {() => void} refresh - Fonction de rafraîchissement.
 * @returns {void}
 */
export function bindRefresh(ctx, refresh) {
  ctx.refresh = refresh;
}
