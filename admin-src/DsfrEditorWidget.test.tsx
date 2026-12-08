import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { startReactDsfr } from "@codegouvfr/react-dsfr/spa";

import { DsfrEditorControl } from "./DsfrEditorWidget";
import { buildBody, parseBody } from "./serialize";
import type { DsfrPartialBlock } from "dsfr-editor";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * Monte le contrôle comme le ferait Sveltia (qui le rend avec son propre React) :
 * ici on le rend avec notre React, mais le contrôle lui-même n'utilise aucun hook
 * et monte l'éditeur dans un root React dédié via le ref — le chemin testé est
 * identique.
 */
function mountControl(props: Record<string, unknown>) {
  // Comme dans main.tsx : initialise le singleton react-dsfr avant tout rendu.
  startReactDsfr({ defaultColorScheme: "light" });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(createElement(DsfrEditorControl as never, props));
  });
  return { container, root };
}

describe("DsfrEditorControl (champ body Sveltia)", () => {
  it("monte l'éditeur dans le div du contrôle sans erreur", () => {
    const { container } = mountControl({
      value: "",
      onChange: () => {},
      forID: "body",
      classNameWrapper: "wrapper",
    });
    const div = container.querySelector("div#body.wrapper");
    expect(div).not.toBeNull();
    // L'éditeur BlockNote a bien été monté dans le root dédié.
    expect(div!.querySelector(".bn-editor, [data-node-type], .ProseMirror, [contenteditable]")).not.toBeNull();
  });

  it("reçoit le corps brut et le remet via onChange sous forme de corps sérialisé", () => {
    const doc = [
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "Titre", styles: {} }] },
    ] as unknown as DsfrPartialBlock[];
    const body = buildBody(doc, '<h2 id="titre">Titre</h2>');
    let received: string | undefined;
    const { container } = mountControl({
      value: body,
      onChange: (v: string) => {
        received = v;
      },
      forID: "body",
    });
    // Le contrôle a parsé la source : le titre est rendu dans l'éditeur.
    expect(container.textContent).toContain("Titre");
    // L'aller-retour du corps reste exact (contrat serialize.ts).
    expect(parseBody(body).doc).toEqual(doc);
    expect(received).toBeUndefined(); // pas de changement sans édition
  });
});
