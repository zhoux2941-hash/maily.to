'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { v4 as uuidv4 } from 'uuid';

import { exportSnippets, importSnippets } from './serialize';
import { defaultSnippetStore } from './store';
import type { MailySnippet, SnippetStore } from './types';

const EMPTY_SNIPPETS: MailySnippet[] = [];

export interface UseSnippetsResult {
  snippets: MailySnippet[];
  saveSnippet: (snippet: MailySnippet) => void;
  removeSnippet: (id: string) => void;
  /** Import snippets from a JSON export file. Returns the snippets that were stored. */
  importFromJson: (json: string) => MailySnippet[];
  /** Serialize the current snippets to a JSON export file. */
  exportToJson: () => string;
}

/**
 * React hook over a {@link SnippetStore} (defaults to the localStorage-backed
 * singleton). Re-renders when the store changes, including across tabs.
 */
export function useSnippets(
  store: SnippetStore = defaultSnippetStore
): UseSnippetsResult {
  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(listener),
    [store]
  );
  const getSnapshot = useCallback(() => store.list(), [store]);
  const getServerSnapshot = useCallback(() => EMPTY_SNIPPETS, []);

  const snippets = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const saveSnippet = useCallback(
    (snippet: MailySnippet) => store.save(snippet),
    [store]
  );

  const removeSnippet = useCallback((id: string) => store.remove(id), [store]);

  const importFromJson = useCallback(
    (json: string) => {
      const imported = importSnippets(json);
      const saved: MailySnippet[] = [];
      for (const snippet of imported) {
        // Avoid overwriting an existing snippet that shares this id.
        const next = store.get(snippet.id)
          ? { ...snippet, id: uuidv4() }
          : snippet;
        store.save(next);
        saved.push(next);
      }
      return saved;
    },
    [store]
  );

  const exportToJson = useCallback(() => exportSnippets(store.list()), [store]);

  return {
    snippets,
    saveSnippet,
    removeSnippet,
    importFromJson,
    exportToJson,
  };
}
