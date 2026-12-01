/**
 * Animations pédagogiques SVG/CSS, utilisées à la place des vidéos courtes
 * lorsqu'aucun fichier mp4 n'est encore fourni.
 * Couleurs modernisées (palette indigo).
 */

import { el, svgEl } from "../dom.js";
import { appUrl } from "../base.js";

/**
 * Construit le bloc média d'une étape : vidéo mp4, animation, ou emplacement « à venir ».
 *
 * @param {{src?: string|null, script?: string, animation?: string, title?: string}} media - Descripteur média.
 * @returns {HTMLElement | null}
 */
export function renderMedia(media) {
  if (!media) return null;
  const wrap = el("div", { class: "media-block", "data-testid": "media-block" });
  if (media.src) {
    const video = el("video", {
      controls: true,
      playsinline: true,
      preload: "metadata",
      "aria-label": media.title || "Vidéo du module",
    });
    const source = el("source", { src: appUrl(media.src), type: "video/mp4" });
    video.append(source);
    wrap.append(video);
  } else if (media.animation) {
    wrap.append(buildAnimation(media.animation, media.title));
  } else {
    wrap.append(
      el(
        "div",
        { class: "video-placeholder", "data-testid": "video-placeholder" },
        el("strong", {}, "Vidéo à venir"),
        el("p", {}, media.title || "Une courte vidéo accompagnera bientôt cette étape."),
      ),
    );
  }
  if (media.script) {
    wrap.append(
      el(
        "div",
        { class: "video-script" },
        el("strong", {}, "Script de la vidéo : "),
        media.script,
      ),
    );
  }
  return wrap;
}

/**
 * Aiguille vers le constructeur d'animation demandé.
 *
 * @param {string} id - Identifiant d'animation.
 * @param {string} [title] - Titre accessible.
 * @returns {HTMLElement}
 */
export function buildAnimation(id, title) {
  const builders = {
    "timeline-1956": animTimeline,
    "lexicon-six": animLexicon,
    "three-situations": animSituations,
    "sentence-build": animSentence,
    "day-with-ai": animDay,
    "two-tools": animTwoTools,
    "false-citation": animFalseCitation,
  };
  const build = builders[id] || animFallback;
  const stage = el("div", {
    class: "animation-stage",
    "data-testid": "animation",
    "data-animation": id,
  });
  stage.append(build(title || "Animation pédagogique"));
  return stage;
}

/**
 * Dessine une frise de jalons historiques qui apparaissent l'un après l'autre.
 *
 * @param {string} title - Titre accessible.
 * @returns {SVGElement}
 */
function animTimeline(title) {
  const marks = [
    { year: "1950", label: "Turing", x: 70 },
    { year: "1956", label: "Dartmouth", x: 160 },
    { year: "1973", label: "Premier hiver", x: 250 },
    { year: "1997", label: "Deep Blue", x: 340 },
    { year: "2012", label: "AlexNet", x: 430 },
    { year: "2017", label: "Transformers", x: 520 },
    { year: "2022", label: "ChatGPT", x: 610 },
  ];
  const svg = svgEl("svg", {
    viewBox: "0 0 680 220",
    role: "img",
    "aria-label": title,
  });
  svg.append(
    svgEl("rect", { x: 0, y: 0, width: 680, height: 220, fill: "#f1f5f9" }),
    svgEl("text", { x: 24, y: 36, fill: "#6366f1", "font-size": 16, "font-weight": 700, "font-family": "system-ui, sans-serif" }, "Jalons de l'intelligence artificielle"),
    svgEl("line", { x1: 50, y1: 120, x2: 640, y2: 120, stroke: "#6366f1", "stroke-width": 3 }),
  );
  marks.forEach((mark, index) => {
    const group = svgEl("g", { class: `anim-item anim-delay-${index + 1}` });
    group.append(
      svgEl("circle", { cx: mark.x, cy: 120, r: 8, fill: "#6366f1" }),
      svgEl("text", { x: mark.x, y: 86, fill: "#0f172a", "font-size": 13, "font-weight": 700, "text-anchor": "middle", "font-family": "system-ui, sans-serif" }, mark.year),
      svgEl("text", { x: mark.x, y: 156, fill: "#64748b", "font-size": 11, "text-anchor": "middle", "font-family": "system-ui, sans-serif" }, mark.label),
    );
    svg.append(group);
  });
  return svg;
}

/**
 * Affiche six termes essentiels, l'un après l'autre.
 *
 * @param {string} title - Titre accessible.
 * @returns {SVGElement}
 */
function animLexicon(title) {
  const terms = ["Modèle", "Donnée", "Inférence", "Token", "Prompt", "Hallucination"];
  const svg = svgEl("svg", { viewBox: "0 0 680 200", role: "img", "aria-label": title });
  svg.append(svgEl("rect", { x: 0, y: 0, width: 680, height: 200, fill: "#f1f5f9" }));
  terms.forEach((term, index) => {
    const col = index % 3;
    const row = Math.floor(index / 3);
    const x = 40 + col * 210;
    const y = 40 + row * 75;
    const g = svgEl("g", { class: `anim-item anim-delay-${index + 1}` });
    g.append(
      svgEl("rect", { x, y, width: 190, height: 56, rx: 12, fill: "#e0e7ff", stroke: "#6366f1" }),
      svgEl("text", { x: x + 95, y: y + 34, fill: "#6366f1", "font-size": 16, "font-weight": 700, "text-anchor": "middle", "font-family": "system-ui, sans-serif" }, term),
    );
    svg.append(g);
  });
  return svg;
}

/**
 * Trois situations métier et le type d'IA associé.
 *
 * @param {string} title - Titre accessible.
 * @returns {SVGElement}
 */
function animSituations(title) {
  const cards = [
    { t: "Trier des CV", d: "Classer / scorer", x: 30 },
    { t: "Prévoir un stock", d: "Prédire une valeur", x: 245 },
    { t: "Rédiger un e-mail", d: "Générer du texte", x: 460 },
  ];
  const svg = svgEl("svg", { viewBox: "0 0 680 200", role: "img", "aria-label": title });
  svg.append(svgEl("rect", { x: 0, y: 0, width: 680, height: 200, fill: "#f1f5f9" }));
  cards.forEach((card, index) => {
    const g = svgEl("g", { class: `anim-item anim-delay-${index + 1}` });
    g.append(
      svgEl("rect", { x: card.x, y: 36, width: 190, height: 128, rx: 16, fill: "#ffffff", stroke: "#cbd5e1" }),
      svgEl("text", { x: card.x + 95, y: 88, fill: "#0f172a", "font-size": 15, "font-weight": 700, "text-anchor": "middle", "font-family": "system-ui, sans-serif" }, card.t),
      svgEl("text", { x: card.x + 95, y: 120, fill: "#6366f1", "font-size": 13, "text-anchor": "middle", "font-family": "system-ui, sans-serif" }, card.d),
    );
    svg.append(g);
  });
  return svg;
}

/**
 * Construit une phrase mot après mot, pour illustrer la prédiction de tokens.
 *
 * @param {string} title - Titre accessible.
 * @returns {HTMLElement}
 */
function animSentence(title) {
  const words = ["Le", "modèle", "poursuit", "la", "phrase", "mot", "après", "mot."];
  const stage = el("div", {
    class: "figure-caption",
    role: "img",
    "aria-label": title,
    style: undefined,
  });
  const line = el("p", { "aria-hidden": "true" });
  words.forEach((word, index) => {
    const span = el("span", { class: `sentence-word anim-delay-${index + 1}` }, word);
    line.append(span);
  });
  stage.append(
    el("p", { class: "kicker" }, "Prédiction du prochain mot"),
    line,
  );
  return stage;
}

/**
 * Fixe une classe d'animation sans style inline (utilitaire interne non exporté ailleurs).
 * Conservé ici pour documenter que les délais passent uniquement par des classes CSS.
 *
 * @returns {void}
 */
function keepCssOnlyDelays() {
  /* Les délais d'animation sont des classes .anim-delay-n, jamais element.style. */
}

keepCssOnlyDelays();

/**
 * Une journée de bureau où l'IA intervient à plusieurs moments.
 *
 * @param {string} title - Titre accessible.
 * @returns {SVGElement}
 */
function animDay(title) {
  const moments = [
    { t: "8h30", d: "Brouillon d'e-mail", x: 40 },
    { t: "11h", d: "Compte-rendu", x: 200 },
    { t: "15h", d: "Synthèse tableur", x: 360 },
    { t: "17h30", d: "Relecture humaine", x: 520 },
  ];
  const svg = svgEl("svg", { viewBox: "0 0 680 200", role: "img", "aria-label": title });
  svg.append(
    svgEl("rect", { x: 0, y: 0, width: 680, height: 200, fill: "#f1f5f9" }),
    svgEl("line", { x1: 40, y1: 90, x2: 640, y2: 90, stroke: "#6366f1", "stroke-width": 3 }),
  );
  moments.forEach((item, index) => {
    const g = svgEl("g", { class: `anim-item anim-delay-${index + 1}` });
    g.append(
      svgEl("circle", { cx: item.x + 50, cy: 90, r: 8, fill: "#6366f1" }),
      svgEl("text", { x: item.x + 50, y: 58, fill: "#6366f1", "font-size": 14, "font-weight": 700, "text-anchor": "middle", "font-family": "system-ui, sans-serif" }, item.t),
      svgEl("text", { x: item.x + 50, y: 130, fill: "#0f172a", "font-size": 12, "text-anchor": "middle", "font-family": "system-ui, sans-serif" }, item.d),
    );
    svg.append(g);
  });
  return svg;
}

/**
 * Compare deux familles d'outils sur une même consigne.
 *
 * @param {string} title - Titre accessible.
 * @returns {SVGElement}
 */
function animTwoTools(title) {
  const svg = svgEl("svg", { viewBox: "0 0 680 210", role: "img", "aria-label": title });
  svg.append(svgEl("rect", { x: 0, y: 0, width: 680, height: 210, fill: "#f1f5f9" }));
  const cards = [
    { title: "Assistant généraliste", text: "Bonne reformulation, connaissances générales, actualité parfois lacunaire.", x: 30, delay: 1 },
    { title: "Outil spécialisé", text: "Plus étroit, plus cadré : image, code, ou un métier donné.", x: 360, delay: 2 },
  ];
  for (const card of cards) {
    const g = svgEl("g", { class: `anim-item anim-delay-${card.delay}` });
    g.append(
      svgEl("rect", { x: card.x, y: 28, width: 290, height: 150, rx: 16, fill: "#ffffff", stroke: "#cbd5e1" }),
      svgEl("text", { x: card.x + 145, y: 68, fill: "#6366f1", "font-size": 16, "font-weight": 700, "text-anchor": "middle", "font-family": "system-ui, sans-serif" }, card.title),
      wrapText(card.text, card.x + 20, 96, 250),
    );
    svg.append(g);
  }
  return svg;
}

/**
 * Découpe un texte en lignes SVG (sans innerHTML).
 *
 * @param {string} text - Texte à afficher.
 * @param {number} x - Abscisse.
 * @param {number} y - Ordonnée de la première ligne.
 * @param {number} width - Largeur approximative en pixels.
 * @returns {SVGGElement}
 */
function wrapText(text, x, y, width) {
  const group = svgEl("g");
  const words = text.split(" ");
  /** @type {string[]} */
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (trial.length * 7 > width && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  lines.forEach((item, index) => {
    group.append(
      svgEl("text", { x, y: y + index * 22, fill: "#0f172a", "font-size": 13, "font-family": "system-ui, sans-serif" }, item),
    );
  });
  return group;
}

/**
 * Une réponse confiante, puis la révélation d'une citation inventée.
 *
 * @param {string} title - Titre accessible.
 * @returns {SVGElement}
 */
function animFalseCitation(title) {
  const svg = svgEl("svg", { viewBox: "0 0 680 220", role: "img", "aria-label": title });
  svg.append(svgEl("rect", { x: 0, y: 0, width: 680, height: 220, fill: "#f1f5f9" }));
  const first = svgEl("g", { class: "anim-item anim-delay-1" });
  first.append(
    svgEl("rect", { x: 30, y: 28, width: 620, height: 80, rx: 12, fill: "#ffffff", stroke: "#cbd5e1" }),
    svgEl("text", { x: 50, y: 60, fill: "#0f172a", "font-size": 15, "font-family": "system-ui, sans-serif" }, "« Selon une étude de 2019 publiée dans… »"),
    svgEl("text", { x: 50, y: 86, fill: "#64748b", "font-size": 13, "font-family": "system-ui, sans-serif" }, "Ton assuré, formulation fluide."),
  );
  const second = svgEl("g", { class: "anim-item anim-delay-4" });
  second.append(
    svgEl("rect", { x: 30, y: 122, width: 620, height: 72, rx: 12, fill: "#fee2e2", stroke: "#dc2626" }),
    svgEl("text", { x: 50, y: 154, fill: "#dc2626", "font-size": 15, "font-weight": 700, "font-family": "system-ui, sans-serif" }, "Cette étude n'existe pas."),
    svgEl("text", { x: 50, y: 176, fill: "#0f172a", "font-size": 13, "font-family": "system-ui, sans-serif" }, "Vérifiez toujours les sources avant d'utiliser une réponse."),
  );
  svg.append(first, second);
  return svg;
}

/**
 * Animation de repli lorsque l'identifiant est inconnu.
 *
 * @param {string} title - Titre accessible.
 * @returns {SVGElement}
 */
function animFallback(title) {
  const svg = svgEl("svg", { viewBox: "0 0 680 140", role: "img", "aria-label": title });
  svg.append(
    svgEl("rect", { x: 0, y: 0, width: 680, height: 140, fill: "#f1f5f9" }),
    svgEl("text", { x: 340, y: 78, fill: "#6366f1", "font-size": 18, "text-anchor": "middle", "font-family": "system-ui, sans-serif" }, title),
  );
  return svg;
}

/**
 * Figure statique (image SVG locale) avec légende.
 *
 * @param {{src: string, alt: string, caption?: string}} figure - Descripteur de figure.
 * @returns {HTMLElement}
 */
export function renderFigure(figure) {
  const box = el("figure", { class: "figure" });
  box.append(
    el("img", {
      src: appUrl(figure.src),
      alt: figure.alt || "",
      class: "figure-svg",
    }),
  );
  if (figure.caption) {
    box.append(el("figcaption", { class: "figure-caption" }, figure.caption));
  }
  return box;
}
