import type { JSONContent } from '@tiptap/core';
import { v4 as uuidv4 } from 'uuid';
import type { RemapOptions, RemapResult } from './types';

/**
 * Generate a short random namespace prefix for snippet insertion.
 * Format: "sn_" + 6 alphanumeric chars (~2.2 billion combinations).
 */
export function generateSnippetNamespace(): string {
  return `sn_${Math.random().toString(36).substring(2, 8)}`;
}

/**
 * Collect all variable names referenced anywhere in a JSONContent tree.
 *
 * Handles every variable context in the Maily editor:
 * - Inline variable node (attrs.id)
 * - Button text variable (attrs.text when isTextVariable)
 * - Button URL variable (attrs.url when isUrlVariable)
 * - Image src variable (attrs.src when isSrcVariable)
 * - Image external link variable (attrs.externalLink when isExternalLinkVariable)
 * - Logo src variable (attrs.src when isSrcVariable)
 * - Inline image src variable (attrs.src when isSrcVariable)
 * - Inline image external link variable (attrs.externalLink when isExternalLinkVariable)
 * - Link mark href variable (mark.attrs.href when isUrlVariable)
 * - Repeat each key (attrs.each)
 * - Show-if key (attrs.showIfKey on any node type)
 */
export function collectVariableNames(content: JSONContent): Set<string> {
  const names = new Set<string>();

  function walk(node: JSONContent) {
    const { type, attrs, marks, content: children } = node;

    // 1. Inline variable node
    if (type === 'variable' && attrs?.id) {
      names.add(attrs.id);
    }

    // 2-3. Button text/URL variables
    if (type === 'button') {
      if (attrs?.isTextVariable && attrs?.text) {
        names.add(attrs.text);
      }
      if (attrs?.isUrlVariable && attrs?.url) {
        names.add(attrs.url);
      }
    }

    // 4-5. Image src/externalLink variables
    if (type === 'image') {
      if (attrs?.isSrcVariable && attrs?.src) {
        names.add(attrs.src);
      }
      if (attrs?.isExternalLinkVariable && attrs?.externalLink) {
        names.add(attrs.externalLink);
      }
    }

    // 6. Logo src variable
    if (type === 'logo') {
      if (attrs?.isSrcVariable && attrs?.src) {
        names.add(attrs.src);
      }
    }

    // 7-8. Inline image src/externalLink variables
    if (type === 'inlineImage') {
      if (attrs?.isSrcVariable && attrs?.src) {
        names.add(attrs.src);
      }
      if (attrs?.isExternalLinkVariable && attrs?.externalLink) {
        names.add(attrs.externalLink);
      }
    }

    // 9. Link mark href variable
    if (marks) {
      for (const mark of marks) {
        if (mark.type === 'link' && mark.attrs?.isUrlVariable && mark.attrs?.href) {
          names.add(mark.attrs.href);
        }
      }
    }

    // 10. Repeat each key
    if (type === 'repeat' && attrs?.each) {
      names.add(attrs.each);
    }

    // 11. showIfKey (on any node type: section, repeat, columns, column,
    //     button, image, logo, spacer, paragraph, heading, htmlCodeBlock)
    if (
      attrs?.showIfKey &&
      typeof attrs.showIfKey === 'string' &&
      attrs.showIfKey !== ''
    ) {
      names.add(attrs.showIfKey);
    }

    // Recurse into children
    if (children) {
      for (const child of children) {
        walk(child);
      }
    }
  }

  walk(content);
  return names;
}

/**
 * Build a consistent mapping from original variable names to namespaced names.
 *
 * If `existingVariableNames` is provided, only names that conflict
 * with existing template variables are remapped. Otherwise, all
 * variable references are namespaced.
 */
export function buildRemapMap(
  variableNames: Set<string>,
  options: RemapOptions
): Map<string, string> {
  const map = new Map<string, string>();
  const { namespace, existingVariableNames } = options;

  for (const name of variableNames) {
    if (existingVariableNames && !existingVariableNames.has(name)) {
      // No conflict — skip remapping
      continue;
    }
    map.set(name, `${namespace}__${name}`);
  }

  return map;
}

/**
 * Apply a variable remapping and column ID regeneration to a JSONContent tree.
 * Returns a deep-cloned tree with all references remapped.
 */
export function applyRemap(
  content: JSONContent,
  variableMap: Map<string, string>
): { content: JSONContent; regeneratedColumnIds: Set<string> } {
  const regeneratedColumnIds = new Set<string>();

  function remap(value: string): string {
    return variableMap.get(value) ?? value;
  }

  function walk(node: JSONContent): JSONContent {
    const cloned: JSONContent = { ...node };

    if (cloned.attrs) {
      cloned.attrs = { ...cloned.attrs };
      const { type, attrs } = cloned;

      // Variable node
      if (type === 'variable' && attrs.id) {
        attrs.id = remap(attrs.id);
      }

      // Button
      if (type === 'button') {
        if (attrs.isTextVariable && attrs.text) {
          attrs.text = remap(attrs.text);
        }
        if (attrs.isUrlVariable && attrs.url) {
          attrs.url = remap(attrs.url);
        }
      }

      // Image
      if (type === 'image') {
        if (attrs.isSrcVariable && attrs.src) {
          attrs.src = remap(attrs.src);
        }
        if (attrs.isExternalLinkVariable && attrs.externalLink) {
          attrs.externalLink = remap(attrs.externalLink);
        }
      }

      // Logo
      if (type === 'logo') {
        if (attrs.isSrcVariable && attrs.src) {
          attrs.src = remap(attrs.src);
        }
      }

      // Inline image
      if (type === 'inlineImage') {
        if (attrs.isSrcVariable && attrs.src) {
          attrs.src = remap(attrs.src);
        }
        if (attrs.isExternalLinkVariable && attrs.externalLink) {
          attrs.externalLink = remap(attrs.externalLink);
        }
      }

      // Repeat each
      if (type === 'repeat' && attrs.each) {
        attrs.each = remap(attrs.each);
      }

      // showIfKey (any node type)
      if (
        attrs.showIfKey &&
        typeof attrs.showIfKey === 'string' &&
        attrs.showIfKey !== ''
      ) {
        attrs.showIfKey = remap(attrs.showIfKey);
      }

      // Column IDs: always regenerate with fresh UUIDs
      if (type === 'column' && attrs.columnId) {
        const oldId = attrs.columnId;
        attrs.columnId = uuidv4();
        regeneratedColumnIds.add(oldId);
      }
      if (type === 'columns' && attrs.columnId) {
        const oldId = attrs.columnId;
        attrs.columnId = uuidv4();
        regeneratedColumnIds.add(oldId);
      }
    }

    // Remap link marks (href variable)
    if (cloned.marks) {
      cloned.marks = cloned.marks.map((mark) => {
        if (mark.type === 'link' && mark.attrs?.isUrlVariable && mark.attrs?.href) {
          return {
            ...mark,
            attrs: {
              ...mark.attrs,
              href: variableMap.get(mark.attrs.href) ?? mark.attrs.href,
            },
          };
        }
        return mark;
      });
    }

    // Recurse children
    if (cloned.content) {
      cloned.content = cloned.content.map(walk);
    }

    return cloned;
  }

  return { content: walk(content), regeneratedColumnIds };
}

/**
 * Main entry point: remap a snippet's content for insertion into a template.
 *
 * 1. Collects all variable names in the snippet
 * 2. Builds a remap table (optionally skipping non-conflicting names)
 * 3. Deep-clones the tree and applies the remap
 *
 * @param content The snippet's JSONContent to remap
 * @param options RemapOptions with namespace and optional existing names
 * @returns RemapResult with remapped content and mapping metadata
 */
export function remapSnippet(
  content: JSONContent,
  options: RemapOptions
): RemapResult {
  const variableNames = collectVariableNames(content);
  const variableMap = buildRemapMap(variableNames, options);
  const { content: remapped, regeneratedColumnIds } = applyRemap(
    content,
    variableMap
  );

  return {
    content: remapped,
    variableMap,
    regeneratedColumnIds,
  };
}

/**
 * Collect all existing variable names from the editor's current document.
 * Convenience alias for `collectVariableNames`.
 */
export function collectEditorVariableNames(
  editorJson: JSONContent
): Set<string> {
  return collectVariableNames(editorJson);
}
