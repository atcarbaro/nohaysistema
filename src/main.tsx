import { createRoot } from "react-dom/client";
import { App } from "./presentation/App";
import { hydrate } from "./application/store";
import { prepareLocale } from "./infrastructure/locale";
import { startClock } from "./infrastructure/clock";
import "./presentation/style.css";

const root = createRoot(document.getElementById("root")!);
void Promise.all([prepareLocale(), hydrate()]).then(() => {
  root.render(<App />);
  startClock();
});
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("./offline.js").catch(() => {});
}
