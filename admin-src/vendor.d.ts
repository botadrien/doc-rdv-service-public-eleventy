// Déclaration du paquet local (workspace) sans types embarqués.
declare module "markdown-it-dsfr" {
  import type MarkdownIt from "markdown-it";
  const markdownItDsfr: (
    md: MarkdownIt,
    options?: { slugify?: (str: string) => string },
  ) => MarkdownIt;
  export default markdownItDsfr;
}
