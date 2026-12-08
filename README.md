# Aide de RDV Service Public

Site de documentation / centre d'aide de [RDV Service Public](https://www.rdv-service-public.fr/),
généré avec [Eleventy](https://www.11ty.dev/) et le
[Système de Design de l'État (DSFR)](https://www.systeme-de-design.gouv.fr/), à partir du
gabarit [`codegouvfr/eleventy-dsfr`](https://github.com/codegouvfr/eleventy-dsfr).

Il remplace l'ancien site GitBook <https://aide.rdv-service-public.fr/>
(source : [`rdv-solidarites/rdv-service-public-gitbook`](https://github.com/rdv-solidarites/rdv-service-public-gitbook)).

![Page d'accueil du site](docs/screenshots/accueil.png)

## Développement

Prérequis : Node.js ≥ 18.

```bash
npm ci             # installe les dépendances
npm start          # serveur de dev sur http://localhost:8080
npm run build      # build de production dans _site/ (+ index de recherche Pagefind)
npm test           # markdown-it-dsfr + composants DSFR de l'éditeur (aller-retour md) + typecheck
```

Le site est **monolingue (français)** et servi à la racine (pas de préfixe `/fr/`).

## Édition du contenu (Sveltia CMS, richtext natif + markdown)

Interface d'édition : `/admin/` — coquille **Sveltia CMS** (`@sveltia/cms`, ADR
[`0003`](docs/adr/0003-sveltia-plutot-que-decap.md)). Le corps des pages est édité
avec le **widget `markdown` natif de Sveltia** : un éditeur WYSIWYG (Lexical)
plein écran, sans volet d'aperçu (`editor: { preview: false, second_pane: false }`),
mode « raw » (source markdown) disponible. Les composants DSFR (accordéon,
encadré, alerte, mise en relief, citation) sont des editor components
(`CMS.registerEditorComponent`, [`admin-src/editor-components.ts`](admin-src/editor-components.ts),
ADR [`0004`](docs/adr/0004-richtext-natif-composants-md.md)) stockés en
**markdown pur** (conteneurs `???` / `:::` rendus au build par Eleventy).
Le bundle est construit par Vite depuis [`admin-src/`](admin-src/).

Architecture et format de stockage : [`docs/cms-architecture.md`](docs/cms-architecture.md).

- **En local** :
  ```bash
  npm run admin:dev            # Vite, http://localhost:5173
  ```
  puis « Work with Local Repository » dans l'UI (File System Access — navigateur
  Chromium ; aucun proxy à lancer).
- **En production** : **« Sign in with GitHub »**, via le worker Cloudflare
  [`sveltia-cms-auth-rdvsp`](https://github.com/botadrien/sveltia-cms-auth-rdvsp)
  (chemin « Sveltia CMS Authenticator », supporté nativement via `base_url`).
  Le compte doit avoir un **accès write** au dépôt. Mise en place (GitHub App
  limitée à ce dépôt) : [`docs/cms-auth-github-app.md`](docs/cms-auth-github-app.md).

Le contenu vit dans `content/<section>/<page>/index.md` (**markdown pur**,
conteneurs DSFR `???` / `:::`) ; les images sont co-localisées dans
`content/<section>/<page>/assets/`.

## Déploiement

Automatique via GitHub Actions (`.github/workflows/deploy.yml`) sur chaque push `main`,
vers **GitHub Pages** : <https://botadrien.github.io/doc-rdv-service-public-eleventy/>

Build avec `--pathprefix=/doc-rdv-service-public-eleventy/` (sous-chemin GitHub Pages).

### Cutover vers `aide.rdv-service-public.fr` (plus tard)

1. Ajouter `public/CNAME` contenant `aide.rdv-service-public.fr`.
2. Retirer `--pathprefix` du build (`package.json` + workflow).
3. Mettre à jour `_data/metadata.js` (`url`).
4. Configurer le DNS : `aide` → `CNAME` vers `botadrien.github.io`.
5. Mettre en place les redirections depuis les anciennes URL GitBook si nécessaire.

## Feuille de route

- [ ] auth CMS : passer d'une OAuth App à une **GitHub App** limitée à ce dépôt
      — procédure dans [`docs/cms-auth-github-app.md`](docs/cms-auth-github-app.md)
      (étapes GitHub + Cloudflare à exécuter à la main ; le code est prêt)
- [x] coquille CMS : Decap → **Sveltia CMS** (ADR
      [`0003`](docs/adr/0003-sveltia-plutot-que-decap.md), 8 déc. 2026) — le
      contournement npm Decap (`overrides` + `legacy-peer-deps` + `decap-server`)
      est supprimé
- [x] édition du corps : field type BlockNote (`dsfr-editor`) → **widget richtext
      natif + composants `registerEditorComponent`, stockage markdown pur** (ADR
      [`0004`](docs/adr/0004-richtext-natif-composants-md.md), 8 déc. 2026) —
      plus de double React dans le bundle admin
- [ ] PR upstream à [`dsfr-editor`](https://github.com/botadrientronics/dsfr-editor)
      (fixes `cleanup()`, option `headingIds`) — paquet conservé hors bundle, cf.
      [`docs/vendoring-dsfr-editor.md`](docs/vendoring-dsfr-editor.md)
- [x] corriger l'affichage des images — toutes servies depuis `content/.../assets/`

### Mutualiser les outils DSFR

`packages/markdown-it-dsfr` (conteneurs Markdown DSFR) est isolé en paquet local,
non publié. `packages/dsfr-editor` est vendoré (git subtree). Détails et suite
éventuelle : [`docs/mutualisation-outils-dsfr.md`](docs/mutualisation-outils-dsfr.md).

### Cutover DNS

Voir la section **Déploiement › Cutover** ci-dessus.

## Licence

Code sous licence MIT, contenu éditorial sous licence Étalab 2.0 — voir [`LICENSE.md`](./LICENSE.md).
