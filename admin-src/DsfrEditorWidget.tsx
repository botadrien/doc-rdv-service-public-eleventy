/*
 * Field type custom Sveltia `dsfr-editor`.
 *
 * Le contrôle est rendu par le React embarqué de Sveltia (`CMS.React`) : aucun
 * hook n'est appelé ici. L'éditeur (`dsfr-editor` + BlockNote + react-dsfr, qui
 * utilisent notre propre copie de React) est monté dans un root React dédié,
 * isolé dans le div du contrôle — les deux React ne se mélangent pas.
 *
 * Le corps de fichier est sérialisé en « source JSON + HTML compilé »
 * (voir serialize.ts).
 *
 * cf. docs/cms-architecture.md et docs/adr/0003-sveltia-plutot-que-decap.md
 */
import { createElement, useCallback, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  DsfrEditor,
  useDsfrEditor,
  renderPublishedHtml,
  type DsfrPartialBlock,
} from "dsfr-editor";
import "dsfr-editor/style.css";

import { buildBody, injectHeadingIds, parseBody } from "./serialize";

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Sous-arbre rendu dans notre React : l'éditeur WYSIWYG + la sérialisation. */
function DsfrEditorApp(props: { doc: DsfrPartialBlock[]; onChange: (body: string) => void }) {
  const { doc, onChange } = props;

  // `initialContent` n'est lu qu'au montage — on fige la valeur d'entrée.
  const editor = useDsfrEditor({ initialContent: doc });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const serialize = useCallback(() => {
    let html = "";
    try {
      html = renderPublishedHtml(editor, editor.document, { wrapInContainer: false });
      html = injectHeadingIds(html);
    } catch (err) {
      console.error("[dsfr-editor] renderPublishedHtml a levé :", err);
    }
    return buildBody(editor.document, html);
  }, [editor]);

  const handleChange = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange(serialize()), 300);
  }, [onChange, serialize]);

  return <DsfrEditor editor={editor} onChange={handleChange} />;
}

const roots = new WeakMap<HTMLDivElement, Root>();

export function DsfrEditorControl(props: any) {
  const { value, onChange, forID, classNameWrapper } = props;

  // Appelé par le React de Sveltia : on monte l'éditeur une seule fois par élément.
  const mount = (el: HTMLDivElement | null) => {
    if (!el || roots.has(el)) return;
    const root = createRoot(el);
    roots.set(el, root);
    const { doc } = parseBody(typeof value === "string" ? value : "");
    root.render(createElement(DsfrEditorApp, { doc, onChange: (body: string) => onChange(body) }));
    return () => {
      roots.delete(el);
      root.unmount();
    };
  };

  return createElement("div", { ref: mount, id: forID, className: classNameWrapper });
}

// Pas de composant d'aperçu : l'éditeur WYSIWYG DSFR EST l'aperçu (le volet de
// droite est désactivé globalement, `editor: { preview: false, second_pane: false }`).
