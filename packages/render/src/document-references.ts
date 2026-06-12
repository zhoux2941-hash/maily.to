import type { JSONContent } from '@tiptap/core';
import type { PayloadSchema, PayloadSchemaField } from './payload-schema';

// ────────────────────────────────────────────────────────────────
// Document Reference Types
// ────────────────────────────────────────────────────────────────

export type DocumentReference =
  | { kind: 'variable'; name: string; fallback?: string; nodeType: string }
  | { kind: 'each'; name: string; nodeType: 'repeat' }
  | { kind: 'showIf'; name: string; nodeType: string }
  | { kind: 'urlVariable'; name: string; nodeType: string }
  | { kind: 'textVariable'; name: string; nodeType: string }
  | { kind: 'srcVariable'; name: string; nodeType: string };

// ────────────────────────────────────────────────────────────────
// Reference Collection
// ────────────────────────────────────────────────────────────────

/**
 * Walks the entire TipTap JSONContent tree and collects all variable
 * references. Covers every pattern the renderer resolves:
 *
 * | Pattern                    | Node/Mark      | Attr                          |
 * |----------------------------|----------------|-------------------------------|
 * | Inline variable            | variable       | attrs.id                      |
 * | Repeat each                | repeat         | attrs.each                    |
 * | Conditional visibility     | *              | attrs.showIfKey               |
 * | Button URL variable        | button         | attrs.url + isUrlVariable     |
 * | Button text variable       | button         | attrs.text + isTextVariable   |
 * | Image src variable         | image          | attrs.src + isSrcVariable     |
 * | Image ext link variable    | image          | attrs.externalLink + isELV    |
 * | Logo src variable          | logo           | attrs.src + isSrcVariable     |
 * | Inline image src variable  | inlineImage    | attrs.src + isSrcVariable     |
 * | Inline image ext link var  | inlineImage    | attrs.externalLink + isELV    |
 * | Link URL variable          | link (mark)    | attrs.href + isUrlVariable    |
 */
export function collectDocumentReferences(
  content: JSONContent
): DocumentReference[] {
  const refs: DocumentReference[] = [];
  const seen = new Set<string>();

  function addRef(ref: DocumentReference) {
    const key = `${ref.kind}:${ref.name}`;
    if (!seen.has(key)) {
      seen.add(key);
      refs.push(ref);
    }
  }

  function walk(node: JSONContent) {
    if (!node) return;
    const { type, attrs, marks, content: children } = node;

    // Inline variable: { type: "variable", attrs: { id: "name", fallback: "..." } }
    if (type === 'variable' && attrs?.id) {
      addRef({
        kind: 'variable',
        name: attrs.id as string,
        fallback: attrs.fallback as string | undefined,
        nodeType: 'variable',
      });
    }

    // Repeat each: { type: "repeat", attrs: { each: "items" } }
    if (type === 'repeat' && attrs?.each) {
      addRef({
        kind: 'each',
        name: attrs.each as string,
        nodeType: 'repeat',
      });
    }

    // showIfKey: on any node that supports it
    // (spacer, image, button, section, paragraph, heading, repeat, columns, logo, htmlCodeBlock)
    if (attrs?.showIfKey) {
      addRef({
        kind: 'showIf',
        name: attrs.showIfKey as string,
        nodeType: type || 'unknown',
      });
    }

    // Button: isUrlVariable, isTextVariable
    if (type === 'button') {
      if (attrs?.isUrlVariable && attrs?.url) {
        addRef({
          kind: 'urlVariable',
          name: attrs.url as string,
          nodeType: 'button',
        });
      }
      if (attrs?.isTextVariable && attrs?.text) {
        addRef({
          kind: 'textVariable',
          name: attrs.text as string,
          nodeType: 'button',
        });
      }
    }

    // Image: isSrcVariable, isExternalLinkVariable
    if (type === 'image') {
      if (attrs?.isSrcVariable && attrs?.src) {
        addRef({
          kind: 'srcVariable',
          name: attrs.src as string,
          nodeType: 'image',
        });
      }
      if (attrs?.isExternalLinkVariable && attrs?.externalLink) {
        addRef({
          kind: 'urlVariable',
          name: attrs.externalLink as string,
          nodeType: 'image',
        });
      }
    }

    // Logo: isSrcVariable
    if (type === 'logo') {
      if (attrs?.isSrcVariable && attrs?.src) {
        addRef({
          kind: 'srcVariable',
          name: attrs.src as string,
          nodeType: 'logo',
        });
      }
    }

    // Inline image: isSrcVariable, isExternalLinkVariable
    if (type === 'inlineImage') {
      if (attrs?.isSrcVariable && attrs?.src) {
        addRef({
          kind: 'srcVariable',
          name: attrs.src as string,
          nodeType: 'inlineImage',
        });
      }
      if (attrs?.isExternalLinkVariable && attrs?.externalLink) {
        addRef({
          kind: 'urlVariable',
          name: attrs.externalLink as string,
          nodeType: 'inlineImage',
        });
      }
    }

    // Link mark: isUrlVariable
    if (marks) {
      for (const mark of marks) {
        if (
          mark.type === 'link' &&
          mark.attrs?.isUrlVariable &&
          mark.attrs?.href
        ) {
          // The renderer strips protocol before lookup, so we store without it
          const name = (mark.attrs.href as string).replace(/^https?:\/\//, '');
          addRef({
            kind: 'urlVariable',
            name,
            nodeType: 'link',
          });
        }
      }
    }

    // Recurse into children
    if (children) {
      for (const child of children) {
        walk(child);
      }
    }
  }

  if (content.content) {
    for (const node of content.content) {
      walk(node);
    }
  }

  return refs;
}

// ────────────────────────────────────────────────────────────────
// Schema ↔ Document Diff
// ────────────────────────────────────────────────────────────────

/**
 * Compares document references against a payload schema.
 * Returns:
 *  - unreferenced: variables used in the document that have no schema field
 *  - unused: schema fields not referenced anywhere in the document
 */
export function diffSchemaAndDocument(
  schema: PayloadSchema,
  references: DocumentReference[]
): {
  unreferenced: DocumentReference[];
  unused: PayloadSchemaField[];
} {
  const schemaFieldNames = new Set(schema.fields.map((f) => f.name));
  const docFieldNames = new Set(references.map((r) => r.name));

  return {
    unreferenced: references.filter((r) => !schemaFieldNames.has(r.name)),
    unused: schema.fields.filter((f) => !docFieldNames.has(f.name)),
  };
}
