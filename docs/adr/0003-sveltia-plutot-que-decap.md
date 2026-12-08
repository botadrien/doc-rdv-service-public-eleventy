# ADR 0003 — Coquille Sveltia CMS à la place de Decap CMS

> **Statut : accepté et implémenté** (8 décembre 2026).
> Remplace la coquille choisie dans [`0001`](0001-remplacer-editeur-cms-par-decap-dsfr-editor.md)
> (« Decap CMS consommé en paquet npm »). La décision « pas de fork » de
> [`0002`](0002-ne-pas-forker-decap.md) reste valable : on ne forke pas Sveltia
> non plus.
>
> **Remplacé pour l'édition du corps par [`0004`](0004-richtext-natif-composants-md.md)**
> (8 déc. 2026) : le field type custom `dsfr-editor` est abandonné au profit du
> widget richtext natif de Sveltia + `registerEditorComponent`, stockage markdown.

## Contexte

L'ADR 0001 (septembre 2026) avait écarté Sveltia pour une raison technique :
« bundle `<script>` uniquement, pas de composition npm → l'éditeur React
(`dsfr-editor`) aurait dû vivre en iframe + postMessage, sans React partagé ».

Cette contrainte a disparu :

- `@sveltia/cms` est publié sur npm (`import CMS from "@sveltia/cms"`, init
  manuelle obligatoire en module) et expose **`registerFieldType` (alias
  `registerWidget`)** avec des composants **React**, mêmes props que Decap
  (`value`, `onChange`, `field`, `forID`, `classNameWrapper`) — « existing code
  works as is » (doc `sveltiacms.app/docs/api/field-types`) ;
- Sveltia est **mieux supporté** que Decap sur la cadence : 5.6.7 publiée, des
  centaines de releases depuis 2023, correctifs de sécurité en heures, aperçus
  sanitizés (DOMPurify) par défaut. Decap reste maintenu (3.19.0 le 3 déc. 2026,
  par une organisation) mais plus lentement, et sa publication du 2026-09-08
  avait cassé `npm install` (`catalog:` non résolu — contourné alors par des
  `overrides`) ;
- le worker d'auth `sveltia-cms-auth-rdvsp` est le chemin **officiellement**
  supporté par Sveltia (`backend.base_url` = « Sveltia CMS Authenticator ») ;
- bundle : ~1,25 Mo gz pour le chunk principal (contre ~1,87 Mo gz + chunk
  `native` 83 Ko pour Decap), le reste en chunks lazy (shiki, svgo, pdf…) ;
- l'UI est en français natif et le mode local ne demande **plus de proxy**
  (`local_backend` n'existe pas dans Sveltia : bouton « Work with Local
  Repository », File System Access, Chromium uniquement).

## Décision

La coquille est **Sveltia CMS** (`@sveltia/cms@^5.6.7`), le field type custom
`dsfr-editor` est enregistré via `CMS.registerFieldType("dsfr-editor", …)` puis
`CMS.init({ config })` avec la config inline (`load_config_file: false`).

### Le point dur : deux React

Sveltia est écrit en Svelte et rend les contrôles custom avec **son propre React
embarqué** (`CMS.React` — les hooks ne fonctionnent qu'avec cette instance).
`dsfr-editor` + BlockNote + react-dsfr utilisent notre copie de React.

Plutôt que d'aliaser `react` vers `CMS.React` (fragile : `react-dom` interne de
Sveltia n'est pas exporté, les portails de BlockNote casseraient), le contrôle
(`admin-src/DsfrEditorWidget.tsx`) **n'utilise aucun hook** et monte
`<DsfrEditor>` dans un **root React dédié** (`createRoot`) via le ref du div :
les deux React sont isolés, aucun conflit de hooks. Vérifié par
`admin-src/DsfrEditorWidget.test.tsx` (montage réel de l'éditeur BlockNote en
happy-dom). Note : `startReactDsfr` initialise un **singleton de module**
(pas un contexte React), donc `useIsDark` fonctionne aussi dans le root dédié.

### Changements de config par rapport à Decap

- `local_backend: true` supprimé (pas de proxy ; dev local = mode « local
  repository » de Sveltia, Chromium) ;
- `locale: "fr"` supprimé (Sveltia n'a pas d'option `locale` globale ; l'UI suit
  la langue du navigateur — site monolingue FR, aucun `i18n` de contenu) ;
- `editor: { preview: false, second_pane: false }` **global** : éditeur plein
  écran, zéro volet d'aperçu (le WYSIWYG DSFR est l'aperçu) ;
- `backend: { name: "github", repo, branch, base_url }` inchangé — `base_url`
  est le chemin supporté par Sveltia pour le worker Authenticator ;
- `overrides` npm + `.npmrc legacy-peer-deps` + `decap-server@3.11.0` **retirés**
  (le contournement du lot Decap cassé disparaît avec Decap).

## Conséquences

- `package.json` : `- decap-cms-app`, `+ @sveltia/cms ^5.6.7` ; le lock a été
  resynchronisé en retirant les entrées `decap-cms-*` (les autres versions
  restent épinglées telles quelles).
- Bundle `/admin` : chunk principal ~4,0 Mo min / **1,25 Mo gz** (Decap :
  6,8 Mo / 1,87 Mo gz + 432 Ko lazy), plus ~490 assets (polices, wasm, locales)
  émis en lazy.
- L'auth GitHub (worker + GitHub App) est inchangée ; la contrainte « accès
  write au dépôt » reste vraie pour un commit direct (Sveltia sait aussi faire de
  l'open authoring en PR, non activé ici).

## Risques acceptés

- Sveltia est mené principalement par un mainteneur (Kohei Yoshino), sans LTS :
  on **épingle** la version (`^5.6.7` + lock) et on suit les releases.
- Le contrat « champ `body` reçu verbatim par le field type custom » est celui
  de Decap ; validé à la smoke test (config sans warning) et à vérifier au
  premier login réel en production.
- Deux copies de React dans le bundle (~2 × 45 Ko gz) : acceptable.

## Vérification

- `npm test` : 15 tests OK (dont 2 nouveaux de montage du contrôle).
- `npm run admin:build` : OK (Vite, 961 modules).
- `npx @11ty/eleventy` + `node scripts/check-build.mjs` : OK.
- Smoke test Playwright sur `_site/admin/` : page de login Sveltia rendue
  (« Sign In with GitHub », « Work with Local Repository »), **0 erreur
  console**, 0 warning de validation de config.
