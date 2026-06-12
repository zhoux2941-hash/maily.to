import type { JSONContent } from '@tiptap/core';
import { useSyncExternalStore } from 'react';
import { extractVariables } from './extract-variables';
import type { Snippet, SnippetExport } from './types';
import { SNIPPET_VERSION } from './types';

const STORAGE_KEY = 'maily:snippets';

// ---------------------------------------------------------------------------
// SnippetManager — in-memory store with localStorage persistence
// ---------------------------------------------------------------------------

export class SnippetManager {
  private snippets: Map<string, Snippet> = new Map();
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  // ---- CRUD ----

  getAll(): Snippet[] {
    return [...this.snippets.values()].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }

  getById(id: string): Snippet | undefined {
    return this.snippets.get(id);
  }

  save(snippet: Snippet): void {
    this.snippets.set(snippet.id, snippet);
    this.persistAndNotify();
  }

  delete(id: string): void {
    this.snippets.delete(id);
    this.persistAndNotify();
  }

  // ---- Import / Export ----

  exportSnippet(id: string): SnippetExport | null {
    const snippet = this.snippets.get(id);
    if (!snippet) return null;
    return { version: SNIPPET_VERSION, snippet };
  }

  importSnippet(exportData: SnippetExport | Snippet): Snippet {
    let snippet: Snippet;

    // Handle bare snippet (no export wrapper)
    if ('content' in exportData && 'name' in exportData && !('snippet' in exportData)) {
      snippet = exportData as Snippet;
    } else {
      snippet = (exportData as SnippetExport).snippet;
    }

    // Re-extract variables if missing
    if (!snippet.variables || !snippet.variableNames) {
      const variables = extractVariables(snippet.content);
      snippet.variables = variables;
      snippet.variableNames = [...new Set(variables.map((v) => v.name))];
    }

    // Ensure required fields
    snippet.version = snippet.version ?? SNIPPET_VERSION;
    snippet.id = snippet.id || crypto.randomUUID();
    snippet.createdAt = snippet.createdAt || new Date().toISOString();
    snippet.updatedAt = new Date().toISOString();

    this.save(snippet);
    return snippet;
  }

  // ---- Pub/Sub ----

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): Snippet[] {
    return this.getAll();
  }

  // ---- Internal ----

  private loadFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as Snippet[];
      for (const snippet of data) {
        // Re-extract if variables are missing (backward compat)
        if (!snippet.variables || !snippet.variableNames) {
          const variables = extractVariables(snippet.content);
          snippet.variables = variables;
          snippet.variableNames = [...new Set(variables.map((v) => v.name))];
        }
        this.snippets.set(snippet.id, snippet);
      }
    } catch {
      // localStorage unavailable or corrupt — start fresh
    }
  }

  private persistAndNotify(): void {
    try {
      const data = [...this.snippets.values()];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // localStorage full or unavailable — silently fail
    }
    this.listeners.forEach((fn) => fn());
  }
}

// ---------------------------------------------------------------------------
// Singleton
// ---------------------------------------------------------------------------

let instance: SnippetManager | null = null;

export function getSnippetManager(): SnippetManager {
  if (!instance) {
    instance = new SnippetManager();
  }
  return instance;
}

// ---------------------------------------------------------------------------
// React hook
// ---------------------------------------------------------------------------

export function useSnippets(): Snippet[] {
  const manager = getSnippetManager();
  return useSyncExternalStore(
    (cb) => manager.subscribe(cb),
    () => manager.getSnapshot(),
    () => [] // SSR fallback
  );
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export function createSnippet(
  name: string,
  content: JSONContent,
  options?: { description?: string; tags?: string[] }
): Snippet {
  const variables = extractVariables(content);
  return {
    id: crypto.randomUUID(),
    name,
    description: options?.description,
    content,
    variables,
    variableNames: [...new Set(variables.map((v) => v.name))],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: SNIPPET_VERSION,
    tags: options?.tags,
  };
}
