import type { RenderedRule, RuleFinding } from '../types';

/** Gmail clips messages larger than ~102KB. */
const DEFAULT_MAX_BYTES = 102_400;

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

/**
 * Rendered-phase exemplar: a rule that can only be judged after the final
 * render, evaluated in the SAME pipeline as the document rules. Flags emails
 * whose rendered HTML exceeds the email-client clipping threshold.
 */
export const maxRenderedSizeRule: RenderedRule = {
  id: 'max-rendered-size',
  title: 'Rendered size within limit',
  description:
    'The rendered HTML should stay under the email-client clipping threshold.',
  phase: 'rendered',
  defaultSeverity: 'warning',
  check({ html, options }) {
    const maxBytes = Number(options?.maxBytes ?? DEFAULT_MAX_BYTES);
    const bytes = byteLength(html);
    if (bytes <= maxBytes) {
      return [];
    }
    const finding: RuleFinding = {
      message: `Rendered email is ${(bytes / 1024).toFixed(1)}KB, over the ${(
        maxBytes / 1024
      ).toFixed(0)}KB limit and may be clipped.`,
      meta: { bytes, maxBytes },
    };
    return [finding];
  },
};
