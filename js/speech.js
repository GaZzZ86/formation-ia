import { appUrl } from "./base.js";

/**
 * Lecture vocale : fichier audio Aurora en priorité, fallback Web Speech.
 */

let currentUtterance = null;
let currentAudio = null;
let rate = 1;
let preferredVoiceURI = null;
let onState = () => {};

const VOICE_STORAGE_KEY = "formation-ia-voice-uri";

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

function loadPreferredVoice() {
  try {
    preferredVoiceURI = localStorage.getItem(VOICE_STORAGE_KEY);
  } catch {
    preferredVoiceURI = null;
  }
}

export function setPreferredVoice(uri) {
  preferredVoiceURI = uri || null;
  try {
    if (uri) localStorage.setItem(VOICE_STORAGE_KEY, uri);
    else localStorage.removeItem(VOICE_STORAGE_KEY);
  } catch { /* ignore */ }
}

function scoreVoice(voice) {
  const name = (voice.name || "").toLowerCase();
  const lang = (voice.lang || "").toLowerCase();
  let score = 0;
  if (lang.startsWith("fr")) score += 100;
  else if (/french|français/.test(name)) score += 80;
  if (/google/.test(name)) score += 50;
  if (/neural|premium|enhanced|natural|wavenet/.test(name)) score += 40;
  if (/microsoft|azure/.test(name)) score += 30;
  if (voice.localService === false) score += 10;
  if (/compact|espeak|festival/.test(name)) score -= 30;
  return score;
}

export function getFrenchVoices() {
  if (!window.speechSynthesis) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  return voices
    .filter((v) => /^fr/i.test(v.lang) || /french|français/i.test(v.name))
    .sort((a, b) => scoreVoice(b) - scoreVoice(a));
}

export function pickFrenchVoice() {
  if (!window.speechSynthesis) return null;
  const voices = getFrenchVoices();
  if (!voices.length) return null;
  if (preferredVoiceURI) {
    const preferred = voices.find((v) => v.voiceURI === preferredVoiceURI);
    if (preferred) return preferred;
  }
  return voices[0];
}

export function stopSpeech() {
  if (window.speechSynthesis) window.speechSynthesis.cancel();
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
  const voice = pickFrenchVoice();
  if (voice) utterance.voice = voice;
  utterance.onend = () => { currentUtterance = null; emit(null); };
  utterance.onerror = () => { currentUtterance = null; emit(null); };
  if (options.onBoundary) {
    utterance.onboundary = (event) => {
      if (typeof event.charIndex === "number") options.onBoundary(event.charIndex);
    };
  }
  currentUtterance = utterance;
  window.speechSynthesis.speak(utterance);
  emit("speech");
}

export function playAudioFile(src, fallbackText) {
  stopSpeech();
  if (!src) {
    if (fallbackText) speakText(fallbackText);
    return null;
  }
  const busted = src + (src.includes("?") ? "&" : "?") + "v=" + Date.now();
  const audio = new Audio(appUrl(busted));
  audio.playbackRate = rate;
  const fail = () => {
    console.warn("Audio failed, falling back to speech synthesis:", src);
    currentAudio = null;
    emit(null);
    if (fallbackText) speakText(fallbackText);
  };
  audio.addEventListener("ended", () => { currentAudio = null; emit(null); });
  audio.addEventListener("error", fail);
  currentAudio = audio;
  const playPromise = audio.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch((err) => {
      console.warn("Audio play rejected:", err);
      fail();
    });
  }
  emit("audio");
  return audio;
}

export function startNarration(payload) {
  if (payload.audioSrc) {
    playAudioFile(payload.audioSrc, payload.text);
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

  select.addEventListener("change", () => setPreferredVoice(select.value));
  populate();
  if (window.speechSynthesis) {
    window.speechSynthesis.addEventListener("voiceschanged", populate);
  }
  return select;
}
