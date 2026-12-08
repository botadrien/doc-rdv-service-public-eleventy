/*
 * Migration one-shot : corps `<!--dsfr-editor:source {JSON BlockNote} --> + HTML`
 * -> markdown pur (conteneurs `???` / `:::` de packages/markdown-it-dsfr).
 *
 *   node scripts/migrate-dsfr-editor-source-to-markdown.mjs [--dry-run]
 *
 * - Parcourt les fichiers `.md` de `content/`, convertit la source JSON BlockNote en markdown,
 *   supprime la clé `templateEngineOverride: false` du frontmatter.
 * - Le HTML pré-compilé qui suivait le commentaire est abandonné : il est
 *   régénéré au build par Eleventy (markdown-it + markdown-it-dsfr).
 * - Les pages sans marqueur sont laissées telles quelles.
 *
 * cf. docs/adr/0004-richtext-natif-composants-md.md
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const MARKER = "<!--dsfr-editor:source";
const CLOSE = "-->";
const dryRun = process.argv.includes("--dry-run");

function walk(dir, ext) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(ext))
    .map((d) => join(d.parentPath ?? d.path, d.name));
}

// --- Sérialisation inline (texte + styles + liens) -------------------------

/** Échappe les caractères spéciaux markdown d'un texte brut. */
function escapeMd(text) {
  return text.replace(/([\\`*_[\]])/g, "\\$1");
}

/**
 * Protège le début de ligne d'un bloc contre une réinterprétation markdown
 * (titre `#`, citation `>`, liste `- ` / `+ ` / `1. `). Les `*` d'un `**gras**`
 * généré par nous-mêmes ne sont PAS échappés (ce ne sont pas des littéraux :
 * un `*` littéral du texte source est déjà échappé en `\*` par escapeMd).
 */
function protectLineStart(line) {
  return line.replace(/^(>|#{1,6} |[-+] |\d+[.)] )/, (m) => `\\${m}`);
}

function inlineToMd(content) {
  if (!Array.isArray(content)) return "";
  return content
    .map((node) => {
      if (node.type === "link") {
        const inner = inlineToMd(node.content);
        return `[${inner}](${node.href ?? ""})`;
      }
      let text = escapeMd(String(node.text ?? ""));
      const s = node.styles ?? {};
      if (s.code) text = "`" + node.text + "`";
      if (s.bold) text = `**${text}**`;
      if (s.italic) text = `*${text}*`;
      if (s.strikethrough) text = `~~${text}~~`;
      if (s.underline) text = `<u>${text}</u>`;
      return text;
    })
    .join("");
}

// --- Sérialisation des blocs ------------------------------------------------

function indent(md, prefix) {
  return md
    .split("\n")
    .map((l) => (l.trim() ? prefix + l : l))
    .join("\n");
}

function blockToMd(block) {
  const type = block.type;
  const props = block.props ?? {};
  const inline = inlineToMd(block.content);
  const childrenMd = blocksToMd(block.children ?? []);

  switch (type) {
    case "paragraph":
      return protectLineStart(inline);
    case "heading": {
      const level = Math.min(Math.max(Number(props.level) || 2, 1), 6);
      return `${"#".repeat(level)} ${inline}`;
    }
    case "bulletListItem":
    case "numberedListItem":
    case "checkListItem": {
      const marker =
        type === "bulletListItem" ? "-" : type === "numberedListItem" ? "1." : props.checked ? "- [x]" : "- [ ]";
      const head = `${marker} ${inline}`;
      return childrenMd ? `${head}\n${indent(childrenMd, "  ")}` : head;
    }
    case "quote":
      return `> ${inline}`;
    case "codeBlock": {
      const lang = String(props.language ?? "").trim();
      const code = (block.content ?? []).map((n) => n.text ?? "").join("");
      return `\`\`\`${lang}\n${code}\n\`\`\``;
    }
    case "divider":
      return "---";
    case "image": {
      const alt = String(props.alt ?? inlineToMd(block.content) ?? "").trim();
      return `![${alt}](${props.url ?? ""})`;
    }
    case "dsfrAccordionSection": {
      const title = inline.trim() || "Section";
      const body = childrenMd || inline;
      return `??? ${title}\n${body.trim()}\n???`;
    }
    case "dsfrAlert": {
      const sev = String(props.severity ?? "info");
      const title = String(props.title ?? "").trim();
      const body = [inline, childrenMd].filter((s) => s.trim()).join("\n\n");
      return `:::${sev}${title ? ` ${title}` : ""}\n${body.trim()}\n:::`;
    }
    case "dsfrCallout": {
      const title = String(props.title ?? "").trim();
      const body = [inline, childrenMd].filter((s) => s.trim()).join("\n\n");
      return `:::callout${title ? ` ${title}` : ""}\n${body.trim()}\n:::`;
    }
    case "dsfrHighlight": {
      const body = [inline, childrenMd].filter((s) => s.trim()).join("\n\n");
      return `:::highlight\n${body.trim()}\n:::`;
    }
    case "htmlEmbed":
      return String(props.html ?? "");
    default:
      console.warn(`  type de bloc inconnu ignoré : ${type}`);
      return inline;
  }
}

function blocksToMd(blocks) {
  return blocks
    .map((b) => blockToMd(b))
    .filter((s) => s.trim() !== "")
    .join("\n\n");
}

// --- Migration des fichiers ---------------------------------------------------

let migrated = 0;
let skipped = 0;

for (const file of walk("content", ".md")) {
  const src = readFileSync(file, "utf8");
  const start = src.indexOf(MARKER);
  if (start === -1) continue;

  const end = src.indexOf(CLOSE, start + MARKER.length);
  if (end === -1) {
    console.warn(`ignoré (marqueur non fermé) : ${file}`);
    skipped++;
    continue;
  }

  let doc;
  try {
    doc = JSON.parse(src.slice(start + MARKER.length, end).trim());
  } catch (err) {
    console.warn(`ignoré (JSON illisible : ${err.message}) : ${file}`);
    skipped++;
    continue;
  }
  if (!Array.isArray(doc)) {
    console.warn(`ignoré (source non tableau) : ${file}`);
    skipped++;
    continue;
  }

  // Frontmatter : retire la clé templateEngineOverride (le corps redevient du
  // markdown traité normalement par Eleventy).
  const fmEnd = src.indexOf("\n---", 4);
  let frontmatter = src.slice(0, fmEnd + 4);
  frontmatter = frontmatter.replace(/^templateEngineOverride:.*\n/m, "");

  const body = blocksToMd(doc);
  const out = `${frontmatter}\n${body}\n`;

  if (dryRun) {
    console.log(`[dry-run] migrerait : ${file}`);
  } else {
    writeFileSync(file, out);
    console.log(`migré : ${file}`);
  }
  migrated++;
}

console.log(`\n${migrated} page(s) ${dryRun ? "à migrer" : "migrée(s)"}, ${skipped} ignorée(s).`);
