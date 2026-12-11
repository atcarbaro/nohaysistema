/* global document, localStorage, setTimeout, clearTimeout */

const intro = document.getElementById("intro-screen");
const root = document.getElementById("root");
const poster = document.getElementById("intro-poster");
const video = document.getElementById("intro-video");
const play = document.getElementById("intro-play");
const exit = document.getElementById("intro-exit");
const status = document.getElementById("intro-status");
let attempt = 0;
let startupTimeout;
let returnFocus;

function resetPlayer() {
  ++attempt;
  clearTimeout(startupTimeout);
  video.pause();
  if (video.hasAttribute("src")) {
    video.removeAttribute("src");
    video.load();
  }
  video.hidden = true;
  play.hidden = false;
  status.textContent = "";
}

function showError(currentAttempt) {
  if (intro.hidden || currentAttempt !== attempt) return;
  resetPlayer();
  exit.textContent = "Ir al juego";
  status.textContent = "La introducción no pudo cargar. Puedes reintentar o ir al juego.";
  play.textContent = "Reintentar";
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

play.addEventListener("click", () => {
  const currentAttempt = ++attempt;
  status.textContent = "Cargando introducción…";
  play.hidden = true;
  exit.textContent = "Saltar intro";
  exit.focus();
  video.poster = poster.src;
  video.src = video.dataset.src;
  video.hidden = false;
  startupTimeout = setTimeout(() => showError(currentAttempt), 8000);
  void video.play().catch(() => showError(currentAttempt));
});

video.addEventListener("playing", () => {
  clearTimeout(startupTimeout);
  status.textContent = "";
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
  play.textContent = "Ver introducción";
  exit.textContent = "Ir al juego";
  intro.hidden = false;
  root.hidden = true;
  play.focus();
});
