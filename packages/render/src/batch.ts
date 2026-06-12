import type { JSONContent } from '@tiptap/core';
import type { HtmlProps } from '@react-email/components';
import type { RendererThemeOptions as ThemeOptions } from '@maily-to/shared';
import { Maily } from './maily';
import type { PayloadValue, RenderOptions, VariableFormatter } from './maily';
import type { MetaDescriptors } from './meta';

/**
 * A single scenario is one template + one payload dataset. The payload data is
 * the part that varies between scenarios; everything else (theme, locale, plain
 * text strategy, ...) is shared through `BatchSharedConfig`.
 */
export interface BatchScenario {
  /**
   * Identifier for the scenario. It is surfaced in the results and the error
   * summary so a failing dataset can be traced back to its source.
   *
   * Defaults to the scenario index when omitted.
   */
  name?: string;
  /**
   * Payload data for this scenario. This drives `showIf` / `repeat` and variable
   * URL resolution and is what differs between scenarios.
   */
  payloadValues?: Record<string, PayloadValue>;
  /**
   * Variable values for this scenario (for example, per-recipient values).
   */
  variableValues?: Record<string, string>;
}

/**
 * Configuration shared by every scenario. These options are resolved once and
 * applied identically to all scenarios, which keeps the theme / locale / plain
 * text strategy consistent across the batch.
 */
export interface BatchSharedConfig {
  /** Theme applied to every scenario. */
  theme?: Partial<ThemeOptions>;
  /** Preview (preheader) text applied to every scenario. */
  preview?: string | JSONContent;
  /** HTML props (locale / direction) applied to every scenario. */
  htmlProps?: HtmlProps;
  /** Variable formatter applied to every scenario. */
  variableFormatter?: VariableFormatter;
  /** Link overrides shared by every scenario (for example, an unsubscribe URL). */
  linkValues?: Record<string, string>;
  /** Open tracking pixel applied to every scenario. */
  openTrackingPixel?: string;
  /**
   * When `true`, unresolved variables fall back to their fallback value instead
   * of the formatted `{{variable}}` token. Applied to every scenario.
   */
  shouldReplaceVariableValues?: boolean;
  /** Extra meta tags applied to every scenario. */
  meta?: MetaDescriptors;
  /** Pretty-print the output. Applied to every scenario. */
  pretty?: boolean;
  /** Render plain text instead of HTML. Applied to every scenario. */
  plainText?: boolean;
}

export interface BatchScenarioResult {
  /** The scenario name (or its index when no name was provided). */
  name: string;
  status: 'fulfilled' | 'rejected';
  /** The rendered output when fulfilled, otherwise `null`. */
  html: string | null;
  /** The error message when rejected, otherwise `null`. */
  error: string | null;
}

export interface BatchError {
  name: string;
  message: string;
}

export interface BatchRenderResult {
  /** One result per scenario, in the same order as the input. */
  results: BatchScenarioResult[];
  /** Aggregated summary of every failed scenario. */
  errors: BatchError[];
  summary: {
    total: number;
    succeeded: number;
    failed: number;
  };
}

/**
 * `renderBatch` renders a single template against multiple payload datasets and
 * returns every scenario's result together with an aggregated error summary.
 *
 * It configures a single `Maily` engine once and reuses it for every scenario,
 * so shared work (theme resolution, meta tags, HTML props, the formatter and
 * shared link overrides) is done a single time and the theme / locale / plain
 * text strategy stays consistent across the whole batch. Scenarios are rendered
 * sequentially and isolated from each other: a failing dataset is captured in
 * the result and the error summary while the remaining scenarios still produce
 * output.
 *
 * @example
 * ```js
 * const { results, errors } = await renderBatch(
 *   content,
 *   [
 *     { name: 'premium', payloadValues: { isPremium: true, items: [{ label: 'A' }] } },
 *     { name: 'free', payloadValues: { isPremium: false, items: [] } },
 *   ],
 *   { theme, plainText: true, shouldReplaceVariableValues: true }
 * );
 * ```
 */
export async function renderBatch(
  content: JSONContent,
  scenarios: BatchScenario[],
  config: BatchSharedConfig = {}
): Promise<BatchRenderResult> {
  const {
    theme,
    preview,
    htmlProps,
    variableFormatter,
    linkValues,
    openTrackingPixel,
    shouldReplaceVariableValues,
    meta,
    pretty,
    plainText,
  } = config;

  // Configure the engine once. Theme, meta tags, HTML props, the formatter and
  // the shared link overrides are resolved a single time and reused for every
  // scenario, keeping the rendering strategy consistent across the batch.
  const maily = new Maily(content);
  maily.setTheme(theme || {});
  maily.setPreviewText(preview);

  if (htmlProps) {
    maily.setHtmlProps(htmlProps);
  }
  if (variableFormatter) {
    maily.setVariableFormatter(variableFormatter);
  }
  if (linkValues) {
    maily.setLinkValues(linkValues);
  }
  if (openTrackingPixel) {
    maily.setOpenTrackingPixel(openTrackingPixel);
  }
  if (meta) {
    maily.setMetaTags(meta);
  }

  // The render strategy is decided once and applied identically to every
  // scenario.
  const renderOptions: RenderOptions = {
    pretty: pretty ?? false,
    plainText: plainText ?? false,
  };

  const results: BatchScenarioResult[] = [];
  const errors: BatchError[] = [];

  // Scenarios share one mutable engine, so they are rendered sequentially and
  // each render is awaited before the next scenario's data is applied.
  for (let index = 0; index < scenarios.length; index++) {
    const scenario = scenarios[index];
    const name = scenario.name ?? String(index);

    // Clear the previous scenario's data so nothing leaks between scenarios,
    // then re-apply the shared variable replacement strategy.
    maily.resetValues();
    if (shouldReplaceVariableValues) {
      maily.setShouldReplaceVariableValues(true);
    }
    if (scenario.variableValues) {
      maily.setVariableValues(scenario.variableValues);
    }
    if (scenario.payloadValues) {
      maily.setPayloadValues(scenario.payloadValues);
    }

    try {
      const html = await maily.render(renderOptions);
      results.push({ name, status: 'fulfilled', html, error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      results.push({ name, status: 'rejected', html: null, error: message });
      errors.push({ name, message });
    }
  }

  return {
    results,
    errors,
    summary: {
      total: scenarios.length,
      succeeded: results.length - errors.length,
      failed: errors.length,
    },
  };
}
