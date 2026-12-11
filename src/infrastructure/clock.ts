import { useGame } from "../application/store";

export function startClock() {
  const intro = document.getElementById("intro-screen");
  let last = performance.now();
  document.addEventListener("visibilitychange", () => {
    last = performance.now();
  });
  window.setInterval(() => {
    const now = performance.now();
    const seconds = (now - last) / 1000;
    last = now;
    const { game, dispatch } = useGame.getState();
    if (!document.hidden && intro?.hidden !== false && game?.phase === "counter")
      dispatch({ type: "Tick", seconds, day: game.day });
  }, 1000);
}
