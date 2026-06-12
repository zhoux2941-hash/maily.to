import type { JSONContent } from '@tiptap/core';
import type { MailyConfig } from './maily';
import { parse } from 'node-html-parser';
import type {
  FontProps,
  RendererThemeOptions as ThemeOptions,
} from '@maily-to/shared';
import { DEFAULT_FONT } from '@maily-to/shared';

// ── Severity ─────────────────────────────────────────────
export type DependencySeverity = 'error' | 'warning' | 'info';

// ── Category ─────────────────────────────────────────────
export type DependencyCategory =
  | 'image'
  | 'button-link'
  | 'link'
  | 'variable-link'
  | 'web-font'
  | 'preview-text'
  | 'tracking-pixel'
  | 'html-code-block';

// ── Single finding ───────────────────────────────────────
export interface DependencyIssue {
  /** Unique key for dedup and React key */
  id: string;
  severity: DependencySeverity;
  category: DependencyCategory;
  /** Human-readable description */
  message: string;
  /** The raw value found (e.g., the URL string) */
  value: string;
  /** Where found: 'json' = editor tree, 'html' = rendered output, 'config' = theme/config */
  source: 'json' | 'html' | 'config';
  /** Optional breadcrumb path for user navigation */
  nodePath?: string;
}

// ── Full report ──────────────────────────────────────────
export interface DependencyReport {
  issues: DependencyIssue[];
  summary: {
    errors: number;
    warnings: number;
    infos: number;
    total: number;
  };
  checkedAt: string;
}

// ── Input options ────────────────────────────────────────
export interface DependencyCheckOptions {
  content: JSONContent;
  config?: MailyConfig;
  /** Rendered HTML from Maily.render() — enables HTML-level scanning */
  html?: string;
  /** Open tracking pixel URL from setOpenTrackingPixel() */
  openTrackingPixel?: string;
  /** Variable name → value map from setVariableValue() */
  variableValues?: Record<string, string>;
  /** Whether variable values should be replaced */
  shouldReplaceVariables?: boolean;
}

// ── Helpers ──────────────────────────────────────────────

function makeIssue(
  severity: DependencySeverity,
  category: DependencyCategory,
  message: string,
  value: string,
  source: 'json' | 'html' | 'config',
  nodePath?: string
): DependencyIssue {
  const id = `${category}:${source}:${value.slice(0, 100)}${nodePath ? `:${nodePath}` : ''}`;
  return { id, severity, category, message, value, source, nodePath };
}

function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/** Matches common variable patterns: {{var}}, {{var,fallback=x}}, %{var}, ${var} */
const VARIABLE_PATTERN = /\{\{[^}]+\}\}|%\{[^}]+\}|\$\{[^}]+\}/;

function isUnresolvedVariable(value: string): boolean {
  return VARIABLE_PATTERN.test(value);
}

// ── URL checker ──────────────────────────────────────────

function checkUrl(
  url: string,
  isVariable: boolean,
  category: DependencyCategory,
  path: string,
  variableValues: Record<string, string>,
  shouldReplace: boolean
): DependencyIssue | null {
  // Empty URL
  if (!url || url.trim() === '') {
    return makeIssue(
      'error',
      category,
      `Empty ${category} URL`,
      '',
      'json',
      path
    );
  }

  // Variable URL
  if (isVariable) {
    const hasValue = url in variableValues;
    if (!hasValue) {
      return makeIssue(
        'warning',
        'variable-link',
        `Variable URL "${url}" has no value set — will render as template tag`,
        url,
        'json',
        path
      );
    }
    // Variable with a value — OK
    return null;
  }

  // Static URL: skip non-URL links
  if (
    url.startsWith('#') ||
    url.startsWith('mailto:') ||
    url.startsWith('tel:')
  ) {
    return null;
  }

  // Dangerous protocol
  if (url.startsWith('javascript:')) {
    return makeIssue(
      'error',
      category,
      'Dangerous javascript: URL',
      url,
      'json',
      path
    );
  }

  // Contains unresolved variable pattern within a static URL
  if (isUnresolvedVariable(url)) {
    return makeIssue(
      'warning',
      'variable-link',
      `URL contains unresolved variable pattern: "${url}"`,
      url,
      'json',
      path
    );
  }

  // Validate URL format
  if (!isValidUrl(url)) {
    return makeIssue(
      'error',
      category,
      `Invalid URL format: "${url}"`,
      url,
      'json',
      path
    );
  }

  return null;
}

// ── JSON tree scanner ────────────────────────────────────

function scanJsonTree(
  content: JSONContent,
  options: DependencyCheckOptions
): DependencyIssue[] {
  const issues: DependencyIssue[] = [];
  const variableValues = options.variableValues ?? {};
  const shouldReplace = options.shouldReplaceVariables ?? false;

  function walk(node: JSONContent, path: string) {
    const type = node.type ?? '';
    const attrs = node.attrs ?? {};

    switch (type) {
      case 'image':
      case 'inlineImage': {
        const src = attrs.src ?? '';
        const isSrcVar = attrs.isSrcVariable ?? false;
        const srcIssue = checkUrl(
          src,
          isSrcVar,
          'image',
          path,
          variableValues,
          shouldReplace
        );
        if (srcIssue) issues.push(srcIssue);

        const extLink = attrs.externalLink ?? '';
        const isExtVar = attrs.isExternalLinkVariable ?? false;
        if (extLink) {
          const extIssue = checkUrl(
            extLink,
            isExtVar,
            'link',
            `${path} > externalLink`,
            variableValues,
            shouldReplace
          );
          if (extIssue) issues.push(extIssue);
        }
        break;
      }

      case 'logo': {
        const issue = checkUrl(
          attrs.src ?? '',
          attrs.isSrcVariable ?? false,
          'image',
          path,
          variableValues,
          shouldReplace
        );
        if (issue) issues.push(issue);
        break;
      }

      case 'button': {
        const issue = checkUrl(
          attrs.url ?? '',
          attrs.isUrlVariable ?? false,
          'button-link',
          path,
          variableValues,
          shouldReplace
        );
        if (issue) issues.push(issue);
        break;
      }

      case 'linkCard': {
        const link = attrs.link ?? '';
        // link is core to linkCard — always check (even if empty)
        const linkIssue = checkUrl(
          link,
          false,
          'link',
          path,
          variableValues,
          shouldReplace
        );
        if (linkIssue) issues.push(linkIssue);

        // image is optional — only check if set
        const image = attrs.image ?? '';
        if (image) {
          const imgIssue = checkUrl(
            image,
            false,
            'image',
            `${path} > image`,
            variableValues,
            shouldReplace
          );
          if (imgIssue) issues.push(imgIssue);
        }
        break;
      }

      case 'htmlCodeBlock': {
        const rawHtml = (node.content ?? [])
          .filter((n: JSONContent) => n.type === 'text')
          .map((n: JSONContent) => n.text ?? '')
          .join('');
        if (rawHtml) {
          issues.push(
            makeIssue(
              'info',
              'html-code-block',
              'Raw HTML block — internal dependencies cannot be validated',
              rawHtml.slice(0, 100),
              'json',
              path
            )
          );
        }
        break;
      }
    }

    // Check link marks on any node
    if (node.marks) {
      for (const mark of node.marks) {
        if (mark.type === 'link') {
          const href = mark.attrs?.href ?? '';
          const isUrlVar = mark.attrs?.isUrlVariable ?? false;
          if (href) {
            const issue = checkUrl(
              href,
              isUrlVar,
              'link',
              path,
              variableValues,
              shouldReplace
            );
            if (issue) issues.push(issue);
          }
        }
      }
    }

    // Recurse into children
    if (node.content) {
      node.content.forEach((child: JSONContent, i: number) => {
        const childPath = path
          ? `${path} > ${child.type ?? 'node'}[${i}]`
          : `${child.type ?? 'node'}[${i}]`;
        walk(child, childPath);
      });
    }
  }

  (content.content ?? []).forEach((child: JSONContent, i: number) => {
    walk(child, `${child.type ?? 'node'}[${i}]`);
  });

  return issues;
}

// ── Config scanner ───────────────────────────────────────

function scanConfig(options: DependencyCheckOptions): DependencyIssue[] {
  const issues: DependencyIssue[] = [];
  const config = options.config;

  // Preview text
  const preview = config?.preview;
  if (!preview || (typeof preview === 'string' && preview.trim() === '')) {
    issues.push(
      makeIssue(
        'info',
        'preview-text',
        'No preview text set — recommended for inbox preview snippet',
        '',
        'config'
      )
    );
  } else if (typeof preview === 'string' && preview.length > 150) {
    issues.push(
      makeIssue(
        'warning',
        'preview-text',
        `Preview text is ${preview.length} chars — email clients typically truncate after ~150`,
        preview,
        'config'
      )
    );
  }

  // Web font
  const font = config?.theme?.font;
  if (font?.webFont) {
    if (!isValidUrl(font.webFont.url)) {
      issues.push(
        makeIssue(
          'warning',
          'web-font',
          `Font URL may be invalid: "${font.webFont.url}"`,
          font.webFont.url,
          'config'
        )
      );
    }
  } else if (
    font &&
    font.fontFamily &&
    font.fontFamily !== DEFAULT_FONT.fontFamily
  ) {
    issues.push(
      makeIssue(
        'info',
        'web-font',
        `Font "${font.fontFamily}" has no webFont URL — will rely on system fallback`,
        font.fontFamily,
        'config'
      )
    );
  }

  // Tracking pixel
  if (!options.openTrackingPixel) {
    issues.push(
      makeIssue(
        'info',
        'tracking-pixel',
        'No open tracking pixel set',
        '',
        'config'
      )
    );
  } else {
    if (!isValidUrl(options.openTrackingPixel)) {
      issues.push(
        makeIssue(
          'error',
          'tracking-pixel',
          `Invalid tracking pixel URL: "${options.openTrackingPixel}"`,
          options.openTrackingPixel,
          'config'
        )
      );
    }
  }

  return issues;
}

// ── HTML scanner ─────────────────────────────────────────

function scanRenderedHtml(html: string): DependencyIssue[] {
  const doc = parse(html);
  const issues: DependencyIssue[] = [];

  // Check all <img src>
  for (const img of doc.querySelectorAll('img')) {
    const src = img.getAttribute('src') ?? '';
    if (!src) {
      issues.push(
        makeIssue('error', 'image', 'Empty image src in rendered HTML', '', 'html')
      );
    } else if (isUnresolvedVariable(src)) {
      issues.push(
        makeIssue(
          'warning',
          'image',
          `Unresolved variable in rendered image src: ${src}`,
          src,
          'html'
        )
      );
    }
  }

  // Check all <a href>
  for (const a of doc.querySelectorAll('a')) {
    const href = a.getAttribute('href') ?? '';
    if (href.startsWith('javascript:')) {
      issues.push(
        makeIssue(
          'error',
          'link',
          'javascript: URL in rendered HTML',
          href,
          'html'
        )
      );
    } else if (isUnresolvedVariable(href)) {
      issues.push(
        makeIssue(
          'warning',
          'variable-link',
          `Unresolved variable in rendered link: ${href}`,
          href,
          'html'
        )
      );
    }
  }

  // Check @font-face URLs in <style> blocks
  for (const style of doc.querySelectorAll('style')) {
    const text = style.textContent ?? '';
    const urlRegex = /url\(['"]?([^'")\s]+)['"]?\)/g;
    let match: RegExpExecArray | null;
    while ((match = urlRegex.exec(text)) !== null) {
      const url = match[1];
      if (url && !isValidUrl(url)) {
        issues.push(
          makeIssue(
            'warning',
            'web-font',
            `Potentially invalid font URL in rendered CSS: ${url}`,
            url,
            'html'
          )
        );
      }
    }
  }

  return issues;
}

// ── Deduplication & sorting ──────────────────────────────

function deduplicateAndSort(
  issues: DependencyIssue[]
): DependencyIssue[] {
  const seen = new Map<string, DependencyIssue>();
  for (const issue of issues) {
    const key = `${issue.category}:${issue.value}`;
    const existing = seen.get(key);
    // Prefer JSON source (has nodePath) over HTML source
    if (!existing || (existing.source === 'html' && issue.source === 'json')) {
      seen.set(key, issue);
    }
  }

  const sorted = [...seen.values()];
  const severityOrder: Record<DependencySeverity, number> = {
    error: 0,
    warning: 1,
    info: 2,
  };
  sorted.sort(
    (a, b) => severityOrder[a.severity] - severityOrder[b.severity]
  );
  return sorted;
}

// ── Main entry point ─────────────────────────────────────

export function checkDependencies(
  options: DependencyCheckOptions
): DependencyReport {
  const jsonIssues = scanJsonTree(options.content, options);
  const configIssues = scanConfig(options);
  const htmlIssues = options.html ? scanRenderedHtml(options.html) : [];

  const allIssues = deduplicateAndSort([
    ...jsonIssues,
    ...configIssues,
    ...htmlIssues,
  ]);

  const errors = allIssues.filter((i) => i.severity === 'error').length;
  const warnings = allIssues.filter((i) => i.severity === 'warning').length;
  const infos = allIssues.filter((i) => i.severity === 'info').length;

  return {
    issues: allIssues,
    summary: {
      errors,
      warnings,
      infos,
      total: allIssues.length,
    },
    checkedAt: new Date().toISOString(),
  };
}
