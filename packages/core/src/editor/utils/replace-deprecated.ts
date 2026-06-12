/**
 * Backwards-compatible alias for the shared template migration.
 *
 * The canonical legacy -> current migration now lives in `@maily-to/shared`
 * (`migrateTemplate`) so the editor and the renderer share a single source of
 * truth (and it additionally stamps the document version). This re-export keeps
 * any existing imports of `replaceDeprecatedNode` working.
 */
export { migrateTemplate as replaceDeprecatedNode } from '@maily-to/shared';
