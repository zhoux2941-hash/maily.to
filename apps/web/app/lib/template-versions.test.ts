import { beforeEach, describe, it, expect } from 'vitest';
import type { EditorThemeOptions } from '@maily-to/shared';
import {
  addVersion,
  buildSnapshot,
  copyTemplateData,
  getTemplateTheme,
  getVersion,
  listVersions,
  setTemplateTheme,
  stableStringify,
  type TemplateSnapshot,
} from './template-versions';

const themeA: EditorThemeOptions = {
  container: { backgroundColor: '#ffffff' },
  font: null,
};
const themeB: EditorThemeOptions = {
  container: { backgroundColor: '#000000' },
  font: null,
};

const ID = 'template-1';

function snap(subject: string): TemplateSnapshot {
  return buildSnapshot({
    subject,
    previewText: 'preview',
    content: { type: 'doc', content: [] },
    theme: themeA,
  });
}

beforeEach(() => {
  localStorage.clear();
});

describe('stableStringify', () => {
  it('produces the same output regardless of key order', () => {
    expect(stableStringify({ b: 1, a: 2, c: { y: 1, x: 2 } })).toBe(
      stableStringify({ c: { x: 2, y: 1 }, a: 2, b: 1 })
    );
  });

  it('preserves array order', () => {
    expect(stableStringify([3, 1, 2])).toBe('[\n  3,\n  1,\n  2\n]');
  });
});

describe('buildSnapshot', () => {
  it('stably serializes content and passes other fields through', () => {
    const built = buildSnapshot({
      subject: 'Hello',
      previewText: 'Preview',
      content: { b: 1, a: 2 },
      theme: themeA,
    });

    expect(built.subject).toBe('Hello');
    expect(built.previewText).toBe('Preview');
    expect(built.theme).toEqual(themeA);
    expect(built.content).toBe(stableStringify({ a: 2, b: 1 }));
  });
});

describe('version store', () => {
  it('returns an empty list when there is no history', () => {
    expect(listVersions(ID)).toEqual([]);
  });

  it('records versions newest-first with an id and createdAt', () => {
    const first = addVersion(ID, snap('v1'));
    const second = addVersion(ID, snap('v2'));

    expect(first?.id).toBeTruthy();
    expect(first?.createdAt).toBeTruthy();

    const list = listVersions(ID);
    expect(list).toHaveLength(2);
    expect(list[0].subject).toBe('v2');
    expect(list[1].subject).toBe('v1');
    expect(list[0].id).toBe(second?.id);
  });

  it('dedupes against the latest snapshot', () => {
    const first = addVersion(ID, snap('same'));
    const second = addVersion(ID, snap('same'));

    expect(second?.id).toBe(first?.id);
    expect(listVersions(ID)).toHaveLength(1);
  });

  it('caps history at 50 entries and keeps the newest', () => {
    for (let i = 0; i < 55; i++) {
      addVersion(ID, snap(`v${i}`));
    }

    const list = listVersions(ID);
    expect(list).toHaveLength(50);
    expect(list[0].subject).toBe('v54');
  });

  it('finds a version by id', () => {
    const version = addVersion(ID, snap('findme'));
    expect(getVersion(ID, version!.id)?.subject).toBe('findme');
    expect(getVersion(ID, 'missing')).toBeUndefined();
  });
});

describe('template theme store', () => {
  it('round-trips a theme', () => {
    setTemplateTheme(ID, themeB);
    expect(getTemplateTheme(ID)).toEqual(themeB);
  });

  it('returns null when no theme is stored', () => {
    expect(getTemplateTheme('unknown')).toBeNull();
  });

  it('copies a theme from one template to another (duplicate)', () => {
    setTemplateTheme('source', themeB);
    copyTemplateData('source', 'target');
    expect(getTemplateTheme('target')).toEqual(themeB);
  });
});

describe('missing template id guards', () => {
  it('no-ops without throwing', () => {
    expect(addVersion(null, snap('x'))).toBeNull();
    expect(listVersions(null)).toEqual([]);
    expect(getTemplateTheme(undefined)).toBeNull();
  });
});
