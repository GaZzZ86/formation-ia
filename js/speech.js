import { appUrl } from "./base.js";

/**
 * Lecture vocale : API Web Speech, ou fichier audio optionnel.
 * Sélection améliorée des voix françaises + sélecteur utilisateur.
 */

/** @type {SpeechSynthesisUtterance | null} */
let currentUtterance = null;
/** @type {HTMLAudioElement | null} */
let currentAudio = null;
/** @type {number} */
let rate = 1;
/** @type {string|null} */
let preferredVoiceURI = null;
/** @type {(state: {playing: boolean, paused: boolean, source: string|null}) => void} */
let onState = () => {};

const VOICE_STORAGE_KEY = "formation-ia-voice-uri";

/**
 * Enregistre un callback d'état (lecture, pause).
 */
export function setSpeechListener(callback) {
  onState = typeof callback === "function" ? callback : () => {};
}

function emit(source) {
  const synth = window.speechSynthesis;
  const audioPlaying = Boolean(currentAudio && !currentAudio.paused && !currentAudio.ended);
  const speaking = Boolean(synth && synth.speaking);
  const paused = Boolean((synth && synth.paused) || (currentAudio && currentAudio.paused && currentAudio.currentTime > 0 && !currentAudio.ended));
  onState({
    playing: audioPlaying || (speaking && !synth.paused),
    paused,
    source,
  });
}

/**
 * Charge la préférence de voix sauvegardée.
 */
function loadPreferredVoice() {
  try {
    preferredVoiceURI = localStorage.getItem(VOICE_STORAGE_KEY);
  } catch {
    preferredVoiceURI = null;
  }
}

/**
 * Sauvegarde la préférence de voix.
 */
export function setPreferredVoice(uri) {
  preferredVoiceURI = uri || null;
  try {
    if (uri) localStorage.setItem(VOICE_STORAGE_KEY, uri);
    else localStorage.removeItem(VOICE_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Score une voix pour préférer les meilleures (Google, neural, premium, etc.).
 */
function scoreVoice(voice) {
  const name = (voice.name || "").toLowerCase();
  const lang = (voice.lang || "").toLowerCase();
  let score = 0;

  // Priorité aux voix françaises
  if (lang.startsWith("fr")) score += 100;
  else if (/french|français/.test(name)) score += 80;

  // Qualité perçue
  if (/google/.test(name)) score += 50;
  if (/neural|premium|enhanced|natural|wavenet/.test(name)) score += 40;
  if (/microsoft|azure/.test(name)) score += 30;
  if (voice.localService === false) score += 10; // voix distantes souvent meilleures

  // Pénaliser les voix très basiques
  if (/compact|espeak|festival/.test(name)) score -= 30;

  return score;
}

/**
 * Retourne les voix françaises triées par qualité décroissante.
 */
export function getFrenchVoices() {
  if (!window.speechSynthesis) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  return voices
    .filter((v) => /^fr/i.test(v.lang) || /french|français/i.test(v.name))
    .sort((a, b) => scoreVoice(b) - scoreVoice(a));
}

/**
 * Choisit la meilleure voix française disponible, ou la préférence utilisateur.
 */
export function pickFrenchVoice() {
  if (!window.speechSynthesis) return null;
  const voices = getFrenchVoices();
  if (!voices.length) return null;

  if (preferredVoiceURI) {
    const preferred = voices.find((v) => v.voiceURI === preferredVoiceURI);
    if (preferred) return preferred;
  }

  return voices[0]; // la mieux scorée
}

export function stopSpeech() {
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  currentUtterance = null;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  emit(null);
}

export function pauseSpeech() {
  if (currentAudio && !currentAudio.paused) {
    currentAudio.pause();
    emit("audio");
    return;
  }
  if (window.speechSynthesis && window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
    window.speechSynthesis.pause();
  }
  emit("speech");
}

export function resumeSpeech() {
  if (currentAudio && currentAudio.paused && currentAudio.currentTime > 0) {
    currentAudio.play();
    emit("audio");
    return;
  }
  if (window.speechSynthesis && window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
  }
  emit("speech");
}

export function setRate(value) {
  const next = Number(value);
  rate = Number.isFinite(next) ? Math.min(1.75, Math.max(0.7, next)) : 1;
  if (currentUtterance) currentUtterance.rate = rate;
  if (currentAudio) currentAudio.playbackRate = rate;
}

export function getRate() {
  return rate;
}

export function speakText(text, options = {}) {
  stopSpeech();
  const clean = String(text || "").trim();
  if (!clean || !window.speechSynthesis) return;

  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = "fr-FR";
  utterance.rate = rate;
  utterance.pitch = 1.0;
  utterance.volume = 1;

  const voice = pickFrenchVoice();
  if (voice) utterance.voice = voice;

  utterance.onend = () => {
    currentUtterance = null;
    emit(null);
  };
  utterance.onerror = () => {
    currentUtterance = null;
    emit(null);
  };
  if (options.onBoundary) {
    utterance.onboundary = (event) => {
      if (typeof event.charIndex === "number") options.onBoundary(event.charIndex);
    };
  }
  currentUtterance = utterance;
  window.speechSynthesis.speak(utterance);
  emit("speech");
}

export function playAudioFile(src) {
  stopSpeech();
  if (!src) return null;
  const audio = new Audio(appUrl(src));
  audio.playbackRate = rate;
  audio.addEventListener("ended", () => {
    currentAudio = null;
    emit(null);
  });
  audio.addEventListener("error", () => {
    currentAudio = null;
    emit(null);
  });
  currentAudio = audio;
  const playPromise = audio.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch(() => {
      currentAudio = null;
      emit(null);
    });
  }
  emit("audio");
  return audio;
}

export function startNarration(payload) {
  if (payload.audioSrc) {
    playAudioFile(payload.audioSrc);
    return;
  }
  speakText(payload.text);
}

export function warmVoices() {
  if (!window.speechSynthesis) return;
  loadPreferredVoice();
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener("voiceschanged", () => {
    window.speechSynthesis.getVoices();
  });
}

/**
 * Crée un sélecteur de voix française (à insérer dans la barre de lecture).
 * @returns {HTMLElement}
 */
export function createVoiceSelector() {
  const select = document.createElement("select");
  select.className = "btn";
  select.setAttribute("aria-label", "Choisir la voix");
  select.style.marginLeft = "0.5rem";
  select.style.maxWidth = "180px";

  function populate() {
    const voices = getFrenchVoices();
    select.innerHTML = "";
    if (!voices.length) {
      const opt = document.createElement("option");
      opt.textContent = "Voix par défaut";
      select.appendChild(opt);
      select.disabled = true;
      return;
    }
    voices.forEach((voice) => {
      const opt = document.createElement("option");
      opt.value = voice.voiceURI;
      opt.textContent = voice.name.replace(/\(.*?\)/g, "").trim() || voice.name;
      if (voice.voiceURI === preferredVoiceURI || (!preferredVoiceURI && voice === voices[0])) {
        opt.selected = true;
      }
      select.appendChild(opt);
    });
    select.disabled = false;
  }

  select.addEventListener("change", () => {
    setPreferredVoice(select.value);
    // Relancer la lecture en cours si besoin n'est pas trivial ici ; l'utilisateur relancera.
  });

  // Peupler maintenant et à chaque changement de voix
  populate();
  if (window.speechSynthesis) {
    window.speechSynthesis.addEventListener("voiceschanged", populate);
  }

  return select;
}
