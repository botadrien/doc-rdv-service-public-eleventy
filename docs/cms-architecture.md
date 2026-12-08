# Architecture du CMS — Sveltia + dsfr-editor

> Statut : **en production** (bascule `1920f80`, 2026-09-09 ; coquille Decap →
> **Sveltia CMS** le 2026-12-08, ADR `0003`).
> Remplace `docs/apercu-cms-dsfr.md` (aperçu Sveltia, supprimé) et
> `admin-src/SPIKE-NOTES.md` (journal de spike, supprimé).

L'édition du contenu passe par **Sveltia CMS** (coquille, `@sveltia/cms`) dans
lequel est enregistré le field type **`dsfr-editor`** (éditeur WYSIWYG BlockNote +
`@codegouvfr/react-dsfr`). Le corps de chaque page est stocké en **source JSON
BlockNote + HTML pré-compilé** ; Eleventy sert ce HTML verbatim.

Décision de coquille : [`adr/0001`](adr/0001-remplacer-editeur-cms-par-decap-dsfr-editor.md)
(Decap, sept. 2026) **remplacée par [`adr/0003`](adr/0003-sveltia-plutot-que-decap.md)**
(Sveltia, déc. 2026 — `registerFieldType` avec composants React existe désormais).
Décision « pas de fork » : [`adr/0002`](adr/0002-ne-pas-forker-decap.md) (toujours
valable : on ne forke pas Sveltia).

## Les 4 couches et leur frontière

### Couche 1 — `packages/dsfr-editor/` (bibliothèque WYSIWYG, vendorée)

Copie du dépôt [`botadrientronics/dsfr-editor`](https://github.com/botadrientronics/dsfr-editor),
intégrée en `git subtree` — voir [`vendoring-dsfr-editor.md`](vendoring-dsfr-editor.md).

**Possède :** le schéma BlockNote (`src/schema.ts`), les blocs DSFR
(`src/blocks/*` : encadré, alerte, accordéon, mise en relief, + `htmlEmbed`
local), le slash menu (`src/slashMenu.tsx`), la modale de config de bloc
(`src/blocks/blockConfig.tsx`), et **la** fonction qui transforme un document
BlockNote en HTML DSFR publié (`src/publish/renderPublishedHtml.ts`).

**Ne sait rien de :** Sveltia, Eleventy, le format de corps de fichier, le marqueur
`<!--dsfr-editor:source-->`, Nunjucks, `templateEngineOverride`, la convention de
slug du site, la syntaxe historique `:::` / `???` / `{{ component }}`, `content/**`.

**Interface exposée** (`src/index.ts`) : `useDsfrEditor`, `<DsfrEditor>`,
`renderPublishedHtml(editor, blocks, { wrapInContainer })`, les types, `dsfrSchema`.

### Couche 2 — `admin-src/` (colle Sveltia ⇄ dsfr-editor, spécifique au site)

**Possède :** la config Sveltia (`main.tsx` — `CMS.registerFieldType("dsfr-editor", …)`
puis `CMS.init({ config })` inline : collections, backend, `editor: { preview: false,
second_pane: false }`), le contrôle custom (`DsfrEditorWidget.tsx` — monte
`<DsfrEditor>` dans un **root React dédié** (Sveltia rend le contrôle avec son
propre React embarqué `CMS.React` ; aucun hook côté contrôle, l'éditeur vit dans
notre React isolé — cf. ADR 0003), sérialise le corps, injecte les `id` de titres),
et **le contrat de sérialisation du corps de fichier** (`serialize.ts`).

**Ne connaît de BlockNote que l'API publique de `dsfr-editor`.**
Ni le rendu Eleventy, ni l'auth GitHub (déléguée au worker Cloudflare).

**Interface vers Sveltia :** un field type `dsfr-editor` dont `value` / `onChange`
= le corps de fichier verbatim (Sveltia ne le fait pas transiter par son
sérialiseur markdown).

**Interface vers le repo :** le format d'octets de `content/**/index.md` (ci-dessous)
+ la clé frontmatter `templateEngineOverride: false` (champ caché de `PAGE_FIELDS`).

### Couche 3 — site Eleventy

**Possède :** frontmatter → page, layouts (`_includes/layouts/*`), le filtre
`tableOfContents` (`fr-summary`), le transform `strip-dsfr-editor-source`, le
passthrough du bundle admin.

**Repose sur le contrat :** une page dont le corps porte le marqueur déclare
`templateEngineOverride: false` ; son corps est du HTML **contenu seul**
(`wrapInContainer: false`) avec les `<h2 id>` déjà posés.

**Ne sait rien de** BlockNote ni de la source JSON (il retire juste le commentaire).

### Couche 4 — outillage hors-ligne (`scripts/`)

`scripts/migrate/` — import GitBook → Markdown (gelé, cf.
[`reprise-migration-gitbook.md`](reprise-migration-gitbook.md)).
`scripts/check-build.mjs` — filet de sécurité du format dsfr-editor (voir plus bas).

## Format de corps de fichier

```
---
title: …
layout: layouts/page.njk
templateEngineOverride: false
---
<!--dsfr-editor:source
[ …arbre BlockNote JSON, indenté, `--` échappé en --… ]
-->
<h2 id="…">…</h2><p>…</p>…
```

- La **source JSON** est la vérité : elle permet de rouvrir la page dans
  l'éditeur sans perte. **Ne jamais éditer le HTML à la main** (dérive silencieuse).
- Le **HTML** est ce que le navigateur a compilé pendant l'édition
  (`renderPublishedHtml`, `wrapInContainer: false`). Pas de rendu au build.
- `serialize.ts` garantit l'aller-retour `parseBody(buildBody(x)) === x`
  (test : `admin-src/serialize.test.ts`). `--`, `-->`, `<!--` sont échappés pour
  que le commentaire HTML reste valide et que `JSON.parse` relise à l'identique.
- `templateEngineOverride: false` (Eleventy 2.x) = *raw passthrough* : ni
  Nunjucks, ni markdown-it. Le frontmatter est quand même lu (`eleventyNavigation`,
  `draft`, `permalink` de `content/content.11tydata.js`), le layout enveloppe.
  C'est un **champ caché** de la config Sveltia (`admin-src/main.tsx`, `PAGE_FIELDS`),
  écrit à la création comme à l'enregistrement.
  ⚠️ Ne PAS le calculer en `eleventyComputed` : en Eleventy 2.x la fonction pose
  toujours la clé, et la home (non concernée) perdrait ses `{{ component() }}`.
- `eleventy.config.js` → transform `strip-dsfr-editor-source` : retire le
  commentaire source du HTML publié (la source reste dans le `.md`, pas dans `_site/`).
- Pourquoi `wrapInContainer: false` : `_includes/layouts/page.njk` fournit déjà
  le conteneur, le `<h1>`, le fil d'Ariane, le `fr-summary` et le sidemenu ; le
  corps est le contenu seul.

### Filet de sécurité — `scripts/check-build.mjs`

Lancé en CI après le build (`.github/workflows/{test,deploy}.yml`) :

1. **Lint des sources** — toute page `content/**` dont le corps porte le marqueur
   DOIT déclarer `templateEngineOverride: false`. Sinon Eleventy ferait repasser
   son HTML pré-compilé par Nunjucks + markdown-it.
2. **Scan de `_site/`** — aucun fichier HTML ne doit encore contenir le marqueur.

## Build & déploiement

```
admin-src/  --(Vite: npm run admin:build)-->  public/admin/{index.html,assets/}
            --(passthrough Eleventy)-->        _site/admin/
```

- `admin:build` est branché en `prebuild` / `prebuild-ghpages` : il précède
  toujours un build Eleventy.
- `public/admin/index.html` + `public/admin/assets/` sont **gitignorés**
  (générés à chaque build, y compris en CI).
- Config Vite : `admin-src/vite.config.ts` (`root: admin-src/`, `base: "./"`,
  `dedupe: ["react", "react-dom"]`, sortie `public/admin/`).

## Auth

Le worker Cloudflare [`sveltia-cms-auth-rdvsp`](https://github.com/botadrien/sveltia-cms-auth-rdvsp)
est le chemin **officiellement supporté** par Sveltia (« Sveltia CMS
Authenticator ») — `backend.base_url` dans `admin-src/main.tsx`. Mise en place :
[`cms-auth-github-app.md`](cms-auth-github-app.md).

**Contrainte :** pour un commit direct, le compte GitHub connecté doit avoir un
**accès write** au dépôt (propriétaire, ou collaborateur write avec la GitHub
App installée). Sveltia sait aussi faire de l'open authoring (fork + PR) pour
les comptes sans accès write — non activé ici (`publish_mode` simple).

## Notes d'exploitation

### Poids du bundle

`/admin` charge ~1,25 Mo gz pour le chunk principal (`index.js` ≈ 4,0 Mo min),
plus des chunks lazy (shiki, svgo, pdfjs, leaflet, polices, wasm…). Decap faisait
~1,9 Mo gz + chunk `native` Slate/CodeMirror 83 Ko gz. Le gain vient de Sveltia
(Svelte, bundle < 500 Ko brotli) et de l'absence de widget markdown lourd chargé
d'office. ADR `0003` pour le détail.

### Historique : contournement npm Decap (supprimé le 2026-12-08)

Le lot Decap `*.1` publié le 2026-09-08 référençait des versions pnpm `catalog:`
non résolues → `npm install` échouait (`EUNSUPPORTEDPROTOCOL`). Contournement
qui était en place : `overrides` sur 5 paquets + `.npmrc legacy-peer-deps=true`
+ `decap-server@3.11.0` en dev. **Tout a été retiré avec la bascule Sveltia**
(ADR 0003) : plus de `overrides`, plus de `.npmrc`, plus de proxy de dev.

### `node_modules` : host vs VM

`node_modules` contient des binaires natifs spécifiques à la plateforme
(`@esbuild/*`, `@rollup/rollup-*`, `pagefind`). Ne pas lancer `npm install`
tantôt depuis macOS, tantôt depuis une VM Linux, sur le **même** `node_modules`
(erreur « esbuild … another platform »). Choisir un environnement.
`package-lock.json` reste portable.

### Pertes de conversion connues (pages migrées)

- corps multi-paragraphes dans une alerte / un encadré → aplati inline ;
- `<img width>` → largeur perdue ;
- `:::` imbriqués dans un accordéon → non convertis (rendus en texte littéral) ;
- `faq` : 3 fragments HTML tombés en bloc `code`.

## Dev local

```bash
npm run admin:dev            # http://localhost:5173  (Vite, HMR)
```

Dans l'UI : « **Work with Local Repository** » — Sveltia n'a pas de
`local_backend`/proxy : le mode local passe par la File System Access API
(**navigateur Chromium** seulement) et édite directement le clone local.
Sans serveur de dev, `npm start` sert le dernier bundle admin généré.

## Modifier un bloc / l'éditeur

Tout est dans `packages/dsfr-editor/` (couche 1). Procédure de synchro avec
l'upstream + liste des modifications locales : [`vendoring-dsfr-editor.md`](vendoring-dsfr-editor.md).
