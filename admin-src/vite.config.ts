import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

/*
 * Bundle admin : coquille Sveltia CMS + composants DSFR natifs
 * (editor-components.ts, enregistrés via CMS.registerEditorComponent).
 * Plus d'éditeur React embarqué : le widget `markdown` de Sveltia (Lexical)
 * fait l'édition WYSIWYG, le stockage reste du markdown (conteneurs `:::`).
 *
 * `npm run admin:dev`   -> serveur Vite sur http://localhost:5173/
 * `npm run admin:build` -> public/admin/ (branché en prebuild / prebuild-ghpages)
 *
 * cf. docs/cms-architecture.md et docs/adr/0004-richtext-natif-composants-md.md
 */
const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: r("."),
  base: "./",
  build: {
    // -> public/admin/ ; le passthrough Eleventy (`./public/` -> `/`) le copie
    // dans _site/admin/. `index.html` + `assets/` sont gitignorés (générés).
    outDir: r("../public/admin"),
    emptyOutDir: false,
  },
  server: { port: 5173 },
});
