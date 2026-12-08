/*
 * Point d'entrée du bundle admin.
 *
 * Coquille : Sveltia CMS (npm `@sveltia/cms`). Import module -> init manuelle :
 *   import CMS from "@sveltia/cms" -> CMS.registerFieldType(...) PUIS CMS.init({ config })
 *
 * Backend : `github` (auth « Sign in with GitHub » via le worker Cloudflare
 * sveltia-cms-auth, `base_url` — chemin officiellement supporté par Svoltia).
 * Dev local : PAS de proxy (`local_backend` n'existe pas dans Sveltia) — utiliser
 * le mode « local repository » de Sveltia (File System Access, navigateur Chromium)
 * en servant ce bundle, ex. `npm run admin:dev` puis http://localhost:5173/.
 *
 * Les 6 sections de contenu sont éditées avec le field type `dsfr-editor`, SANS
 * volet d'aperçu (`editor: { preview: false, second_pane: false }` global) : l'éditeur
 * WYSIWYG DSFR tient lieu d'aperçu. La home et les pages générales (prose légale)
 * restent en widget `markdown` natif.
 *
 * Corps `dsfr-editor` = HTML pré-compilé : Eleventy ne doit ni Nunjucks ni
 * markdown-it. Le champ caché `templateEngineOverride: false` de `PAGE_FIELDS`
 * couvre les pages créées dans le CMS ; les pages migrées à la main portent déjà
 * la clé (cf. docs/cms-architecture.md).
 *
 * cf. docs/cms-architecture.md et docs/adr/0003-sveltia-plutot-que-decap.md
 */
import CMS from "@sveltia/cms";
import { startReactDsfr } from "@codegouvfr/react-dsfr/spa";
import "@codegouvfr/react-dsfr/dsfr/dsfr.min.css";
import "@codegouvfr/react-dsfr/dsfr/utility/utility.min.css";

import { DsfrEditorControl } from "./DsfrEditorWidget";

startReactDsfr({ defaultColorScheme: "light" });

// Pas de composant d'aperçu : l'éditeur WYSIWYG DSFR tient lieu d'aperçu.
CMS.registerFieldType("dsfr-editor", DsfrEditorControl);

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
  // Corps = HTML pré-compilé : Eleventy le sert verbatim (ni Nunjucks, ni markdown-it).
  { name: "templateEngineOverride", label: "Traitement Eleventy", widget: "hidden", default: false },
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
  { name: "body", label: "Contenu", widget: "dsfr-editor" },
];

const withBodyWidget = (widget: string) =>
  PAGE_FIELDS
    // `templateEngineOverride: false` ne concerne que le HTML pré-compilé de dsfr-editor.
    .filter((f) => widget === "dsfr-editor" || f.name !== "templateEngineOverride")
    .map((f) => (f.name === "body" ? { ...f, widget } : f));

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
const file = (name: string, label: string, path: string, bodyWidget = "dsfr-editor") => ({
  name,
  label,
  file: path,
  fields: withBodyWidget(bodyWidget),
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
  // Éditeur plein écran, sans volet d'aperçu : le WYSIWYG dsfr-editor est l'aperçu.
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
        // La home (`layout: home.njk`, héro + grilles de tuiles) reste éditée en
        // Markdown pour l'instant — trop spécifique pour dsfr-editor.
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
            { name: "body", label: "Contenu", widget: "markdown" },
          ],
        },
        // Prose légale simple -> widget markdown natif (comme la home).
        file("accessibilite", "Déclaration d'accessibilité", "content/accessibility/index.md", "markdown"),
        file("mentions-legales", "Mentions légales", "content/legal/index.md", "markdown"),
        file("donnees-personnelles", "Données personnelles et cookies", "content/personal-data/index.md", "markdown"),
        file("contact", "Nous contacter", "content/contact/index.md", "markdown"),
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
