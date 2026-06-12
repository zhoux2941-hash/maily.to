import type { JSONContent } from '@tiptap/core';
import {
  type TemplateError,
  TemplateErrorCode,
  type NodeLocation,
} from '@maily-to/shared';

const KNOWN_NODE_TYPES = new Set([
  'doc',
  'paragraph',
  'heading',
  'footer',
  'blockquote',
  'button',
  'image',
  'logo',
  'spacer',
  'horizontalRule',
  'section',
  'columns',
  'column',
  'repeat',
  'for',
  'htmlCodeBlock',
  'bulletList',
  'orderedList',
  'listItem',
  'linkCard',
  'variable',
  'inlineImage',
  'text',
  'hardBreak',
]);

const KNOWN_MARK_TYPES = new Set([
  'bold',
  'italic',
  'underline',
  'strike',
  'textStyle',
  'link',
  'code',
]);

export interface ValidateOptions {
  /** Variable names available at render time. Enables cross-reference checks. */
  availableVariables?: Set<string>;
}

/**
 * Statically validates a template JSON tree, collecting all errors without
 * throwing. This is a pure O(n) data traversal — no React, no JSX, no
 * react-email involved.
 *
 * @param content - The TipTap JSONContent to validate
 * @param options - Optional validation context
 * @returns Array of TemplateError (empty if valid)
 */
export function validateTemplate(
  content: JSONContent,
  options: ValidateOptions = {}
): TemplateError[] {
  const errors: TemplateError[] = [];
  const { availableVariables } = options;

  function visit(node: JSONContent, path: number[]) {
    const type = node.type || '';
    const nodeId = node.attrs?.nodeId as string | undefined;
    const location: NodeLocation = { nodeId, nodeType: type, path: [...path] };

    // 1. Unknown node type — blocking error
    if (type && !KNOWN_NODE_TYPES.has(type)) {
      errors.push({
        code: TemplateErrorCode.V_UNKNOWN_NODE_TYPE,
        message: `Unknown node type "${type}"`,
        severity: 'error',
        location,
      });
      return; // don't recurse into unknown nodes
    }

    // 2. Unknown mark types
    if (node.marks) {
      for (const mark of node.marks) {
        if (!KNOWN_MARK_TYPES.has(mark.type)) {
          errors.push({
            code: TemplateErrorCode.V_UNKNOWN_NODE_TYPE,
            message: `Unknown mark type "${mark.type}"`,
            severity: 'error',
            location,
          });
        }
      }
    }

    // 3. Repeat node must have `each` attribute
    if (type === 'repeat' || type === 'for') {
      const each = node.attrs?.each;
      if (!each || typeof each !== 'string') {
        errors.push({
          code: TemplateErrorCode.V_INVALID_REPEAT_EACH,
          message: 'Repeat node is missing the "each" attribute',
          severity: 'error',
          location,
        });
      } else if (availableVariables && !availableVariables.has(each)) {
        errors.push({
          code: TemplateErrorCode.V_INVALID_REPEAT_EACH,
          message: `Repeat references variable "${each}" which is not available`,
          severity: 'warning',
          location,
        });
      }
    }

    // 4. Required variable without fallback
    if (type === 'variable') {
      const varId = node.attrs?.id;
      const isRequired = node.attrs?.required !== false;
      const hasFallback = !!node.attrs?.fallback;
      if (isRequired && !hasFallback && varId && availableVariables) {
        if (!availableVariables.has(varId)) {
          errors.push({
            code: TemplateErrorCode.V_REQUIRED_VARIABLE,
            message: `Required variable "${varId}" has no fallback value`,
            severity: 'warning',
            location,
          });
        }
      }
    }

    // 5. Button should have URL
    if (type === 'button' && !node.attrs?.url) {
      errors.push({
        code: TemplateErrorCode.V_MISSING_REQUIRED_ATTR,
        message: 'Button is missing a URL',
        severity: 'warning',
        location,
      });
    }

    // 6. Image should have src
    if (type === 'image' && !node.attrs?.src) {
      errors.push({
        code: TemplateErrorCode.V_MISSING_REQUIRED_ATTR,
        message: 'Image is missing a source URL',
        severity: 'warning',
        location,
      });
    }

    // 7. showIfKey references
    if (node.attrs?.showIfKey && availableVariables) {
      if (!availableVariables.has(node.attrs.showIfKey)) {
        errors.push({
          code: TemplateErrorCode.V_INVALID_ATTR_VALUE,
          message: `showIfKey references unknown variable "${node.attrs.showIfKey}"`,
          severity: 'info',
          location,
        });
      }
    }

    // Recurse into children
    if (node.content) {
      node.content.forEach((child, index) => {
        visit(child, [...path, index]);
      });
    }
  }

  // Root validation
  if (!content || content.type !== 'doc') {
    errors.push({
      code: TemplateErrorCode.V_MALFORMED_JSON,
      message: 'Template root must be a "doc" node',
      severity: 'error',
      location: { nodeType: content?.type || 'unknown', path: [] },
    });
    return errors;
  }

  if (!content.content || content.content.length === 0) {
    errors.push({
      code: TemplateErrorCode.V_EMPTY_CONTENT,
      message: 'Template has no content',
      severity: 'warning',
      location: { nodeType: 'doc', path: [] },
    });
  }

  content.content.forEach((child, index) => visit(child, [index]));
  return errors;
}
