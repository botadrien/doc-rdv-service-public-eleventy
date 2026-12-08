module.exports = {
    lang: 'fr',
    // « Mis à jour le… » : date du dernier commit Git touchant la page
    // (stable quel que soit le checkout, contrairement au mtime du fichier).
    date: 'git Last Modified',
    // Site monolingue servi à la racine : `slugOverride` produit /mon-slug/
    // (sans préfixe de langue).
    permalink: function (data) {
        if (data.slugOverride) {
            return `/${this.slugify(data.slugOverride)}/`;
        }
    }
    // NB : plus de `templateEngineOverride` depuis l'ADR 0004 — toutes les pages
    // sont du markdown (conteneurs `:::` rendus par markdown-it-dsfr) ; la home
    // garde ses macros `{{ component() }}` via markdownTemplateEngine: "njk".
    // Ne PAS poser de clé ici en eleventyComputed : en Eleventy 2.x une fonction
    // pose toujours la clé.
};
