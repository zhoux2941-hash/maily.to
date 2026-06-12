import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { JSONContent } from '@tiptap/core';
import type { Snippet } from './types';

const STORAGE_KEY = 'maily-snippet-library';
const LIBRARY_VERSION = 1;

interface SnippetStore {
  snippets: Snippet[];

  /** Add a new snippet. Returns the created snippet. */
  addSnippet: (
    name: string,
    content: JSONContent,
    description?: string,
    tags?: string[]
  ) => Snippet;

  /** Update a snippet's name, description, or tags. */
  updateSnippet: (
    id: string,
    updates: Partial<Pick<Snippet, 'name' | 'description' | 'tags'>>
  ) => void;

  /** Remove a snippet by ID. */
  removeSnippet: (id: string) => void;

  /** Get a snippet by ID. */
  getSnippet: (id: string) => Snippet | undefined;

  /** Import snippets (deduplicates by ID). */
  importSnippets: (snippets: Snippet[]) => void;

  /** Export all snippets. */
  exportSnippets: () => Snippet[];

  /** Remove all snippets. */
  clearAll: () => void;
}

/** Fallback ID generator when crypto.randomUUID is unavailable */
function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return generateId();
}

export const useSnippetStore = create<SnippetStore>()(
  persist(
    (set, get) => ({
      snippets: [],

      addSnippet: (name, content, description, tags) => {
        const now = new Date().toISOString();
        const snippet: Snippet = {
          id: createId(),
          name,
          description,
          content,
          createdAt: now,
          updatedAt: now,
          tags,
        };
        set((state) => ({ snippets: [...state.snippets, snippet] }));
        return snippet;
      },

      updateSnippet: (id, updates) => {
        set((state) => ({
          snippets: state.snippets.map((s) =>
            s.id === id
              ? { ...s, ...updates, updatedAt: new Date().toISOString() }
              : s
          ),
        }));
      },

      removeSnippet: (id) => {
        set((state) => ({
          snippets: state.snippets.filter((s) => s.id !== id),
        }));
      },

      getSnippet: (id) => {
        return get().snippets.find((s) => s.id === id);
      },

      importSnippets: (incoming) => {
        set((state) => {
          const existingIds = new Set(state.snippets.map((s) => s.id));
          const toAdd = incoming.map((s) => ({
            ...s,
            id: existingIds.has(s.id) ? createId() : s.id,
          }));
          return { snippets: [...state.snippets, ...toAdd] };
        });
      },

      exportSnippets: () => get().snippets,

      clearAll: () => set({ snippets: [] }),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      version: LIBRARY_VERSION,
    }
  )
);
