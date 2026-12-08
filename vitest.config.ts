import { defineConfig } from "vitest/config";

// Tests TS de admin-src (composants DSFR de l'éditeur richtext : aller-retour
// markdown et rendu markdown-it-dsfr) et de packages/dsfr-editor (rendu publié).
// Les tests `node:test` de `packages/*/test/` restent lancés par `node --test`.
export default defineConfig({
  test: {
    environment: "happy-dom",
    include: ["packages/dsfr-editor/**/*.test.ts", "admin-src/**/*.test.{ts,tsx}"],
  },
});
