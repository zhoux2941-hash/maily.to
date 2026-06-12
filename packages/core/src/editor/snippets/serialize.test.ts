import { exportSnippets, importSnippets } from './serialize';
import { LocalStorageSnippetStore } from './store';
import { SNIPPET_FILE_VERSION, type MailySnippet } from './types';

function makeSnippet(id: string, name: string): MailySnippet {
  return {
    version: SNIPPET_FILE_VERSION,
    id,
    name,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    content: {
      type: 'section',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'variable', attrs: { id: 'discount' } }],
        },
      ],
    },
    variables: ['discount'],
  };
}

describe('exportSnippets / importSnippets', () => {
  it('round-trips snippets', () => {
    const snippets = [makeSnippet('a', 'A'), makeSnippet('b', 'B')];
    const json = exportSnippets(snippets);
    expect(importSnippets(json)).toEqual(snippets);
  });

  it('throws on malformed JSON', () => {
    expect(() => importSnippets('{not json')).toThrow(/not valid JSON/);
  });

  it('throws on unsupported version', () => {
    const json = JSON.stringify({ version: 999, snippets: [] });
    expect(() => importSnippets(json)).toThrow(/Unsupported snippet file version/);
  });

  it('throws when snippets is not an array', () => {
    const json = JSON.stringify({ version: SNIPPET_FILE_VERSION, snippets: {} });
    expect(() => importSnippets(json)).toThrow(/must be an array/);
  });

  it('throws when a snippet is missing required fields', () => {
    const json = JSON.stringify({
      version: SNIPPET_FILE_VERSION,
      snippets: [{ id: 'x', name: 'x' }],
    });
    expect(() => importSnippets(json)).toThrow(/missing "content"/);
  });

  it('regenerates duplicate ids within a file', () => {
    const json = JSON.stringify({
      version: SNIPPET_FILE_VERSION,
      snippets: [makeSnippet('dup', 'A'), makeSnippet('dup', 'B')],
    });
    const result = importSnippets(json);
    expect(result[0].id).toBe('dup');
    expect(result[1].id).not.toBe('dup');
  });

  it('recomputes variables when absent', () => {
    const snippet = makeSnippet('a', 'A');
    delete (snippet as any).variables;
    const json = JSON.stringify({
      version: SNIPPET_FILE_VERSION,
      snippets: [snippet],
    });
    expect(importSnippets(json)[0].variables).toEqual(['discount']);
  });
});

describe('LocalStorageSnippetStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('saves, lists, gets and removes snippets', () => {
    const store = new LocalStorageSnippetStore('test:snippets');
    const snippet = makeSnippet('a', 'A');

    store.save(snippet);
    expect(store.list()).toEqual([snippet]);
    expect(store.get('a')).toEqual(snippet);

    store.remove('a');
    expect(store.list()).toEqual([]);
  });

  it('keeps a stable snapshot reference until a mutation', () => {
    const store = new LocalStorageSnippetStore('test:snippets');
    const first = store.list();
    expect(store.list()).toBe(first);

    store.save(makeSnippet('a', 'A'));
    expect(store.list()).not.toBe(first);
  });

  it('upserts by id', () => {
    const store = new LocalStorageSnippetStore('test:snippets');
    store.save(makeSnippet('a', 'A'));
    store.save({ ...makeSnippet('a', 'A renamed') });
    expect(store.list()).toHaveLength(1);
    expect(store.get('a')?.name).toBe('A renamed');
  });

  it('persists to localStorage and reloads in a new instance', () => {
    const store = new LocalStorageSnippetStore('test:snippets');
    store.save(makeSnippet('a', 'A'));

    const raw = window.localStorage.getItem('test:snippets');
    expect(raw).toBeTruthy();

    const reloaded = new LocalStorageSnippetStore('test:snippets');
    expect(reloaded.get('a')?.name).toBe('A');
  });

  it('notifies subscribers on change and stops after unsubscribe', () => {
    const store = new LocalStorageSnippetStore('test:snippets');
    let calls = 0;
    const unsubscribe = store.subscribe(() => {
      calls += 1;
    });

    store.save(makeSnippet('a', 'A'));
    expect(calls).toBe(1);

    unsubscribe();
    store.save(makeSnippet('b', 'B'));
    expect(calls).toBe(1);
  });
});
