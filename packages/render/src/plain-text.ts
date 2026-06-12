import type { JSONContent } from '@tiptap/core';
import type { Maily, NodeOptions, PlainTextStrategy } from './maily';
import { parse } from 'node-html-parser';

const BLOCK_SEPARATOR = '\n\n';
const LINE_SEPARATOR = '\n';

/**
 * PlainTextRenderer walks the TipTap JSON tree directly and produces
 * plain text output. It handles all three strategies:
 * - `auto`: ignores per-node skipInPlainText / plainTextOverride
 * - `mixed`: respects skipInPlainText / plainTextOverride
 * - `manual`: returns the user-provided plainTextContent string
 */
export class PlainTextRenderer {
  constructor(private readonly maily: Maily) {}

  render(
    content: JSONContent,
    strategy: PlainTextStrategy = 'auto',
    manualContent?: string | null
  ): string {
    if (strategy === 'manual' && manualContent) {
      return manualContent;
    }

    // For manual mode with no content, fall back to auto
    const effectiveStrategy =
      strategy === 'manual' ? 'auto' : strategy;

    const result = this.renderNode(content, effectiveStrategy, {});
    return this.cleanOutput(result);
  }

  private cleanOutput(text: string): string {
    // Remove trailing whitespace on each line, collapse 3+ newlines to 2, trim
    return text
      .split(LINE_SEPARATOR)
      .map((line) => line.trimEnd())
      .join(LINE_SEPARATOR)
      .replace(/\n{3,}/g, BLOCK_SEPARATOR)
      .trim();
  }

  private renderNode(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    const type = node.type || '';

    // shouldShow check applies to all strategies
    if (!this.maily.shouldShow(node, options)) {
      return '';
    }

    // skipInPlainText check only in mixed mode
    if (strategy === 'mixed' && node.attrs?.skipInPlainText) {
      return '';
    }

    // plainTextOverride check only in mixed mode
    if (strategy === 'mixed' && node.attrs?.plainTextOverride) {
      return node.attrs.plainTextOverride as string;
    }

    switch (type) {
      case 'doc':
        return this.doc(node, strategy, options);
      case 'paragraph':
        return this.paragraph(node, strategy, options);
      case 'text':
        return this.text(node, options);
      case 'heading':
        return this.heading(node, strategy, options);
      case 'hardBreak':
        return LINE_SEPARATOR;
      case 'variable':
        return this.variable(node, options);
      case 'button':
        return this.button(node, strategy, options);
      case 'image':
        return this.image(node);
      case 'logo':
        return '';
      case 'spacer':
        return '';
      case 'horizontalRule':
        return '---';
      case 'section':
        return this.section(node, strategy, options);
      case 'columns':
        return this.columns(node, strategy, options);
      case 'column':
        return this.column(node, strategy, options);
      case 'repeat':
      case 'for':
        return this.repeat(node, strategy, options);
      case 'footer':
        return this.paragraph(node, strategy, options);
      case 'blockquote':
        return this.blockquote(node, strategy, options);
      case 'bulletList':
        return this.bulletList(node, strategy, options);
      case 'orderedList':
        return this.orderedList(node, strategy, options);
      case 'listItem':
        return this.listItem(node, strategy, options);
      case 'linkCard':
        return this.linkCard(node);
      case 'htmlCodeBlock':
        return this.htmlCodeBlock(node);
      case 'inlineImage':
        return this.inlineImage(node);
      default:
        // Unknown node types: try to render children if any
        if (node.content) {
          return this.renderChildren(node, strategy, options);
        }
        return '';
    }
  }

  private renderChildren(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    const children = node.content || [];
    return children
      .map((child, index) =>
        this.renderNode(child, strategy, {
          ...options,
          prev: children[index - 1],
          next: children[index + 1],
          parent: node,
        })
      )
      .filter((s) => s !== '')
      .join(BLOCK_SEPARATOR);
  }

  private renderInlineChildren(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    const children = node.content || [];
    return children
      .map((child, index) =>
        this.renderNode(child, strategy, {
          ...options,
          prev: children[index - 1],
          next: children[index + 1],
          parent: node,
        })
      )
      .join('');
  }

  // ---- Block nodes ----

  private doc(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    return this.renderChildren(node, strategy, options);
  }

  private paragraph(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    return this.renderInlineChildren(node, strategy, options);
  }

  private heading(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    const text = this.renderInlineChildren(node, strategy, options);
    return text.toUpperCase();
  }

  private section(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    return this.renderChildren(node, strategy, options);
  }

  private columns(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    return this.renderChildren(node, strategy, options);
  }

  private column(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    return this.renderChildren(node, strategy, options);
  }

  private blockquote(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    const inner = this.renderChildren(node, strategy, options);
    return inner
      .split(LINE_SEPARATOR)
      .map((line) => `> ${line}`)
      .join(LINE_SEPARATOR);
  }

  private bulletList(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    const children = node.content || [];
    return children
      .map((child, index) => {
        const text = this.renderNode(child, strategy, {
          ...options,
          prev: children[index - 1],
          next: children[index + 1],
          parent: node,
        });
        return text ? `• ${text}` : '';
      })
      .filter((s) => s !== '')
      .join(LINE_SEPARATOR);
  }

  private orderedList(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    const children = node.content || [];
    let counter = 1;
    return children
      .map((child, index) => {
        const text = this.renderNode(child, strategy, {
          ...options,
          prev: children[index - 1],
          next: children[index + 1],
          parent: node,
        });
        if (!text) return '';
        return `${counter++}. ${text}`;
      })
      .filter((s) => s !== '')
      .join(LINE_SEPARATOR);
  }

  private listItem(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    // List items contain block children (paragraphs etc.)
    // Join them with spaces for inline display in the list
    const children = node.content || [];
    return children
      .map((child, index) =>
        this.renderNode(child, strategy, {
          ...options,
          prev: children[index - 1],
          next: children[index + 1],
          parent: node,
        })
      )
      .filter((s) => s !== '')
      .join(' ');
  }

  private repeat(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    const { attrs } = node;
    const { each = '' } = attrs || {};

    let { payloadValue } = options;
    payloadValue = typeof payloadValue === 'object' ? payloadValue : {};

    const values =
      this.maily.getPayloadValue(each) ??
      (payloadValue as Record<string, any>)[each] ??
      [];
    if (!Array.isArray(values)) {
      throw new Error(`Payload value for each "${each}" is not an array`);
    }

    return values
      .map((value) => {
        return this.renderChildren(node, strategy, {
          ...options,
          parent: node,
          payloadValue: value,
        });
      })
      .filter((s) => s !== '')
      .join(BLOCK_SEPARATOR);
  }

  // ---- Inline nodes ----

  private text(node: JSONContent, options: NodeOptions): string {
    const text = node.text || '';
    if (!node.marks || node.marks.length === 0) {
      return text;
    }

    // Apply marks
    let result = text;
    for (const mark of node.marks) {
      result = this.applyMark(mark, result, options);
    }
    return result;
  }

  private variable(node: JSONContent, options: NodeOptions): string {
    const { id: variable, fallback } = node.attrs || {};
    if (!variable) return '';

    let result = this.maily.getVariableValue(variable, fallback, options);

    // Apply marks if any
    if (node.marks) {
      for (const mark of node.marks) {
        result = this.applyMark(mark, result, options);
      }
    }

    return result;
  }

  private applyMark(
    mark: { type: string; attrs?: Record<string, any> },
    text: string,
    options: NodeOptions
  ): string {
    switch (mark.type) {
      case 'bold':
        return `*${text}*`;
      case 'italic':
        return `_${text}_`;
      case 'strike':
        return `~${text}~`;
      case 'code':
        return `\`${text}\``;
      case 'underline':
      case 'textStyle':
        return text;
      case 'link': {
        let href = mark.attrs?.href || '#';
        const isUrlVariable = mark.attrs?.isUrlVariable ?? false;

        if (isUrlVariable) {
          href = this.maily.variableUrlValue(href, options);
        } else {
          href = this.maily.getLinkValues().get(href) || href;
        }

        return `${text} ${href}`;
      }
      default:
        return text;
    }
  }

  // ---- Standalone block nodes ----

  private button(
    node: JSONContent,
    strategy: PlainTextStrategy,
    options: NodeOptions
  ): string {
    const { attrs } = node;
    let {
      text: _text,
      isTextVariable,
      url,
      isUrlVariable,
    } = attrs || {};

    const href = isUrlVariable
      ? this.maily.variableUrlValue(url, options)
      : this.maily.getLinkValues().get(url) || url;
    const text = isTextVariable
      ? this.maily.variableUrlValue(_text, options)
      : _text;

    return `${text} ${href}`;
  }

  private image(node: JSONContent): string {
    const { alt } = node.attrs || {};
    return alt ? `[${alt}]` : '';
  }

  private inlineImage(node: JSONContent): string {
    const { alt } = node.attrs || {};
    return alt ? `[${alt}]` : '';
  }

  private linkCard(node: JSONContent): string {
    const { title, description, link } = node.attrs || {};
    const href =
      this.maily.getLinkValues().get(link) ||
      this.maily.getVariableValues().get(link) ||
      link ||
      '#';

    const parts: string[] = [];
    if (title) {
      parts.push(`${title} (${href})`);
    }
    if (description) {
      parts.push(description);
    }

    return parts.join(LINE_SEPARATOR);
  }

  private htmlCodeBlock(node: JSONContent): string {
    const text =
      node.content?.reduce((acc: string, n: JSONContent) => {
        if (n?.type === 'text') {
          return acc + (n?.text || '');
        }
        return acc;
      }, '') || '';

    // Strip HTML tags to get plain text
    try {
      const doc = parse(text);
      return doc.text || '';
    } catch {
      return text;
    }
  }
}
