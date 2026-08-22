import "./styles.css";
import { HumanTetrisApp } from "./app/App";

const root = document.querySelector<HTMLElement>("#app");

if (!root) {
  throw new Error("No se encontró el contenedor principal de Human Tetris.");
}

new HumanTetrisApp(root).start();
