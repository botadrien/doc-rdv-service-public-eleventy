/*
 * Tests des composants DSFR de l'éditeur richtext Sveltia.
 *
 * Deux garanties :
 *   1. Aller-retour : `toBlock(props)` produit du markdown que `pattern` +
 *      `fromBlock` relisent en props identiques.
 *   2. Le markdown produit est rendu par `markdown-it-dsfr` (le même plugin
 *      qu'Eleventy au build) en HTML DSFR attendu — le stockage reste du
 *      markdown lisible, rendu par le pipeline 11ty existant.
 *
 * Les context / it sont en français (convention du dépôt).
 */
import { describe, it, expect } from "vitest";
import MarkdownIt from "markdown-it";
import markdownItDsfr from "markdown-it-dsfr";

import { DSFR_EDITOR_COMPONENTS } from "./editor-components";

const md = new MarkdownIt({ html: true }).use(markdownItDsfr);

const byId = (id: string) => {
  const def = DSFR_EDITOR_COMPONENTS.find((d) => d.id === id);
  if (!def) throw new Error(`composant inconnu : ${id}`);
  return def;
};

/** Vrai si `doc` (markdown complet) contient le bloc en position 0. */
function matchAtStart(def: (typeof DSFR_EDITOR_COMPONENTS)[number], doc: string) {
  const match = def.pattern.exec(doc);
  return match && match.index === 0 ? match : null;
}

describe("composants DSFR de l'éditeur richtext", () => {
  it("expose les 5 composants attendus", () => {
    expect(DSFR_EDITOR_COMPONENTS.map((d) => d.id).sort()).toEqual([
      "accordion",
      "alert",
      "callout",
      "highlight",
      "quote",
    ]);
  });

  describe("aller-retour toBlock -> pattern -> fromBlock", () => {
    const cas = [
      {
        id: "accordion",
        props: { title: "Comment recevoir des alertes ?", content: "Un **premier** paragraphe.\n\nUn second avec [un lien](https://example.fr)." },
      },
      {
        id: "accordion",
        props: { title: "Section vide", content: "" },
      },
      {
        id: "callout",
        props: { title: "À noter", content: "Contenu de l'encadré." },
      },
      {
        id: "callout",
        props: { title: "", content: "Encadré sans titre." },
      },
      {
        id: "alert",
        props: { severity: "warning", title: "Attention", content: "Risque de doublon." },
      },
      {
        id: "alert",
        props: { severity: "success", title: "", content: "Enregistré." },
      },
      {
        id: "highlight",
        props: { content: "Chiffre clé : **42 %**." },
      },
      {
        id: "quote",
        props: { image: "/img/placeholder.1x1.png", content: "« Une citation. »" },
      },
      {
        id: "quote",
        props: { image: "", content: "« Citation sans image. »" },
      },
    ];

    for (const { id, props } of cas) {
      it(`${id} ${JSON.stringify(props).slice(0, 60)}`, () => {
        const def = byId(id);
        const doc = `${def.toBlock(props)}\n\nParagraphe suivant.`;
        const match = matchAtStart(def, doc);
        expect(match, "le pattern doit matcher le bloc en position 0").not.toBeNull();
        const back = def.fromBlock(match!);
        expect(back.title ?? "").toBe(props.title ?? "");
        expect(back.severity ?? "info").toBe(props.severity ?? "info");
        expect(back.image ?? "").toBe(props.image ?? "");
        expect((back.content ?? "").replace(/\n+$/, "")).toBe(
          String(props.content ?? "").replace(/\n+$/, ""),
        );
      });
    }

    it("toBlock appelé avec un objet vide ne lève pas (insertion d'un nouveau bloc)", () => {
      for (const def of DSFR_EDITOR_COMPONENTS) {
        expect(() => def.toBlock({})).not.toThrow();
        expect(typeof def.toBlock({})).toBe("string");
      }
    });
  });

  describe("rendu markdown-it-dsfr du markdown produit (pipeline 11ty)", () => {
    it("accordéon -> section.fr-accordion avec titre", () => {
      const html = md.render(byId("accordion").toBlock({ title: "Mon titre", content: " Corps. " }));
      expect(html).toContain('<section class="fr-accordion">');
      expect(html).toContain("fr-accordion__btn");
      expect(html).toContain("Mon titre");
      expect(html).toContain("fr-collapse");
    });

    it("callout -> div.fr-callout avec titre", () => {
      const html = md.render(byId("callout").toBlock({ title: "À noter", content: "Texte." }));
      expect(html).toContain('<div class="fr-callout">');
      expect(html).toMatch(/fr-callout__title">\s*À noter/);
    });

    it("alerte -> div.fr-alert--warning avec titre", () => {
      const html = md.render(
        byId("alert").toBlock({ severity: "warning", title: "Attention", content: "Texte." }),
      );
      expect(html).toContain("fr-alert fr-alert--warning");
      expect(html).toMatch(/fr-alert__title">\s*Attention/);
    });

    it("alerte sans titre -> variante compacte fr-alert--sm", () => {
      const html = md.render(byId("alert").toBlock({ severity: "info", title: "", content: "Texte." }));
      expect(html).toContain("fr-alert--info");
      expect(html).toContain("fr-alert--sm");
    });

    it("highlight -> div.fr-highlight", () => {
      const html = md.render(byId("highlight").toBlock({ content: "42 %" }));
      expect(html).toContain('<div class="fr-highlight">');
      expect(html).toContain("42 %");
    });

    it("quote avec image -> figure.fr-quote + figcaption", () => {
      const html = md.render(
        byId("quote").toBlock({ image: "/img/x.png", content: "« C »." }),
      );
      expect(html).toContain('figure class="fr-quote');
      expect(html).toContain("/img/x.png");
      expect(html).toContain("fr-quote__image");
    });
  });

  describe("le pattern ne mange pas le paragraphe suivant", () => {
    it("un texte après le bloc reste hors du match", () => {
      const def = byId("accordion");
      const doc = `${def.toBlock({ title: "T", content: "C" })}\n\nParagraphe suivant.`;
      const match = matchAtStart(def, doc);
      expect(match![0]).not.toContain("Paragraphe suivant");
      expect(match![0].endsWith("???")).toBe(true);
    });
  });
});
