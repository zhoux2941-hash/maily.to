import {
  type MailySnippet,
  type SnippetStore,
} from './types';

export const DEFAULT_SNIPPET_STORAGE_KEY = 'maily:snippets';

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
}

/**
 * A {@link SnippetStore} backed by `localStorage`.
 *
 * - SSR-safe: with no `window`/`localStorage` it degrades to an in-memory store.
 * - Keeps a cached snapshot whose reference is stable until a mutation occurs,
 *   so it can drive React's `useSyncExternalStore` without infinite loops.
 * - Listens for cross-tab `storage` events to stay in sync.
 */
export class LocalStorageSnippetStore implements SnippetStore {
  private readonly storageKey: string;
  private readonly isBrowser: boolean;
  private snapshot: MailySnippet[];
  private readonly listeners = new Set<() => void>();
  private readonly handleStorage = (event: StorageEvent) => {
    if (event.key === this.storageKey) {
      this.snapshot = this.load();
      this.emit();
    }
  };

  constructor(storageKey: string = DEFAULT_SNIPPET_STORAGE_KEY) {
    this.storageKey = storageKey;
    this.isBrowser = hasLocalStorage();
    this.snapshot = this.load();
  }

  private load(): MailySnippet[] {
    if (!this.isBrowser) {
      return [];
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MailySnippet[]) : [];
    } catch {
      return [];
    }
  }

  private persist(list: MailySnippet[]): void {
    if (!this.isBrowser) {
      return;
    }
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(list));
    } catch {
      // Quota or serialization failure — keep the in-memory snapshot.
    }
  }

  private commit(next: MailySnippet[]): void {
    this.snapshot = next;
    this.persist(next);
    this.emit();
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }

  /**
   * Returns the current snapshot. The reference is stable until a mutation
   * occurs (the array is always replaced, never mutated in place), so this can
   * back React's `useSyncExternalStore` directly. Treat the result as read-only.
   */
  list(): MailySnippet[] {
    return this.snapshot;
  }

  get(id: string): MailySnippet | undefined {
    return this.snapshot.find((snippet) => snippet.id === id);
  }

  save(snippet: MailySnippet): void {
    const index = this.snapshot.findIndex((s) => s.id === snippet.id);
    const next =
      index === -1
        ? [...this.snapshot, snippet]
        : this.snapshot.map((s, i) => (i === index ? snippet : s));
    this.commit(next);
  }

  remove(id: string): void {
    this.commit(this.snapshot.filter((snippet) => snippet.id !== id));
  }

  subscribe = (listener: () => void): (() => void) => {
    const isFirst = this.listeners.size === 0;
    this.listeners.add(listener);
    if (isFirst && this.isBrowser) {
      window.addEventListener('storage', this.handleStorage);
    }

    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0 && this.isBrowser) {
        window.removeEventListener('storage', this.handleStorage);
      }
    };
  };
}

/** Shared singleton used by `useSnippets` when no store is provided. */
export const defaultSnippetStore = new LocalStorageSnippetStore();
