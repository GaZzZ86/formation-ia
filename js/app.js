/**
 * Point d'entrée de l'application : thème, routeur, enveloppe commune.
 */

import { el, clear, focusEl } from "./dom.js";
import { appUrl } from "./base.js";
import { onRouteChange, navigate } from "./router.js";
import { loadCatalog, loadModule, findModuleEntry } from "./catalog.js";
import { initTheme, toggleTheme, getTheme } from "./theme.js";
import { stopSpeech, warmVoices } from "./speech.js";
import { getCurrentUser, signOut, initGoogleAuth, getClientId, setAuthListener, renderGoogleButton } from "./auth.js";
import { renderHome, renderLevel } from "./views/home.js";
import { renderModulePage } from "./views/module.js";
import { renderProgressPage } from "./views/progress-view.js";

/**
 * Démarre l'application une fois le DOM prêt.
 *
 * @returns {Promise<void>}
 */
async function start() {
  initTheme();
  warmVoices();
  const clientId = getClientId();
  if (clientId) initGoogleAuth(clientId);
  setAuthListener(() => location.reload());
  const app = document.getElementById("app");
  if (!app) throw new Error("Conteneur #app introuvable");

  let catalog;
  try {
    catalog = await loadCatalog();
  } catch (error) {
    clear(app);
    app.append(
      el("main", { id: "contenu-principal", class: "page" },
        el("h1", {}, "Catalogue indisponible"),
        el("p", {}, "Impossible de charger le catalogue des modules. Vérifiez que le site est servi via HTTP (et non en fichier local)."),
        el("p", { class: "muted" }, String(error)),
      ),
    );
    return;
  }

  /**
   * Reconstruit l'interface selon la route courante.
   * @param {{name: string, params: Record<string, string>}} route - Route analysée.
   * @returns {Promise<void>}
   */
  async function render(route) {
    stopSpeech();
    clear(app);
    const shell = el("div", { class: "app-shell" });
    shell.append(renderHeader(route), renderMainPlaceholder());
    const footer = el("footer", { class: "site-footer" },
      "Formation IA — application statique, sans compte et sans suivi externe. Progression enregistrée uniquement dans votre navigateur.",
    );
    shell.append(footer);
    app.append(shell);
    const main = shell.querySelector("#contenu-principal");
    try {
      const view = await renderRoute(route, catalog, () => render(route));
      if (main) {
        clear(main);
        main.append(view);
      }
    } catch (error) {
      if (main) {
        clear(main);
        main.append(
          el("h1", {}, "Chargement interrompu"),
          el("p", {}, "Ce module n'a pas pu être chargé."),
          el("p", { class: "muted" }, String(error)),
        );
      }
    }
    if (main) {
      window.scrollTo(0, 0);
      focusEl(/** @type {HTMLElement} */ (main));
    }
  }

  onRouteChange((route) => {
    render(route);
  });
}

/**
 * En-tête commun : marque, navigation, bascule de thème.
 *
 * @param {{name: string}} route - Route courante, pour l'état actif.
 * @returns {HTMLElement}
 */
function renderHeader(route) {
  const header = el("header", { class: "site-header" });
  const brand = el(
    "a",
    {
      class: "brand",
      href: "#/",
      onClick: (event) => {
        event.preventDefault();
        navigate("/");
      },
    },
    el("img", { class: "brand-mark", src: appUrl("assets/favicon.svg"), alt: "" }),
    "Formation IA",
  );
  const nav = el("nav", { class: "site-nav", "aria-label": "Navigation principale" });
  nav.append(
    navLink("Parcours", "/", route.name === "home" || route.name === "level" || route.name === "module"),
    navLink("Progression", "/progression", route.name === "progress"),
  );
  const themeBtn = el(
    "button",
    {
      type: "button",
      class: "icon-btn",
      "data-testid": "theme-toggle",
      "aria-label": getTheme() === "dark" ? "Passer en thème clair" : "Passer en thème sombre",
      onClick: () => {
        const next = toggleTheme();
        themeBtn.setAttribute("aria-label", next === "dark" ? "Passer en thème clair" : "Passer en thème sombre");
        themeBtn.textContent = next === "dark" ? "Clair" : "Sombre";
      },
    },
    getTheme() === "dark" ? "Clair" : "Sombre",
  );
  const authArea = el("div", { class: "auth-area" });
  const user = getCurrentUser();
  if (user) {
    const avatar = user.picture
      ? el("img", { class: "avatar", src: user.picture, alt: "" })
      : el("span", { class: "avatar-fallback" }, (user.name || "?")[0]);
    const name = el("span", { class: "user-name" }, user.name || user.email || "Compte");
    const out = el("button", { type: "button", class: "btn btn-sm", onClick: () => { signOut(); location.reload(); } }, "Déconnexion");
    authArea.append(avatar, name, out);
  } else {
    const btnWrap = el("div", { id: "google-btn" });
    authArea.append(btnWrap);
    // Render after a tick so GIS is ready
    setTimeout(() => renderGoogleButton(btnWrap), 300);
  }
  header.append(brand, nav, el("div", { class: "header-actions" }, authArea, themeBtn));
  return header;
}

/**
 * Lien de navigation interne.
 *
 * @param {string} label - Texte du lien.
 * @param {string} path - Chemin hash.
 * @param {boolean} current - État actif.
 * @returns {HTMLElement}
 */
function navLink(label, path, current) {
  return el(
    "a",
    {
      class: "nav-link",
      href: `#${path}`,
      "aria-current": current ? "page" : undefined,
      onClick: (event) => {
        event.preventDefault();
        navigate(path);
      },
    },
    label,
  );
}

/**
 * Crée le point d'ancrage du contenu principal (rempli ensuite).
 *
 * @returns {HTMLElement}
 */
function renderMainPlaceholder() {
  return el("main", { id: "contenu-principal", tabindex: "-1" }, el("p", { class: "muted" }, "Chargement…"));
}

/**
 * Choisit la vue à afficher selon la route.
 *
 * @param {{name: string, params: Record<string, string>}} route - Route.
 * @param {object} catalog - Catalogue.
 * @param {() => void} rerender - Fonction de rafraîchissement de la page courante.
 * @returns {Promise<HTMLElement>}
 */
async function renderRoute(route, catalog, rerender) {
  if (route.name === "progress") {
    return renderProgressPage(catalog, rerender);
  }
  if (route.name === "level") {
    return renderLevel(catalog, route.params.id);
  }
  if (route.name === "module") {
    const found = findModuleEntry(catalog, route.params.id);
    if (!found) {
      return el("div", { class: "page" }, el("h1", {}, "Module introuvable"), el("p", {}, "Cet identifiant n'existe pas dans le catalogue."));
    }
    const data = await loadModule(found.module);
    return renderModulePage(catalog, found.module, data, found.level);
  }
  return renderHome(catalog);
}

start();
