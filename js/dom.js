/**
 * Utilitaires DOM sûrs : aucun innerHTML, aucun gestionnaire inline.
 */

/**
 * Crée un élément du DOM avec des propriétés et des enfants typés.
 * Les écouteurs s'enregistrent via addEventListener (clés onClick, onChange, etc.).
 *
 * @param {string} tag - Nom de la balise HTML.
 * @param {Record<string, any>} [props] - Attributs, classes, jeu de données, écouteurs.
 * @param {...(Node|string|number|null|undefined|false)} children - Enfants ou nœuds texte.
 * @returns {HTMLElement}
 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  applyProps(node, props);
  appendChildren(node, children);
  return node;
}

/**
 * Applique des propriétés sûres à un élément déjà créé.
 *
 * @param {HTMLElement} node - Élément cible.
 * @param {Record<string, any>} props - Propriétés à appliquer.
 * @returns {void}
 */
export function applyProps(node, props) {
  if (!props) return;
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class" || key === "className") {
      node.className = String(value);
    } else if (key === "dataset" && typeof value === "object") {
      for (const [dataKey, dataValue] of Object.entries(value)) {
        if (dataValue != null) node.dataset[dataKey] = String(dataValue);
      }
    } else if (key.startsWith("on") && typeof value === "function") {
      const eventName = key.slice(2).toLowerCase();
      node.addEventListener(eventName, value);
    } else if (key === "hidden" || key === "disabled" || key === "checked" || key === "open") {
      node[key] = Boolean(value);
    } else if (key === "text") {
      node.textContent = String(value);
    } else if (key === "htmlFor") {
      node.htmlFor = String(value);
    } else {
      node.setAttribute(key, value === true ? "" : String(value));
    }
  }
}

/**
 * Ajoute des enfants (texte ou nœuds) à un parent, en aplatissant les tableaux.
 *
 * @param {ParentNode} node - Parent.
 * @param {unknown[]} children - Enfants éventuels.
 * @returns {void}
 */
export function appendChildren(node, children) {
  for (const child of children.flat(2)) {
    if (child === undefined || child === null || child === false) continue;
    if (typeof child === "string" || typeof child === "number") {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(/** @type {Node} */ (child));
    }
  }
}

/**
 * Retire tous les enfants d'un nœud.
 *
 * @param {ParentNode | null} node - Nœud à vider.
 * @returns {void}
 */
export function clear(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

/**
 * Crée un nœud SVG dans l'espace de noms approprié.
 *
 * @param {string} tag - Nom de l'élément SVG (svg, g, path, text, etc.).
 * @param {Record<string, string|number|boolean>} [attrs] - Attributs SVG.
 * @param {...(Node|string|number|null|undefined)} children - Enfants.
 * @returns {SVGElement}
 */
export function svgEl(tag, attrs = {}, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else {
      node.setAttribute(key, String(value));
    }
  }
  appendChildren(node, children);
  return node;
}

/**
 * Remplace le contenu d'un nœud par de nouveaux enfants.
 *
 * @param {ParentNode | null} node - Conteneur.
 * @param {...(Node|string|null|undefined)} children - Nouveau contenu.
 * @returns {void}
 */
export function replaceChildrenSafe(node, ...children) {
  if (!node) return;
  clear(node);
  appendChildren(node, children);
}

/**
 * Déplace le focus vers un élément, sans faire défiler de façon brutale si possible.
 *
 * @param {HTMLElement | null} node - Cible du focus.
 * @returns {void}
 */
export function focusEl(node) {
  if (!node) return;
  if (!node.hasAttribute("tabindex") && !isNaturallyFocusable(node)) {
    node.setAttribute("tabindex", "-1");
  }
  node.focus({ preventScroll: true });
}

/**
 * Indique si un élément reçoit naturellement le focus au clavier.
 *
 * @param {HTMLElement} node - Élément testé.
 * @returns {boolean}
 */
export function isNaturallyFocusable(node) {
  const tag = node.tagName;
  return (
    tag === "A" ||
    tag === "BUTTON" ||
    tag === "INPUT" ||
    tag === "SELECT" ||
    tag === "TEXTAREA" ||
    node.hasAttribute("tabindex")
  );
}
