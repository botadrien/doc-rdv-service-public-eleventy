/*
 * Composants DSFR pour l'éditeur richtext natif de Sveltia CMS.
 *
 * Chaque composant est enregistré via `CMS.registerEditorComponent` (API
 * compatible Decap) : c'est un nœud Lexical éditable en mode « block » (liste de
 * champs dépliable dans l'éditeur WYSIWYG plein écran), et sa sérialisation
 * markdown est entièrement pilotée par `toBlock` / `pattern` / `fromBlock`.
 *
 * Le markdown produit est EXACTEMENT la syntaxe des conteneurs de
 * `packages/markdown-it-dsfr` (identique au template officiel
 * `codegouvfr/eleventy-dsfr`) : les fichiers `content/**` restent du markdown
 * pur, lisible et diffable, rendu au build par Eleventy — aucune HTML précompilé,
 * aucun JSON embarqué.
 *
 * Syntaxes émises :
 *   ??? Titre de l'accordéon          → <section class="fr-accordion">
 *   …contenu markdown…
 *   ???
 *
 *   :::callout Titre optionnel        → <div class="fr-callout">
 *   …
 *   :::
 *
 *   :::info|success|warning|error Titre optionnel   → <div class="fr-alert fr-alert--…">
 *   …
 *   :::
 *
 *   :::highlight                      → <div class="fr-highlight">
 *   …
 *   :::
 *
 *   :::quote /url/image.png optionnel → <figure class="fr-quote">
 *   …
 *   :::
 *
 * Limitation connue (héritée de markdown-it-container) : un conteneur ne peut pas
 * en contenir un autre de même marqueur — le contenu d'un accordéon ne peut pas
 * contenir `???`, celui d'une alerte pas `:::`, etc.
 *
 * cf. docs/adr/0004-richtext-natif-composants-md.md et docs/cms-architecture.md
 */
import CMS from "@sveltia/cms";

/* eslint-disable @typescript-eslint/no-explicit-any */

type Props = Record<string, any>;

/** Nettoie les fins de ligne du contenu imbriqué (champ markdown d'un composant). */
const clean = (value: unknown): string =>
  typeof value === "string" ? value.replace(/\n+$/, "") : "";

/** Champ « contenu » markdown imbriqué, commun à tous les composants. */
const contentField = {
  name: "content",
  label: "Contenu",
  widget: "markdown",
};

const accordion = {
  id: "accordion",
  label: "Accordéon",
  fields: [
    { name: "title", label: "Titre", widget: "string", required: true },
    contentField,
  ],
  // Bloc multiligne : le flag `m` fait traiter le composant comme un block.
  pattern: /^\?\?\? ([^\n]*)\n([\s\S]*?)\n\?\?\?$/m,
  fromBlock: (match: RegExpMatchArray): Props => ({
    title: match[1] ?? "",
    content: match[2] ?? "",
  }),
  toBlock: (props: Props): string => {
    const title = String(props.title ?? "").trim() || "Section";
    return `??? ${title}\n${clean(props.content)}\n???`;
  },
};

const callout = {
  id: "callout",
  label: "Encadré",
  fields: [
    { name: "title", label: "Titre (optionnel)", widget: "string", required: false },
    contentField,
  ],
  pattern: /^:::callout(?: ([^\n]*))?\n([\s\S]*?)\n:::$/m,
  fromBlock: (match: RegExpMatchArray): Props => ({
    title: match[1] ?? "",
    content: match[2] ?? "",
  }),
  toBlock: (props: Props): string => {
    const title = String(props.title ?? "").trim();
    return `:::callout${title ? ` ${title}` : ""}\n${clean(props.content)}\n:::`;
  },
};

const alert = {
  id: "alert",
  label: "Alerte",
  fields: [
    {
      name: "severity",
      label: "Type",
      widget: "select",
      default: "info",
      options: [
        { value: "info", label: "Information" },
        { value: "success", label: "Succès" },
        { value: "warning", label: "Avertissement" },
        { value: "error", label: "Erreur" },
      ],
    },
    { name: "title", label: "Titre (optionnel)", widget: "string", required: false },
    contentField,
  ],
  pattern: /^:::(info|success|warning|error)(?: ([^\n]*))?\n([\s\S]*?)\n:::$/m,
  fromBlock: (match: RegExpMatchArray): Props => ({
    severity: match[1] ?? "info",
    title: match[2] ?? "",
    content: match[3] ?? "",
  }),
  toBlock: (props: Props): string => {
    const severity = String(props.severity ?? "info");
    const title = String(props.title ?? "").trim();
    return `:::${severity}${title ? ` ${title}` : ""}\n${clean(props.content)}\n:::`;
  },
};

const highlight = {
  id: "highlight",
  label: "Mise en relief",
  fields: [contentField],
  pattern: /^:::highlight\n([\s\S]*?)\n:::$/m,
  fromBlock: (match: RegExpMatchArray): Props => ({ content: match[1] ?? "" }),
  toBlock: (props: Props): string => `:::highlight\n${clean(props.content)}\n:::`,
};

const quote = {
  id: "quote",
  label: "Citation",
  fields: [
    {
      name: "image",
      label: "URL de l'image (optionnel)",
      widget: "string",
      required: false,
    },
    contentField,
  ],
  pattern: /^:::quote(?: ([^\n]*))?\n([\s\S]*?)\n:::$/m,
  fromBlock: (match: RegExpMatchArray): Props => ({
    image: match[1] ?? "",
    content: match[2] ?? "",
  }),
  toBlock: (props: Props): string => {
    const image = String(props.image ?? "").trim();
    return `:::quote${image ? ` ${image}` : ""}\n${clean(props.content)}\n:::`;
  },
};

export const DSFR_EDITOR_COMPONENTS = [accordion, callout, alert, highlight, quote];

/** Enregistre les composants DSFR auprès de Sveltia CMS. */
export function registerDsfrEditorComponents(): void {
  for (const definition of DSFR_EDITOR_COMPONENTS) {
    CMS.registerEditorComponent(definition as any);
  }
}
