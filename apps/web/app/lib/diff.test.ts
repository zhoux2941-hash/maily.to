import { describe, it, expect } from 'vitest';
import { diffLines, hasChanges } from './diff';

describe('diffLines', () => {
  it('marks identical content as all equal', () => {
    const text = 'line1\nline2\nline3';
    expect(diffLines(text, text)).toEqual([
      { type: 'equal', value: 'line1' },
      { type: 'equal', value: 'line2' },
      { type: 'equal', value: 'line3' },
    ]);
  });

  it('diffs a single-line field (e.g. subject)', () => {
    expect(diffLines('Old subject', 'New subject')).toEqual([
      { type: 'remove', value: 'Old subject' },
      { type: 'add', value: 'New subject' },
    ]);
  });

  it('keeps surrounding lines equal and only diffs the changed line', () => {
    const a = 'line1\nline2\nline3';
    const b = 'line1\nline2-changed\nline3';
    expect(diffLines(a, b)).toEqual([
      { type: 'equal', value: 'line1' },
      { type: 'remove', value: 'line2' },
      { type: 'add', value: 'line2-changed' },
      { type: 'equal', value: 'line3' },
    ]);
  });

  it('detects pure additions', () => {
    expect(diffLines('a', 'a\nb')).toEqual([
      { type: 'equal', value: 'a' },
      { type: 'add', value: 'b' },
    ]);
  });

  it('detects pure removals', () => {
    expect(diffLines('a\nb', 'a')).toEqual([
      { type: 'equal', value: 'a' },
      { type: 'remove', value: 'b' },
    ]);
  });
});

describe('hasChanges', () => {
  it('is false for identical strings', () => {
    expect(hasChanges('same', 'same')).toBe(false);
  });

  it('is true for differing strings', () => {
    expect(hasChanges('a', 'b')).toBe(true);
  });
});
