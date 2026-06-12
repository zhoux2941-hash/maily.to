import type { JSONContent } from '@tiptap/core';
import type { VariableReference } from './types';

/**
 * Node types that support `showIfKey` for conditional display.
 * Must match every node extension that declares a `showIfKey` attribute.
 */
const SHOW_IF_KEY_NODES = new Set([
  'section',
  'repeat',
  'columns',
  'button',
  'image',
  'logo',
  'spacer',
  'heading',
  'paragraph',
  'htmlCodeBlock',
]);

/**
 * Walk editor JSON and extract every variable reference.
 */
export function extractVariables(content: JSONContent): VariableReference[] {
  const references: VariableReference[] = [];
  walkNode(content, references, false, undefined);
  return references;
}

/**
 * Extract de-duplicated variable names from editor JSON.
 */
export function extractVariableNames(content: JSONContent): string[] {
  return getUniqueVariableNames(extractVariables(content));
}

/**
 * De-duplicate variable names from a list of references.
 */
export function getUniqueVariableNames(
  references: VariableReference[]
): string[] {
  return [...new Set(references.map((ref) => ref.name))];
}

// ---------------------------------------------------------------------------
// Internal tree walker
// ---------------------------------------------------------------------------

function walkNode(
  node: JSONContent,
  references: VariableReference[],
  isInsideRepeat: boolean,
  repeatEach: string | undefined
): void {
  const { type, attrs, content, marks } = node;

  // 1. Variable node — attrs.id
  if (type === 'variable' && attrs?.id) {
    references.push({
      name: attrs.id,
      nodeType: 'variable',
      attributePath: 'attrs.id',
      isInsideRepeat,
      repeatEach,
    });
  }

  // 2. Repeat — attrs.each
  if (type === 'repeat' && attrs?.each) {
    references.push({
      name: attrs.each,
      nodeType: 'repeat',
      attributePath: 'attrs.each',
      isInsideRepeat: false,
      repeatEach: undefined,
    });
  }

  // 3. showIfKey on any supporting node type
  if (type && SHOW_IF_KEY_NODES.has(type) && attrs?.showIfKey) {
    references.push({
      name: attrs.showIfKey,
      nodeType: type,
      attributePath: 'attrs.showIfKey',
      isInsideRepeat,
      repeatEach,
    });
  }

  // 4. Button text / url variables
  if (type === 'button') {
    if (attrs?.isTextVariable && attrs?.text) {
      references.push({
        name: attrs.text,
        nodeType: 'button',
        attributePath: 'attrs.text',
        isInsideRepeat,
        repeatEach,
      });
    }
    if (attrs?.isUrlVariable && attrs?.url) {
      references.push({
        name: attrs.url,
        nodeType: 'button',
        attributePath: 'attrs.url',
        isInsideRepeat,
        repeatEach,
      });
    }
  }

  // 5. Image / logo / inlineImage src and externalLink variables
  if (type === 'image' || type === 'logo' || type === 'inlineImage') {
    if (attrs?.isSrcVariable && attrs?.src) {
      references.push({
        name: attrs.src,
        nodeType: type,
        attributePath: 'attrs.src',
        isInsideRepeat,
        repeatEach,
      });
    }
    if (attrs?.isExternalLinkVariable && attrs?.externalLink) {
      references.push({
        name: attrs.externalLink,
        nodeType: type,
        attributePath: 'attrs.externalLink',
        isInsideRepeat,
        repeatEach,
      });
    }
  }

  // 6. Link marks with variable URLs
  if (marks) {
    for (const mark of marks) {
      if (
        mark.type === 'link' &&
        mark.attrs?.isUrlVariable &&
        mark.attrs?.href
      ) {
        references.push({
          name: mark.attrs.href,
          nodeType: 'link',
          attributePath: 'marks[].attrs.href',
          isInsideRepeat,
          repeatEach,
        });
      }
    }
  }

  // 7. Recurse into children
  if (content) {
    const childIsInsideRepeat = type === 'repeat' ? true : isInsideRepeat;
    const childRepeatEach = type === 'repeat' ? attrs?.each : repeatEach;
    for (const child of content) {
      walkNode(child, references, childIsInsideRepeat, childRepeatEach);
    }
  }
}
