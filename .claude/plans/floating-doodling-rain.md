# Link Rewrite Strategy — Implementation Plan

## Context

Maily templates currently support only exact-match URL replacement via `setLinkValue(original, replacement)`. Users need a more powerful, rule-based system to automatically transform links during render — adding UTM tracking params, replacing staging domains with production ones, appending click-tracking tokens, etc. These transformations must apply consistently across **all** link contexts (inline links, buttons, linkCards, image externalLinks), including variable-resolved links and links inside repeat blocks. Invalid rewrites must produce traceable errors rather than silently breaking or crashing the render.

## Files to Modify

| File | Changes |
|------|---------|
| `packages/render/src/maily.tsx` | Add types, private fields, `applyLinkRewrites()` method, public API methods, and 5 integration points |
| `packages/render/src/render.ts` | Accept `linkRewriteRules` in config, pass to Maily instance |
| `packages/render/src/render.test.ts` | Add ~12 test cases covering all scenarios |

No changes needed to `packages/render/src/index.ts` — it already does `export * from './maily'`.

---

## Step 1: Type Definitions (in `maily.tsx`, after line 235)

```typescript
export type LinkContext = 'link' | 'button' | 'linkCard' | 'image' | 'inlineImage';

export interface RewriteContext {
  linkContext: LinkContext;
  originalUrl: string;      // raw attr value before resolution
  resolvedUrl: string;      // after variable/linkValues resolution
  node: JSONContent;        // the TipTap node or mark
  isVariable: boolean;
}

export interface RewriteError {
  ruleName: string;
  message: string;
  originalUrl: string;
  inputUrl: string;         // URL fed to the failing rule
  linkContext: LinkContext;
  node: JSONContent;
  cause?: Error;
}

export interface LinkRewriteRule {
  name: string;
  match?: (url: string, context: RewriteContext) => boolean;
  rewrite: (url: string, context: RewriteContext) => string;
}
```

## Step 2: Private Fields (in `Maily` class, after line 258)

```typescript
private rewriteRules: LinkRewriteRule[] = [];
private rewriteErrors: RewriteError[] = [];
```

## Step 3: Core Rewrite Method

Add `applyLinkRewrites(resolvedUrl, context)` — iterates rules in insertion order:
1. If `match()` exists and returns false → skip rule
2. Call `rewrite()` → validate result with `isValidUrl()`
3. On any failure (throw or invalid URL) → push to `rewriteErrors`, keep URL unchanged
4. Return final URL

Early return when `rewriteRules.length === 0` (zero overhead, full backward compat).

## Step 4: Public API Methods (after `setPayloadValues`, ~line 341)

- `addLinkRewriteRule(rule)` — push one rule
- `addLinkRewriteRules(rules)` — push multiple
- `getRewriteErrors()` — return copy of errors array
- `clearRewriteErrors()` — reset errors

## Step 5: Error Lifecycle

Clear `rewriteErrors` at start of `markup()` (line 475). This way both `render()` (which calls `markup()`) and direct `markup()` callers get fresh errors.

## Step 6: Integration Points — Insert `applyLinkRewrites` Call After URL Resolution

### 6a. `link()` method (line 762, after the if/else block)
```typescript
href = this.applyLinkRewrites(href, {
  linkContext: 'link', originalUrl: attrs?.href || '#',
  resolvedUrl: href, node: mark, isVariable: isUrlVariable,
});
```

### 6b. `button()` method (line 1037, change `const` to `let`, insert after)
```typescript
href = this.applyLinkRewrites(href, {
  linkContext: 'button', originalUrl: url,
  resolvedUrl: href, node: node, isVariable: isUrlVariable,
});
```

### 6c. `linkCard()` method (line 1308, change `const` to `let`, insert after)
```typescript
href = this.applyLinkRewrites(href, {
  linkContext: 'linkCard', originalUrl: link || '#',
  resolvedUrl: href, node: node, isVariable: false,
});
```

### 6d. `image()` method (line 1171, after externalLink resolution, wrap with guard)
```typescript
if (externalLink) {
  externalLink = this.applyLinkRewrites(externalLink, {
    linkContext: 'image', originalUrl: attrs?.externalLink || '',
    resolvedUrl: externalLink, node: node, isVariable: isExternalLinkVariable,
  });
}
```

### 6e. `inlineImage()` method (line 1789, after externalLink resolution, wrap with guard)
```typescript
if (externalLink) {
  externalLink = this.applyLinkRewrites(externalLink, {
    linkContext: 'inlineImage', originalUrl: attrs?.externalLink || '',
    resolvedUrl: externalLink, node: node, isVariable: isExternalLinkVariable,
  });
}
```

## Step 7: Update `render()` Convenience Function (`render.ts`)

Add optional `linkRewriteRules?: LinkRewriteRule[]` to config. If provided, call `maily.addLinkRewriteRules(rules)` before rendering.

## Step 8: Tests (in `render.test.ts`)

| # | Test Case | Key Assertion |
|---|-----------|---------------|
| 1 | Basic rewrite — add query param to inline link + button | Both contain `?utm_source=email` |
| 2 | Conditional `match` — only rewrite specific domain | Matched domain has param, other doesn't |
| 3 | Multiple rules applied in order (domain replace → add param) | Final URL has both transforms |
| 4 | Variable link rewritten after resolution | Resolved URL + rewrite param present |
| 5 | Repeat block links rewritten | Each item's URL has tracking param |
| 6 | Invalid rewrite URL → error collected, original URL preserved | `getRewriteErrors().length === 1`, HTML has original |
| 7 | Rule that throws → error with cause | `errors[0].cause instanceof Error` |
| 8 | `setLinkValue` + rewrite consistency | Rewrite sees linkValues-mapped URL |
| 9 | linkCard URL rewritten | linkCard href has tracking param |
| 10 | Image externalLink rewritten (src NOT rewritten) | externalLink has param, src unchanged |
| 11 | Plain text ↔ HTML consistency | Same rewritten URL in both outputs |
| 12 | No rules = unchanged behavior (backward compat) | Existing tests still pass |
| 13 | Errors cleared between renders | Second render starts with empty errors |
| 14 | Convenience `render()` with `linkRewriteRules` | Param present in output |

## Verification

1. Run existing tests: `cd packages/render && pnpm test` — all 21 must pass
2. Run new tests in same suite — all ~14 new tests must pass
3. Manual check: create a Maily instance with rules, render HTML and plain text, verify URLs match
4. Check TypeScript compilation: `cd packages/render && pnpm build` — no type errors
