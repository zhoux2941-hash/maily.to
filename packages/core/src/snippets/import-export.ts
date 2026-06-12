import type { Snippet, SnippetExportEnvelope } from './types';

const EXPORT_VERSION = 1;

/**
 * Serialize snippets to a JSON string for file download.
 */
export function serializeSnippets(snippets: Snippet[]): string {
  const envelope: SnippetExportEnvelope = {
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    snippets,
  };
  return JSON.stringify(envelope, null, 2);
}

/**
 * Parse and validate an imported JSON string.
 * Returns the snippets array or throws on invalid format.
 */
export function deserializeSnippets(json: string): Snippet[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Invalid JSON file');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid snippet file format');
  }

  const envelope = parsed as Record<string, unknown>;

  if (envelope.version !== EXPORT_VERSION) {
    throw new Error(
      `Unsupported snippet file version: ${envelope.version}. Expected ${EXPORT_VERSION}.`
    );
  }

  if (!Array.isArray(envelope.snippets)) {
    throw new Error('Snippet file is missing snippets array');
  }

  // Validate each snippet has the minimum required fields
  return envelope.snippets.filter((s: any) => {
    return (
      s &&
      typeof s === 'object' &&
      typeof s.id === 'string' &&
      typeof s.name === 'string' &&
      s.content &&
      typeof s.content === 'object'
    );
  }) as Snippet[];
}

/**
 * Trigger a browser file download of the serialized snippets.
 */
export function downloadSnippets(
  snippets: Snippet[],
  filename = 'maily-snippets.json'
): void {
  const json = serializeSnippets(snippets);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Read a File object and parse it as a snippet export.
 */
export function readSnippetFile(file: File): Promise<Snippet[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const snippets = deserializeSnippets(reader.result as string);
        resolve(snippets);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}
