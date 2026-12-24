import "./styles/main.css";
import { App } from "./ui/app";

const root = document.getElementById("ui");
const canvas = document.getElementById("stage");
if (!(root instanceof HTMLElement) || !(canvas instanceof HTMLCanvasElement)) {
  throw new Error("Missing app roots");
}

const app = new App(root, canvas);
void app.boot();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("./sw.js").catch(() => undefined);
  });
}
