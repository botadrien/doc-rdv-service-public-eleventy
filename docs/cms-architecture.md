# Architecture du CMS — Sveltia (richtext natif) + markdown DSFR

> Statut : **en production** (bascule `1920f80`, 2026-09-09 ; coquille Decap →
> **Sveltia CMS** le 2026-12-08, ADR `0003` ; édition du corps basculée sur le
> **widget richtext natif + composants `registerEditorComponent`** le
> 2026-12-08, ADR `0004`).
> Cette page remplace l'ancienne description « Sveltia + field type dsfr-editor ».

L'édition du contenu passe par **Sveltia CMS** (`@sveltia/cms`) servie sur
`/admin/`. Le champ `body` de chaque page est le **widget `markdown` natif de
Sveltia**, qui est un éditeur **richtext (Lexical) WYSIWYG** : avec
`editor: { preview: false, second_pane: false }` il occupe tout l'écran (pas de
volet d'aperçu, pas de panneau partagé) ; le mode « raw » (source markdown)
reste disponible via le sélecteur de mode. Les composants DSFR (accordéon,
encadré, alerte, mise en relief, citation) sont des **editor components**
enregistrés via `CMS.registerEditorComponent` (`admin-src/editor-components.ts`)
: éditables en boîte de champs dépliable dans l'éditeur, et sérialisés en
**markdown pur** (`toBlock` / `pattern` / `fromBlock`).

Décisions : coquille Sveltia (ADR [`0003`](adr/0003-sveltia-plutot-que-decap.md)),
richtext natif + stockage markdown (ADR [`0004`](adr/0004-richtext-natif-composants-md.md)),
« pas de fork » (ADR [`0002`](adr/0002-ne-pas-forker-decap.md)).

## Les 2 couches et leur frontière

### Couche 1 — `admin-src/` (bundle admin, construit par Vite)

**Possède :** la config Sveltia (`main.ts` — `CMS.registerEditorComponent(…)`
puis `CMS.init({ config })` inline : collections, backend, `editor: { preview:
false, second_pane: false }`) et les définitions des composants DSFR
(`editor-components.ts` : `fields`, `pattern`, `fromBlock`, `toBlock`). Le CSS
DSFR (`@gouvfr/dsfr`) est importé pour que le contenu de l'éditeur hérite des
styles DSFR. **Plus d'éditeur React embarqué** : BlockNote / react-dsfr / le
double React ont été retirés du bundle (ADR 0004).

**Interface vers Sveltia :** l'API publique `registerEditorComponent`.

**Interface vers le repo :** le format markdown de `content/**` (ci-dessous).

### Couche 2 — site Eleventy

**Possède :** frontmatter → page, layouts (`_includes/layouts/*`), le filtre
`tableOfContents` (`fr-summary`, les ancres de titres viennent de
markdown-it-anchor), le rendu des conteneurs DSFR via
`packages/markdown-it-dsfr` (`amendLibrary("md")`), le passthrough du bundle
admin.

**Ne sait rien de** Sveltia ni de Lexical : elle rend le markdown.

### Outillage hors-ligne (`scripts/`)

`scripts/migrate/` — import GitBook → Markdown (gelé, cf.
[`reprise-migration-gitbook.md`](reprise-migration-gitbook.md)).
`scripts/migrate-dsfr-editor-source-to-markdown.mjs` — migration one-shot de
l'ancien format `<!--dsfr-editor:source-->` (ADR 0004, exécutée le 2026-12-08).
`scripts/check-build.mjs` — filet de sécurité (voir plus bas).

## Format de corps de fichier

Du **markdown pur**, avec les conteneurs DSFR de `packages/markdown-it-dsfr`
(identiques au template officiel `codegouvfr/eleventy-dsfr`) :

```
---
title: …
layout: layouts/page.njk
---
## Titre de section

Paragraphe avec **gras** et [un lien](https://…).

??? Titre de l'accordéon
Contenu *markdown* de la section.
???

:::info Titre optionnel de l'alerte
Contenu.
:::
```

- Un fichier = frontmatter YAML + corps markdown. Lisible, diffable, éditable
  aussi en mode « raw » dans le CMS ou directement sur GitHub.
- Les composants DSFR du CMS émettent exactement cette syntaxe (`toBlock`), et
  `pattern` + `fromBlock` la relisent à l'ouverture de la page.
- Eleventy rend le markdown au build (markdown-it + markdown-it-dsfr +
  markdown-it-anchor pour les `id` de titres) : **un seul pipeline de rendu**.
- Limitation héritée de markdown-it-container : pas de conteneur de même
  marqueur imbriqué (`???` dans `???`, `:::` dans `:::`).
- `content/content.11tydata.js` calcule le `permalink` (racine, monolingue).

### Filet de sécurité — `scripts/check-build.mjs`

Lancé en CI après le build (`.github/workflows/{test,deploy}.yml`) : aucun
fichier `content/**` ni `_site/**` ne doit contenir l'ancien marqueur
`<!--dsfr-editor:source` (si c'est le cas, lancer
`node scripts/migrate-dsfr-editor-source-to-markdown.mjs`).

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
  sortie `public/admin/`).

## Auth

Le worker Cloudflare [`sveltia-cms-auth-rdvsp`](https://github.com/botadrien/sveltia-cms-auth-rdvsp)
est le chemin **officiellement supporté** par Sveltia (« Sveltia CMS
Authenticator ») — `backend.base_url` dans `admin-src/main.ts`. Mise en place :
[`cms-auth-github-app.md`](cms-auth-github-app.md).

**Contrainte :** pour un commit direct, le compte GitHub connecté doit avoir un
**accès write** au dépôt (propriétaire, ou collaborateur write avec la GitHub
App installée). Sveltia sait aussi faire de l'open authoring (fork + PR) pour
les comptes sans accès write — non activé ici (`publish_mode` simple).

## Notes d'exploitation

### Poids du bundle

`/admin` charge ~0,87 Mo gz pour le chunk principal (≈ 2,7 Mo min), plus des
chunks lazy (shiki, svgo, pdfjs, polices…). C'était ~1,25 Mo gz avec le field
type BlockNote (ADR 0003) et ~1,9 Mo gz + 83 Ko avec Decap. Le gain vient de
Sveltia (Svelte) et de la suppression de BlockNote/React du bundle admin
(ADR 0004).

### Historique : contournement npm Decap (supprimé le 2026-12-08)

Le lot Decap `*.1` publié le 2026-09-08 référençait des versions pnpm `catalog:`
non résolues → `npm install` échouait (`EUNSUPPORTEDPROTOCOL`). Contournement
qui était en place : `overrides` sur 5 paquets + `.npmrc legacy-peer-deps=true`
+ `decap-server@3.11.0` en dev. **Tout a été retiré avec la bascule Sveltia**
(ADR 0003) : plus de `overrides`, plus de `.npmrc`, plus de proxy de dev.

### `packages/dsfr-editor` (hors bundle, conservé pour l'upstream)

La bibliothèque BlockNote vendorée (`packages/dsfr-editor/`, cf.
[`vendoring-dsfr-editor.md`](vendoring-dsfr-editor.md)) **n'est plus dans le
bundle admin** depuis l'ADR 0004, mais reste dans le dépôt pour la PR upstream
prévue vers [`botadrientronics/dsfr-editor`](https://github.com/botadrientronics/dsfr-editor).

### `node_modules` : host vs VM

`node_modules` contient des binaires natifs spécifiques à la plateforme
(`@esbuild/*`, `@rollup/rollup-*`, `pagefind`). Ne pas lancer `npm install`
tantôt depuis macOS, tantôt depuis une VM Linux, sur le **même** `node_modules`
(erreur « esbuild … another platform »). Choisir un environnement.
`package-lock.json` reste portable.

### Changements de rendu connus après la migration markdown (ADR 0004)

- les titres gagnent un lien d'ancre `#` (markdown-it-anchor), comme la home ;
- les accordéons isolés ne sont plus enveloppés dans `fr-accordions-group`
  (espacement reproduit en CSS, `dsfr-content.css`) ;
- les syntaxes `:::` tapées littéralement dans l'ancien éditeur (affichées en
  texte brut) sont désormais rendues en vrais composants DSFR.

## Dev local

```bash
npm run admin:dev            # http://localhost:5173  (Vite, HMR)
```

Dans l'UI : « **Work with Local Repository** » — Sveltia n'a pas de
`local_backend`/proxy : le mode local passe par la File System Access API
(**navigateur Chromium** seulement) et édite directement le clone local.
Sans serveur de dev, `npm start` sert le dernier bundle admin généré.

## Ajouter / modifier un composant DSFR

Tout est dans `admin-src/editor-components.ts` : définition du composant
(`fields`, `pattern`, `fromBlock`, `toBlock`) + tests d'aller-retour et de
rendu markdown-it dans `admin-src/editor-components.test.ts`. La syntaxe émise
doit rester celle de `packages/markdown-it-dsfr` (rendu au build).
