/*
 * Filet de sécurité autour du format de stockage markdown des pages.
 *
 *   1. Lint des sources — aucun fichier `content/**` ne doit plus contenir
 *      l'ancien marqueur `<!--dsfr-editor:source` (format JSON BlockNote + HTML
 *      pré-compilé, abandonné dans l'ADR 0004) : si c'est le cas, lancer
 *      `node scripts/migrate-dsfr-editor-source-to-markdown.mjs`.
 *   2. Scan de la sortie — aucun fichier HTML de `_site/` ne doit contenir le
 *      marqueur non plus (Eleventy rend le markdown, il n'y a plus rien à
 *      retirer au build).
 *
 * Lancé en CI après le build (`.github/workflows/{test,deploy}.yml`).
 * Utilisable sans `_site/` : l'étape 2 est simplement ignorée.
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const MARKER = "<!--dsfr-editor:source";

/** Liste récursive des fichiers d'extension donnée sous `dir`. */
function walk(dir, ext) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(ext))
    .map((d) => join(d.parentPath ?? d.path, d.name));
}

const errors = [];

// 1. Lint des sources
for (const file of walk("content", ".md")) {
  if (readFileSync(file, "utf8").includes(MARKER)) {
    errors.push(
      `${file} — ancien format dsfr-editor:source détecté, lancer ` +
        "`node scripts/migrate-dsfr-editor-source-to-markdown.mjs`",
    );
  }
}

// 2. Scan de la sortie
for (const file of walk("_site", ".html")) {
  if (readFileSync(file, "utf8").includes(MARKER)) {
    errors.push(`${file} — marqueur dsfr-editor:source encore présent dans la sortie`);
  }
}

if (errors.length) {
  console.error(
    `check-build : ${errors.length} problème(s)\n` +
      errors.map((e) => `  - ${e}`).join("\n"),
  );
  process.exit(1);
}
console.log("check-build : OK");
