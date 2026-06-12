import { extractVariables } from './extract-variables';
import type { Snippet, SnippetExport } from './types';
import { SNIPPET_VERSION } from './types';

/**
 * Type guard for parsed snippet export JSON.
 */
export function validateSnippetExport(data: unknown): data is SnippetExport {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;

  // Must have version (number) and snippet (object)
  if (typeof obj.version !== 'number') return false;
  if (!obj.snippet || typeof obj.snippet !== 'object') return false;

  const snippet = obj.snippet as Record<string, unknown>;
  return (
    typeof snippet.id === 'string' &&
    typeof snippet.name === 'string' &&
    typeof snippet.content === 'object' &&
    snippet.content !== null
  );
}

/**
 * Trigger a browser file download for a snippet export.
 */
export function downloadSnippet(exportData: SnippetExport): void {
  const json = JSON.stringify(exportData, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${exportData.snippet.name}.maily-snippet.json`;
  anchor.click();

  URL.revokeObjectURL(url);
}

/**
 * Open a file picker and parse a snippet export JSON file.
 * Handles backward compatibility for old / bare snippet formats.
 */
export function loadSnippetFromFile(): Promise<SnippetExport> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.maily-snippet.json';

    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        reject(new Error('No file selected'));
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        try {
          const raw = JSON.parse(reader.result as string);
          resolve(normalizeExport(raw));
        } catch (err) {
          reject(new Error(`Invalid JSON: ${(err as Error).message}`));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    };

    input.click();
  });
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Normalize any snippet-like data into a proper SnippetExport.
 * Handles:
 *  - Bare snippet objects (no export wrapper)
 *  - Missing version field
 *  - Missing variables / variableNames
 */
function normalizeExport(data: unknown): SnippetExport {
  let exportData: SnippetExport;

  if (validateSnippetExport(data)) {
    exportData = data;
  } else if (isBareSnippet(data)) {
    // Wrap bare snippet
    exportData = {
      version: SNIPPET_VERSION,
      snippet: data as Snippet,
    };
  } else {
    throw new Error('Unrecognized snippet format');
  }

  // Ensure version
  if (!exportData.version) {
    exportData.version = SNIPPET_VERSION;
  }

  // Ensure variables metadata
  const snippet = exportData.snippet;
  if (!snippet.variables || !snippet.variableNames) {
    const variables = extractVariables(snippet.content);
    snippet.variables = variables;
    snippet.variableNames = [...new Set(variables.map((v) => v.name))];
  }

  // Ensure required fields
  snippet.id = snippet.id || crypto.randomUUID();
  snippet.createdAt = snippet.createdAt || new Date().toISOString();
  snippet.updatedAt = snippet.updatedAt || new Date().toISOString();
  snippet.version = snippet.version ?? SNIPPET_VERSION;

  return exportData;
}

function isBareSnippet(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  return typeof obj.name === 'string' && typeof obj.content === 'object' && obj.content !== null;
}
