/* global document, localStorage, setTimeout, clearTimeout, requestAnimationFrame */

const intro = document.getElementById("intro-screen");
const root = document.getElementById("root");
const poster = document.getElementById("intro-poster");
const video = document.getElementById("intro-video");
const play = document.getElementById("intro-play");
const sound = document.getElementById("intro-sound");
const exit = document.getElementById("intro-exit");
const status = document.getElementById("intro-status");
let attempt = 0;
let startupTimeout;
let returnFocus;

function clearLoading() {
  clearTimeout(startupTimeout);
  status.removeAttribute("data-loading");
  status.textContent = "";
}

function showLoading() {
  if (status.hasAttribute("data-loading")) return;
  status.setAttribute("data-loading", "");
  status.textContent = "Cargando introducción…";
  const currentAttempt = attempt;
  startupTimeout = setTimeout(() => showError(currentAttempt), 8000);
}

function resetPlayer() {
  ++attempt;
  clearLoading();
  video.pause();
  if (video.hasAttribute("src")) {
    video.removeAttribute("src");
    video.load();
  }
  video.hidden = true;
  play.hidden = true;
  sound.hidden = true;
}

function showError(currentAttempt) {
  if (intro.hidden || currentAttempt !== attempt) return;
  resetPlayer();
  exit.textContent = "Ir al juego";
  status.textContent = "La introducción no pudo cargar. Puedes reintentar o ir al juego.";
  play.textContent = "Reintentar";
  play.hidden = false;
  play.focus();
}

function closeIntro() {
  try {
    localStorage.setItem("vm.introSeen", "1");
  } catch {
    // Storage availability never prevents entering the game.
  }
  intro.hidden = true;
  resetPlayer();
  root.hidden = false;
  (returnFocus?.isConnected ? returnFocus : root).focus();
  returnFocus = undefined;
}

function updateSoundButton() {
  sound.toggleAttribute("data-muted", video.muted);
  sound.textContent = video.muted ? "Activar sonido" : "Silenciar";
}

function startIntro() {
  const currentAttempt = ++attempt;
  clearLoading();
  showLoading();
  play.hidden = true;
  sound.hidden = false;
  exit.textContent = "Saltar intro";
  video.muted = false;
  updateSoundButton();
  video.poster = poster.src;
  if (!video.hasAttribute("src")) video.src = video.dataset.src;
  video.hidden = false;
  void video.play().catch((error) => {
    if (intro.hidden || currentAttempt !== attempt) return;
    if (error.name !== "NotAllowedError") {
      showError(currentAttempt);
      return;
    }
    if (video.readyState >= 2) clearLoading();
    play.textContent = "Reproducir con sonido";
    play.hidden = false;
    sound.hidden = true;
  });
}

play.addEventListener("click", () => {
  startIntro();
  exit.focus();
});

sound.addEventListener("click", () => {
  video.muted = !video.muted;
  updateSoundButton();
});

video.addEventListener("loadeddata", () => {
  if (!play.hidden) clearLoading();
});
video.addEventListener("playing", clearLoading);
video.addEventListener("waiting", () => {
  if (!video.hidden && play.hidden && video.hasAttribute("src")) showLoading();
});
video.addEventListener("error", () => {
  if (video.hasAttribute("src")) showError(attempt);
});
video.addEventListener("ended", closeIntro);
exit.addEventListener("click", closeIntro);

document.addEventListener("vm:show-intro", (event) => {
  returnFocus = event.detail;
  resetPlayer();
  if (!poster.hasAttribute("src")) poster.src = poster.dataset.src;
  intro.hidden = false;
  root.hidden = true;
  startIntro();
  requestAnimationFrame(() => {
    if (!intro.hidden && play.hidden) exit.focus();
  });
});

if (!intro.hidden) startIntro();
