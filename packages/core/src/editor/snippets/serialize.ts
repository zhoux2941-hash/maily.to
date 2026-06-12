import { v4 as uuidv4 } from 'uuid';

import {
  SNIPPET_FILE_VERSION,
  type MailySnippet,
  type SnippetExportFile,
} from './types';
import { extractSnippetVariables } from './variables';

function isObject(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validate and normalize one raw snippet from an import file. Hard-invalid
 * entries (missing name or content) throw; soft fields are filled with sane
 * defaults so older/partial exports still import.
 */
function normalizeSnippet(raw: unknown): MailySnippet {
  if (!isObject(raw)) {
    throw new Error('Invalid snippet: expected an object');
  }
  if (typeof raw.name !== 'string' || raw.name.length === 0) {
    throw new Error('Invalid snippet: missing "name"');
  }
  if (!isObject(raw.content)) {
    throw new Error(`Invalid snippet "${raw.name}": missing "content"`);
  }

  const now = new Date().toISOString();
  const variables = Array.isArray(raw.variables)
    ? (raw.variables as unknown[]).filter(
        (v): v is string => typeof v === 'string'
      )
    : extractSnippetVariables(raw.content);

  return {
    version: typeof raw.version === 'number' ? raw.version : SNIPPET_FILE_VERSION,
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : uuidv4(),
    name: raw.name,
    description:
      typeof raw.description === 'string' ? raw.description : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
    content: raw.content,
    variables,
  };
}

/**
 * Serialize snippets to a pretty-printed JSON export file.
 */
export function exportSnippets(snippets: MailySnippet[]): string {
  const file: SnippetExportFile = {
    version: SNIPPET_FILE_VERSION,
    snippets,
  };
  return JSON.stringify(file, null, 2);
}

/**
 * Parse and validate a snippet export file. Throws on malformed JSON, an
 * unsupported version, or invalid shape. Ids are made unique within the file
 * (duplicates are regenerated) so a single import never overwrites itself.
 */
export function importSnippets(json: string): MailySnippet[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Invalid snippet file: not valid JSON');
  }

  if (!isObject(parsed)) {
    throw new Error('Invalid snippet file: expected an object');
  }
  if (parsed.version !== SNIPPET_FILE_VERSION) {
    throw new Error(
      `Unsupported snippet file version: ${String(parsed.version)}`
    );
  }
  if (!Array.isArray(parsed.snippets)) {
    throw new Error('Invalid snippet file: "snippets" must be an array');
  }

  const seen = new Set<string>();
  return parsed.snippets.map((raw) => {
    const snippet = normalizeSnippet(raw);
    if (seen.has(snippet.id)) {
      snippet.id = uuidv4();
    }
    seen.add(snippet.id);
    return snippet;
  });
}
