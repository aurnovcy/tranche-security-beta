import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // The dashboard reads the risk engine's output from the sibling folder, so let the dev server serve it.
  server: { fs: { allow: [".."] } },
});
