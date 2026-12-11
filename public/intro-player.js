/* global document, localStorage, setTimeout, clearTimeout */

const intro = document.getElementById("intro-screen");
const root = document.getElementById("root");
const poster = document.getElementById("intro-poster");
const video = document.getElementById("intro-video");
const play = document.getElementById("intro-play");
const sound = document.getElementById("intro-sound");
const exit = document.getElementById("intro-exit");
const status = document.getElementById("intro-status");
const statusText = document.getElementById("intro-status-text");
const bar = intro.querySelector(".intro-bar");
const fallback = document.getElementById("intro-fallback");
const firstVisitDelay = 3500;
let attempt = 0;
let startupTimeout;
let playbackTimeout;
let returnFocus;

function clearLoading() {
  clearTimeout(startupTimeout);
  status.removeAttribute("data-loading");
  status.hidden = true;
  statusText.textContent = "";
}

function showLoading(minimumDelay = 0) {
  if (status.hasAttribute("data-loading")) return;
  status.style.setProperty("--intro-paint-duration", `${minimumDelay || firstVisitDelay}ms`);
  status.setAttribute("data-loading", "");
  status.hidden = false;
  bar.hidden = true;
  statusText.textContent = "Cargando introducción…";
  const currentAttempt = attempt;
  startupTimeout = setTimeout(
    () => showError(currentAttempt),
    8000 + minimumDelay,
  );
}

function resetPlayer() {
  ++attempt;
  clearLoading();
  clearTimeout(playbackTimeout);
  video.pause();
  if (video.hasAttribute("src")) {
    video.removeAttribute("src");
    video.load();
  }
  video.hidden = true;
  fallback.hidden = true;
  bar.hidden = true;
}

function showError(currentAttempt) {
  if (intro.hidden || currentAttempt !== attempt) return;
  resetPlayer();
  status.hidden = false;
  statusText.textContent = "La introducción no pudo cargar. Puedes reintentar o ir al juego.";
  fallback.hidden = false;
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

function startIntro(minimumDelay = 0) {
  const currentAttempt = ++attempt;
  clearLoading();
  showLoading(minimumDelay);
  fallback.hidden = true;
  video.muted = false;
  updateSoundButton();
  video.poster = poster.src;
  if (!video.hasAttribute("src")) video.src = video.dataset.src;
  video.hidden = false;
  const playVideo = () => {
    void video
      .play()
      .catch((error) => {
        if (intro.hidden || currentAttempt !== attempt) return;
        if (error.name !== "NotAllowedError" || video.muted) throw error;
        video.muted = true;
        updateSoundButton();
        return video.play();
      })
      .catch(() => showError(currentAttempt));
  };
  if (minimumDelay > 0) {
    playbackTimeout = setTimeout(playVideo, minimumDelay);
  } else {
    playVideo();
  }
}

play.addEventListener("click", () => startIntro());

sound.addEventListener("click", () => {
  video.muted = !video.muted;
  updateSoundButton();
});

video.addEventListener("playing", () => {
  clearLoading();
  bar.hidden = false;
  if (returnFocus) exit.focus();
});
video.addEventListener("waiting", () => {
  if (!video.hidden && fallback.hidden && video.hasAttribute("src")) showLoading();
});
video.addEventListener("error", () => {
  if (video.hasAttribute("src")) showError(attempt);
});
video.addEventListener("ended", closeIntro);
exit.addEventListener("click", closeIntro);
document.getElementById("intro-go").addEventListener("click", closeIntro);

document.addEventListener("vm:show-intro", (event) => {
  returnFocus = event.detail;
  resetPlayer();
  if (!poster.hasAttribute("src")) poster.src = poster.dataset.src;
  intro.hidden = false;
  root.hidden = true;
  startIntro();
});

if (!intro.hidden) startIntro(firstVisitDelay);
