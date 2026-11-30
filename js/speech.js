import { appUrl } from "./base.js";

/**
 * Lecture vocale : API Web Speech, ou fichier audio optionnel.
 * Voix française lorsque disponible, commandes lecture / pause / arrêt / vitesse.
 */

/** @type {SpeechSynthesisUtterance | null} */
let currentUtterance = null;
/** @type {HTMLAudioElement | null} */
let currentAudio = null;
/** @type {number} */
let rate = 1;
/** @type {(state: {playing: boolean, paused: boolean, source: string|null}) => void} */
let onState = () => {};

/**
 * Enregistre un callback d'état (lecture, pause).
 *
 * @param {(state: {playing: boolean, paused: boolean, source: string|null}) => void} callback - Observateur.
 * @returns {void}
 */
export function setSpeechListener(callback) {
  onState = typeof callback === "function" ? callback : () => {};
}

/**
 * Notifie l'observateur de l'état courant.
 *
 * @param {string|null} source - Identifiant de la source lue.
 * @returns {void}
 */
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
 * Choisit une voix française si le navigateur en propose une.
 *
 * @returns {SpeechSynthesisVoice | null}
 */
export function pickFrenchVoice() {
  if (!window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const exact = voices.find((voice) => /^fr(-|_)FR/i.test(voice.lang));
  if (exact) return exact;
  const anyFr = voices.find((voice) => /^fr/i.test(voice.lang) || /french|français/i.test(voice.name));
  return anyFr || null;
}

/**
 * Arrête toute lecture en cours (synthèse ou fichier).
 *
 * @returns {void}
 */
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

/**
 * Met en pause la lecture en cours, si elle le permet.
 *
 * @returns {void}
 */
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

/**
 * Reprend une lecture mise en pause.
 *
 * @returns {void}
 */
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

/**
 * Fixe la vitesse de lecture (0.75 à 1.5 typiquement).
 *
 * @param {number} value - Nouvelle vitesse.
 * @returns {void}
 */
export function setRate(value) {
  const next = Number(value);
  rate = Number.isFinite(next) ? Math.min(1.75, Math.max(0.7, next)) : 1;
  if (currentUtterance) currentUtterance.rate = rate;
  if (currentAudio) currentAudio.playbackRate = rate;
}

/**
 * Renvoie la vitesse courante.
 *
 * @returns {number}
 */
export function getRate() {
  return rate;
}

/**
 * Lit un texte avec la synthèse vocale du navigateur.
 *
 * @param {string} text - Texte à lire.
 * @param {{onBoundary?: (index: number) => void}} [options] - Options de suivi.
 * @returns {void}
 */
export function speakText(text, options = {}) {
  stopSpeech();
  const clean = String(text || "").trim();
  if (!clean || !window.speechSynthesis) return;
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = "fr-FR";
  utterance.rate = rate;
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

/**
 * Lit un fichier audio local optionnel, à la place de la synthèse.
 *
 * @param {string} src - Chemin du fichier (mp3, ogg, wav).
 * @returns {HTMLAudioElement | null}
 */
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

/**
 * Démarre la lecture la plus appropriée : fichier audio s'il est fourni, sinon synthèse.
 *
 * @param {{text: string, audioSrc?: string|null}} payload - Texte et source optionnelle.
 * @returns {void}
 */
export function startNarration(payload) {
  if (payload.audioSrc) {
    playAudioFile(payload.audioSrc);
    return;
  }
  speakText(payload.text);
}

/**
 * Précharge les voix du navigateur (certaines n'arrivent qu'après un événement voiceschanged).
 *
 * @returns {void}
 */
export function warmVoices() {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener("voiceschanged", () => {
    window.speechSynthesis.getVoices();
  });
}
