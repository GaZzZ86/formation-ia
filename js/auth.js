/**
 * Connexion Google Identity Services (client-side).
 * La progression est stockée par utilisateur dans localStorage.
 * Un Client ID Google est requis (voir README).
 */

const CLIENT_ID_KEY = "formation-ia-google-client-id";
const USER_KEY = "formation-ia-google-user";

let currentUser = null;
let onAuthChange = () => {};

export function setAuthListener(cb) {
  onAuthChange = typeof cb === "function" ? cb : () => {};
}

export function getCurrentUser() {
  if (currentUser) return currentUser;
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (raw) currentUser = JSON.parse(raw);
  } catch { /* ignore */ }
  return currentUser;
}

export function getClientId() {
  try {
    return localStorage.getItem(CLIENT_ID_KEY) || "";
  } catch {
    return "";
  }
}

export function setClientId(id) {
  try {
    if (id) localStorage.setItem(CLIENT_ID_KEY, id);
    else localStorage.removeItem(CLIENT_ID_KEY);
  } catch { /* ignore */ }
}

export function signOut() {
  currentUser = null;
  try { localStorage.removeItem(USER_KEY); } catch { /* ignore */ }
  onAuthChange(null);
}

/**
 * Initialise Google Identity Services si un Client ID est configuré.
 * @param {string} clientId
 */
export function initGoogleAuth(clientId) {
  if (!clientId || !window.google?.accounts?.id) return;
  window.google.accounts.id.initialize({
    client_id: clientId,
    callback: handleCredentialResponse,
    auto_select: false,
    cancel_on_tap_outside: true,
  });
}

function handleCredentialResponse(response) {
  try {
    const payload = JSON.parse(atob(response.credential.split(".")[1]));
    currentUser = {
      sub: payload.sub,
      name: payload.name,
      email: payload.email,
      picture: payload.picture,
    };
    localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
    onAuthChange(currentUser);
  } catch (err) {
    console.warn("Auth parse error", err);
  }
}

/**
 * Affiche le bouton Google One Tap / Sign-In.
 * @param {HTMLElement} container
 */
export function renderGoogleButton(container) {
  const clientId = getClientId();
  if (!clientId) {
    const btn = document.createElement("button");
    btn.className = "btn";
    btn.textContent = "Configurer Google";
    btn.addEventListener("click", () => {
      const id = prompt("Collez votre Client ID Google (OAuth 2.0) :");
      if (id) {
        setClientId(id.trim());
        location.reload();
      }
    });
    container.appendChild(btn);
    return;
  }
  if (window.google?.accounts?.id) {
    window.google.accounts.id.renderButton(container, {
      theme: "outline",
      size: "medium",
      text: "signin_with",
      shape: "pill",
    });
  }
}
