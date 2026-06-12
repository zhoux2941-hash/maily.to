import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { JSONContent } from '@tiptap/core';
import { createSnippet, SnippetManager } from '../snippet-manager';
import { SNIPPET_VERSION } from '../types';

// Mock localStorage
const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: vi.fn((key: string) => storage.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => {
    storage.set(key, value);
  }),
  removeItem: vi.fn((key: string) => {
    storage.delete(key);
  }),
});

// Mock crypto.randomUUID
vi.stubGlobal('crypto', {
  randomUUID: vi.fn(() => 'test-uuid-' + Math.random().toString(36).slice(2, 8)),
});

const sampleContent: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'variable', attrs: { id: 'name' } },
        { type: 'variable', attrs: { id: 'email' } },
      ],
    },
  ],
};

describe('createSnippet', () => {
  it('should create a snippet with extracted variables', () => {
    const snippet = createSnippet('Test Snippet', sampleContent, {
      description: 'A test snippet',
      tags: ['test'],
    });

    expect(snippet.name).toBe('Test Snippet');
    expect(snippet.description).toBe('A test snippet');
    expect(snippet.tags).toEqual(['test']);
    expect(snippet.variableNames).toEqual(['name', 'email']);
    expect(snippet.variables).toHaveLength(2);
    expect(snippet.version).toBe(SNIPPET_VERSION);
    expect(snippet.id).toBeTruthy();
    expect(snippet.createdAt).toBeTruthy();
    expect(snippet.updatedAt).toBeTruthy();
  });
});

describe('SnippetManager', () => {
  let manager: SnippetManager;

  beforeEach(() => {
    storage.clear();
    manager = new SnippetManager();
  });

  it('should save and retrieve snippets', () => {
    const snippet = createSnippet('Hello', sampleContent);
    manager.save(snippet);

    expect(manager.getAll()).toHaveLength(1);
    expect(manager.getById(snippet.id)).toEqual(snippet);
  });

  it('should delete snippets', () => {
    const snippet = createSnippet('Hello', sampleContent);
    manager.save(snippet);
    manager.delete(snippet.id);

    expect(manager.getAll()).toHaveLength(0);
    expect(manager.getById(snippet.id)).toBeUndefined();
  });

  it('should persist to localStorage', () => {
    const snippet = createSnippet('Hello', sampleContent);
    manager.save(snippet);

    expect(localStorage.setItem).toHaveBeenCalledWith(
      'maily:snippets',
      expect.any(String)
    );
  });

  it('should export a snippet', () => {
    const snippet = createSnippet('Hello', sampleContent);
    manager.save(snippet);

    const exported = manager.exportSnippet(snippet.id);
    expect(exported).not.toBeNull();
    expect(exported!.version).toBe(SNIPPET_VERSION);
    expect(exported!.snippet).toEqual(snippet);
  });

  it('should return null for non-existent export', () => {
    expect(manager.exportSnippet('non-existent')).toBeNull();
  });

  it('should import a snippet export', () => {
    const snippet = createSnippet('Original', sampleContent);
    const exportData = { version: SNIPPET_VERSION, snippet };

    const imported = manager.importSnippet(exportData);
    expect(imported.name).toBe('Original');
    expect(imported.variableNames).toEqual(['name', 'email']);
    expect(manager.getById(imported.id)).toBeTruthy();
  });

  it('should import a bare snippet (no export wrapper)', () => {
    const bareSnippet = {
      name: 'Bare',
      content: sampleContent,
      id: 'bare-id',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
      version: SNIPPET_VERSION,
    } as any;

    const imported = manager.importSnippet(bareSnippet);
    expect(imported.name).toBe('Bare');
    expect(imported.variableNames).toEqual(['name', 'email']);
  });

  it('should re-extract variables when missing on import', () => {
    const bareSnippet = {
      name: 'No Vars',
      content: sampleContent,
      id: 'no-vars-id',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
      version: SNIPPET_VERSION,
      // Missing variables and variableNames
    } as any;

    const imported = manager.importSnippet(bareSnippet);
    expect(imported.variables).toHaveLength(2);
    expect(imported.variableNames).toEqual(['name', 'email']);
  });

  it('should notify subscribers on save', () => {
    const listener = vi.fn();
    manager.subscribe(listener);

    const snippet = createSnippet('Hello', sampleContent);
    manager.save(snippet);

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('should notify subscribers on delete', () => {
    const snippet = createSnippet('Hello', sampleContent);
    manager.save(snippet);

    const listener = vi.fn();
    manager.subscribe(listener);
    manager.delete(snippet.id);

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('should unsubscribe listeners', () => {
    const listener = vi.fn();
    const unsubscribe = manager.subscribe(listener);

    const snippet = createSnippet('Hello', sampleContent);
    manager.save(snippet);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    manager.delete(snippet.id);
    expect(listener).toHaveBeenCalledTimes(1); // not called again
  });

  it('should sort snippets by updatedAt descending', () => {
    const s1 = createSnippet('First', sampleContent);
    s1.updatedAt = '2024-01-01T00:00:00Z';
    const s2 = createSnippet('Second', sampleContent);
    s2.updatedAt = '2024-06-01T00:00:00Z';

    manager.save(s1);
    manager.save(s2);

    const all = manager.getAll();
    expect(all[0].name).toBe('Second');
    expect(all[1].name).toBe('First');
  });
});
