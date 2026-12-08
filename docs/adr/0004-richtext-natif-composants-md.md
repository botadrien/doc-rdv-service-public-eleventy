# ADR 0004 — Édition in-situ via le widget richtext natif de Sveltia, stockage en markdown pur

> **Statut : accepté et implémenté** (8 décembre 2026).
> Remplace le mode d'édition du corps décrit dans
> [`0003`](0003-sveltia-plutot-que-decap.md) (field type custom `dsfr-editor`,
> BlockNote + double React, corps stocké en JSON + HTML pré-compilé).
> La décision « pas de fork » de [`0002`](0002-ne-pas-forker-decap.md) est
> renforcée : **aucun fork de Sveltia n'est nécessaire**.

## Contexte

Le POC `83d6f2c` remplaçait le champ `body` par un field type custom
`dsfr-editor` (BlockNote vendoré + `@codegouvfr/react-dsfr`, monté dans un root
React imbriqué parce que Sveltia rend les contrôles avec son React embarqué).
Le corps des fichiers était stocké en `<!--dsfr-editor:source {JSON} -->` + HTML
pré-compilé (`templateEngineOverride: false`) : deux pipelines de rendu à
maintenir (BlockNote→HTML dans le navigateur, markdown-it→HTML au build), un
stockage peu lisible, et ~2 400 lignes vendorées.

En relisant le source de Sveltia (`sveltia/sveltia-cms`) :

- le widget `markdown` est un **alias du widget `richtext`** : un éditeur
  **Lexical WYSIWYG**, avec un mode `raw` (source markdown) basculable dans le
  même panneau — pas un textarea + aperçu côte à côte. Le volet d'aperçu de
  droite reste désactivé (`editor: { preview: false, second_pane: false }`) :
  l'éditeur occupe tout l'écran, in-situ ;
- `CMS.registerEditorComponent({ id, fields, pattern, fromBlock, toBlock })`
  (API 100 % compatible Decap) crée des **composants custom** : nœuds Lexical
  éditables en boîte de champs dépliable, dont la sérialisation markdown est
  pilotée par `toBlock` (chaîne émise verbatim) et le réimport par
  `pattern` + `fromBlock` (transformers `@lexical/markdown`).

## Décision

- Le champ `body` redevient le **widget `markdown` natif** (WYSIWYG Lexical
  plein écran, mode `raw` disponible), avec
  `allow_nested_components: "exclude_self"`.
- Cinq composants DSFR sont enregistrés via `CMS.registerEditorComponent`
  (`admin-src/editor-components.ts`) : **accordéon, encadré (callout), alerte,
  mise en relief (highlight), citation (quote)**. Leur `toBlock` émet
  exactement la syntaxe des conteneurs `???` / `:::` de
  `packages/markdown-it-dsfr` — identique au template officiel
  `codegouvfr/eleventy-dsfr`.
- **Stockage : markdown pur lisible.** Plus de `<!--dsfr-editor:source-->`,
  plus de HTML pré-compilé, plus de `templateEngineOverride: false`, plus de
  transform `strip-dsfr-editor-source` dans Eleventy. Un seul pipeline de
  rendu : markdown-it + markdown-it-dsfr au build.
- Le bundle admin n'embarque **plus BlockNote / react-dsfr / React** : seul le
  CSS DSFR (`@gouvfr/dsfr`) est importé, pour que le contenu de l'éditeur
  hérite des styles DSFR. `packages/dsfr-editor` reste dans le dépôt (hors
  bundle) pour la PR upstream prévue (cf. `docs/vendoring-dsfr-editor.md`).
- Les 20 pages existantes ont été migrées vers le markdown pur par
  `scripts/migrate-dsfr-editor-source-to-markdown.mjs` (one-shot, rejouable).

## Conséquences

- Code custom d'édition : ~200 lignes (`admin-src/editor-components.ts` +
  tests), au lieu du field type + glue double React + `serialize.ts`.
- Les fichiers `content/**` sont du markdown lisible, diffable, éditable aussi
  en mode `raw` ou directement sur GitHub.
- Dans l'éditeur, un composant s'affiche comme une **boîte de champs
  dépliable** (titre + contenu), pas comme l'accordéon DSFR rendu. Si le rendu
  DSFR inline dans l'éditeur devient un besoin bloquant, la surface du fork est
  minime (`custom-node.js` `createDOM()`, ~50 lignes) — mais Sveltia release
  quasi quotidiennement : préférer une **PR upstream** plutôt qu'un fork.
- Limitation héritée de markdown-it-container : pas de conteneur de même
  marqueur imbriqué (`???` dans `???`, `:::` dans `:::`).

## Alternatives écartées

- **Fork de Sveltia** pour rendre les composants DSFR inline dans l'éditeur :
  surface petite mais coût de maintenance élevé (rebase fréquent) → PR upstream
  à la place. Voir `plans/edition-in-situ-sveltia-md-lisible.md` (worktree
  local) pour l'analyse complète.
- **Rester sur BlockNote + stockage markdown** : `blocksToMarkdownLossy` /
  `tryParseMarkdownToBlocks` existent (0.54) mais l'export est lossy et passe
  par le HTML — les blocs custom DSFR n'y auraient pas de syntaxe propre.
- **Shortcodes Hugo `{{< … >}}`** (style Decap classique) : lisibles mais pas
  de rendu natif dans Eleventy (il faudrait un plugin) → les conteneurs `:::`
  déjà câblés gagnent.
- **Macros Nunjucks `{{ component("tile", …) }}`** : déjà utilisées pour la
  home (tuiles sans contenu imbriqué) ; verbeuses pour du contenu imbriqué.
