import { defineConfig } from "vite";

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/human-tetris/' : '/',
  server: {
    host: "127.0.0.1",
  },
});
