/*
 * Point d'entrée du bundle admin.
 *
 * Coquille : Sveltia CMS (npm `@sveltia/cms`). Import module -> init manuelle :
 *   import CMS from "@sveltia/cms" -> CMS.registerEditorComponent(...) PUIS
 *   CMS.init({ config })
 *
 * Édition du corps : le widget `markdown` de Sveltia est un éditeur **richtext
 * (Lexical) WYSIWYG** — avec `editor: { preview: false, second_pane: false }`
 * il occupe tout l'écran (pas de volet d'aperçu, pas de panneau partagé). Le
 * mode « raw » (source markdown) reste disponible via le sélecteur de mode.
 * Les composants DSFR (accordéon, encadré, alerte, mise en relief, citation)
 * sont enregistrés via `CMS.registerEditorComponent` (voir editor-components.ts) :
 * ils s'éditent en boîte de champs dépliable dans l'éditeur et sont stockés en
 * **markdown lisible** (conteneurs `???` / `:::` rendus au build par Eleventy
 * via `packages/markdown-it-dsfr`) — aucun HTML précompilé, aucun JSON embarqué.
 *
 * Backend : `github` (auth « Sign in with GitHub » via le worker Cloudflare
 * sveltia-cms-auth, `base_url` — chemin officiellement supporté par Sveltia).
 * Dev local : PAS de proxy — utiliser le mode « local repository » de Sveltia
 * (File System Access, navigateur Chromium) en servant ce bundle,
 * ex. `npm run admin:dev` puis http://localhost:5173/.
 *
 * cf. docs/cms-architecture.md et docs/adr/0004-richtext-natif-composants-md.md
 */
import CMS from "@sveltia/cms";
// CSS DSFR dans l'admin : le contenu de l'éditeur Lexical hérite des styles
// DSFR (titres, listes, conteneurs). Pas de JS react-dsfr (plus d'éditeur React).
import "@gouvfr/dsfr/dist/dsfr.min.css";
import "@gouvfr/dsfr/dist/utility/utility.min.css";

import { registerDsfrEditorComponents } from "./editor-components";

registerDsfrEditorComponents();

/* eslint-disable @typescript-eslint/no-explicit-any */

const NAV_FIELD = {
  name: "eleventyNavigation",
  label: "Navigation",
  widget: "object",
  required: false,
  collapsed: true,
  fields: [
    { name: "key", label: "Libellé dans le menu", widget: "string" },
    { name: "parent", label: "Section parente", widget: "string", required: false },
    {
      name: "order",
      label: "Ordre",
      widget: "number",
      required: false,
      value_type: "int",
    },
  ],
};

/** Champs communs à toutes les pages de contenu (cf. ancre `&page_fields`). */
const PAGE_FIELDS = [
  { name: "title", label: "Titre", widget: "string" },
  { name: "description", label: "Sous-titre (chapô)", widget: "string", required: false },
  { name: "layout", label: "Gabarit", widget: "hidden", default: "layouts/page.njk" },
  NAV_FIELD,
  {
    name: "showBreadcrumb",
    label: "Afficher le fil d'Ariane",
    widget: "boolean",
    required: false,
    default: true,
  },
  {
    name: "slugOverride",
    label: "URL personnalisée (optionnel)",
    widget: "string",
    required: false,
  },
  { name: "draft", label: "Brouillon", widget: "boolean", required: false, default: false },
  {
    name: "body",
    label: "Contenu",
    widget: "markdown",
    // Pas de composant imbriqué dans lui-même (le markdown ne représente pas
    // `???` dans `???` — le pattern s'arrêterait à la première fermeture).
    allow_nested_components: "exclude_self",
  },
];

/** Une section = un dossier `content/<slug>/` de pages `<page>/index.md`. */
const section = (name: string, label: string) => ({
  name,
  label,
  label_singular: "Page",
  folder: `content/${name}`,
  extension: "md",
  format: "frontmatter",
  create: true,
  path: "{{slug}}/index",
  fields: PAGE_FIELDS,
});

/** Une page autonome = un fichier fixe. */
const file = (name: string, label: string, path: string) => ({
  name,
  label,
  file: path,
  fields: PAGE_FIELDS,
});

/** Stub de menu de section (`content/<slug>.md`, `permalink: false`). */
const menuStub = (name: string, label: string) => ({
  name,
  label,
  file: `content/${name}.md`,
  fields: [
    { name: "permalink", label: "Permalink", widget: "hidden", default: false },
    {
      name: "eleventyNavigation",
      label: "Navigation",
      widget: "object",
      fields: [
        { name: "key", label: "Libellé dans le menu", widget: "string" },
        { name: "order", label: "Ordre", widget: "number", value_type: "int" },
      ],
    },
  ],
});

const config = {
  backend: {
    name: "github",
    repo: "botadrien/doc-rdv-service-public-eleventy",
    branch: "main",
    // Worker Cloudflare « Sveltia CMS Authenticator » (flux OAuth GitHub).
    base_url: "https://sveltia-cms-auth-rdvsp.adrien-076.workers.dev",
  },
  load_config_file: false,
  // Éditeur plein écran, sans volet d'aperçu : le WYSIWYG richtext est l'éditeur.
  editor: { preview: false, second_pane: false },
  // Médias globaux. NB : la co-localisation `media_folder: assets` par collection
  // faisait planter l'ancien proxy `decap-server` sur les pages sans dossier
  // `assets/` ; à rebrancher si besoin avec le backend github réel.
  media_folder: "public/img/uploads",
  public_folder: "/img/uploads",
  collections: [
    section("documentation-utilisateur", "Documentation utilisateur"),
    section("documentation-technique", "Documentation technique"),
    section("accompagner-le-changement", "Accompagner le changement"),
    section("toutes-les-notions", "Toutes les notions"),
    section("integration", "Intégration"),
    section("a-propos", "À propos"),
    {
      name: "pages-generales",
      label: "Pages générales",
      files: [
        // La home (`layout: home.njk`, héro + grilles de tuiles via les macros
        // Nunjucks `{{ component("tile", …) }}`) reste en widget `markdown` natif.
        {
          name: "accueil",
          label: "Accueil",
          file: "content/index.md",
          fields: [
            { name: "title", label: "Titre", widget: "string" },
            { name: "layout", label: "Gabarit", widget: "hidden", default: "layouts/home.njk" },
            {
              name: "eleventyNavigation",
              label: "Navigation",
              widget: "object",
              required: false,
              fields: [
                { name: "key", label: "Libellé dans le menu", widget: "string" },
                { name: "order", label: "Ordre", widget: "number", required: false, value_type: "int" },
              ],
            },
            {
              name: "body",
              label: "Contenu",
              widget: "markdown",
              allow_nested_components: "exclude_self",
            },
          ],
        },
        file("accessibilite", "Déclaration d'accessibilité", "content/accessibility/index.md"),
        file("mentions-legales", "Mentions légales", "content/legal/index.md"),
        file("donnees-personnelles", "Données personnelles et cookies", "content/personal-data/index.md"),
        file("contact", "Nous contacter", "content/contact/index.md"),
      ],
    },
    {
      name: "menus",
      label: "Menus de section",
      description:
        "Libellé et ordre des sections dans le menu principal. Ces entrées ne génèrent aucune page.",
      files: [
        menuStub("a-propos", "À propos"),
        menuStub("documentation-utilisateur", "Documentation utilisateur"),
        menuStub("documentation-technique", "Documentation technique"),
        menuStub("accompagner-le-changement", "Accompagner le changement"),
        menuStub("toutes-les-notions", "Toutes les notions"),
        menuStub("integration", "Intégration"),
      ],
    },
  ],
};

CMS.init({ config: config as any });
