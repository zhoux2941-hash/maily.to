import type { JSONContent } from '@tiptap/core';
import { Maily } from './maily';
import type { PayloadValue, RenderOptions } from './maily';
import type { RendererThemeOptions } from '@maily-to/shared';

/**
 * A single scenario definition within a batch.
 * Each scenario provides its own payload data while sharing
 * theme / previewText / plainText settings with all others.
 */
export interface BatchScenario {
  /** Human-readable label shown in results (e.g. "VIP user", "empty cart") */
  label: string;
  /** Payload values for showIf / repeat / variable resolution */
  payloads?: Record<string, PayloadValue>;
  /** Direct variable overrides (key → replacement string) */
  variableValues?: Record<string, string>;
  /** Link value overrides (original href → replacement href) */
  linkValues?: Record<string, string>;
}

/**
 * Settings shared across every scenario in a batch.
 * Applied uniformly — a scenario cannot override these.
 */
export interface BatchSharedSettings {
  /** Inbox preview snippet (string or JSONContent) */
  previewText?: string | JSONContent;
  /** Renderer theme (colors, font sizes, container/body styles) */
  theme?: Partial<RendererThemeOptions>;
  /** Output plain text instead of HTML */
  plainText?: boolean;
  /** Pretty-print HTML with indentation */
  pretty?: boolean;
  /** Open tracking pixel URL appended to body */
  openTrackingPixel?: string;
  /**
   * BCP-47 locale tag (e.g. "en-US", "zh-CN").
   * Reserved for future date/number formatting.
   */
  locale?: string;
}

/** Successful scenario result */
export interface ScenarioSuccess {
  index: number;
  label: string;
  status: 'success';
  html: string;
}

/** Failed scenario result */
export interface ScenarioFailure {
  index: number;
  label: string;
  status: 'error';
  error: ScenarioError;
}

export type ScenarioResult = ScenarioSuccess | ScenarioFailure;

/** Structured error extracted from a failed render */
export interface ScenarioError {
  /** Scenario index in the original array */
  index: number;
  /** Scenario label */
  label: string;
  /** Raw error message */
  message: string;
  /**
   * Node type that caused the error when extractable,
   * e.g. "repeat", "variable", "paragraph".
   * Helps pinpoint which template node blew up under this data.
   */
  nodeType?: string;
}

/** Aggregated batch result */
export interface BatchResult {
  /** Per-scenario results in input order */
  results: ScenarioResult[];
  /** Only the failed scenarios, for quick access */
  errors: ScenarioError[];
  /** true if at least one scenario failed */
  hasErrors: boolean;
}

// Patterns for extracting node type from Maily error messages.
// Order matters — more specific patterns first.
const NODE_TYPE_PATTERNS: Array<{ pattern: RegExp; extract: string }> = [
  {
    pattern: /Node type "([^"]+)" is not supported/,
    extract: '$1',
  },
  {
    pattern: /Mark type "([^"]+)" is not supported/,
    extract: '$1',
  },
  {
    pattern: /Payload value for each "([^"]+)" is not an array/,
    extract: 'repeat',
  },
];

/**
 * Attempt to extract a meaningful nodeType from an error message.
 * Returns undefined when no pattern matches.
 */
function extractNodeType(message: string): string | undefined {
  for (const { pattern, extract } of NODE_TYPE_PATTERNS) {
    const match = pattern.exec(message);
    if (match) {
      return extract.startsWith('$') ? match[1] : extract;
    }
  }
  return undefined;
}

/**
 * Render a single template against multiple payload scenarios.
 *
 * Key guarantees:
 * - Content is parsed once; theme is merged once.
 * - Each scenario runs in isolation — one failure does not affect others.
 * - Results are returned in the same order as the input scenarios.
 * - Errors are aggregated into a flat list for quick scanning.
 *
 * @param content - TipTap JSONContent (the template). Parsed once and shared.
 * @param scenarios - Array of scenario definitions with per-scenario data.
 * @param settings  - Shared settings applied uniformly to all scenarios.
 */
export async function renderBatch(
  content: JSONContent,
  scenarios: BatchScenario[],
  settings: BatchSharedSettings = {}
): Promise<BatchResult> {
  const { previewText, theme, plainText, pretty, openTrackingPixel } = settings;

  const renderOptions: RenderOptions = {
    plainText: plainText ?? false,
    pretty: pretty ?? false,
  };

  // Run all scenarios concurrently.
  // Promise.allSettled ensures one rejection doesn't cancel others.
  const settled = await Promise.allSettled(
    scenarios.map(async (scenario, index) => {
      // Each scenario gets a fresh Maily instance with the shared content.
      // The content reference is shared (read-only during render), so no
      // extra cloning cost.
      const maily = new Maily(content);

      // Apply shared settings (done per-instance but with the same values,
      // so the theme merge result is identical across scenarios).
      if (theme) {
        maily.setTheme(theme);
      }
      if (previewText !== undefined) {
        maily.setPreviewText(previewText);
      }
      if (openTrackingPixel !== undefined) {
        maily.setOpenTrackingPixel(openTrackingPixel);
      }

      // Apply scenario-specific data.
      if (scenario.payloads) {
        maily.setPayloadValues(scenario.payloads);
      }
      if (scenario.variableValues) {
        maily.setVariableValues(scenario.variableValues);
      }
      if (scenario.linkValues) {
        maily.setLinkValues(scenario.linkValues);
      }

      const html = await maily.render(renderOptions);
      return { index, label: scenario.label, html };
    })
  );

  const results: ScenarioResult[] = [];
  const errors: ScenarioError[] = [];

  for (let i = 0; i < settled.length; i++) {
    const outcome = settled[i];
    const scenario = scenarios[i];

    if (outcome.status === 'fulfilled') {
      const { index, label, html } = outcome.value;
      results.push({ index, label, status: 'success', html });
    } else {
      const message =
        outcome.reason instanceof Error
          ? outcome.reason.message
          : String(outcome.reason);
      const nodeType = extractNodeType(message);

      const error: ScenarioError = {
        index: i,
        label: scenario.label,
        message,
        ...(nodeType !== undefined ? { nodeType } : {}),
      };

      results.push({ index: i, label: scenario.label, status: 'error', error });
      errors.push(error);
    }
  }

  return {
    results,
    errors,
    hasErrors: errors.length > 0,
  };
}
