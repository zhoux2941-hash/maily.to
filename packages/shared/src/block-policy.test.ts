import { describe, expect, it } from 'vitest';
import {
  countBlockTypes,
  isBlockDisabled,
  isBlockOnce,
  validateBlockPolicy,
  type BlockPolicy,
  type PolicyDocNode,
} from './block-policy';

const doc = (content: PolicyDocNode[]): PolicyDocNode => ({
  type: 'doc',
  content,
});

const para = (): PolicyDocNode => ({ type: 'paragraph' });
const button = (): PolicyDocNode => ({ type: 'button' });
const logo = (): PolicyDocNode => ({ type: 'logo' });
const footer = (): PolicyDocNode => ({ type: 'footer' });

describe('countBlockTypes', () => {
  it('counts top-level nodes', () => {
    const counts = countBlockTypes(doc([para(), para(), footer()]));
    expect(counts.paragraph).toBe(2);
    expect(counts.footer).toBe(1);
  });

  it('recurses into nested content (columns / section)', () => {
    const tree = doc([
      {
        type: 'columns',
        content: [
          { type: 'column', content: [{ type: 'image' }] },
          { type: 'column', content: [{ type: 'image' }, button()] },
        ],
      },
      { type: 'section', content: [button()] },
    ]);

    const counts = countBlockTypes(tree);
    expect(counts.columns).toBe(1);
    expect(counts.column).toBe(2);
    expect(counts.image).toBe(2);
    expect(counts.button).toBe(2);
    expect(counts.section).toBe(1);
  });

  it('handles empty / nullish input', () => {
    expect(countBlockTypes(undefined)).toEqual({});
    expect(countBlockTypes(null)).toEqual({});
    expect(countBlockTypes({ type: 'doc', content: [] })).toEqual({ doc: 1 });
  });
});

describe('validateBlockPolicy', () => {
  it('flags a missing required block', () => {
    const policy: BlockPolicy = { required: ['footer'] };
    const issues = validateBlockPolicy(doc([para()]), policy);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      code: 'required-missing',
      blockType: 'footer',
      severity: 'error',
    });
  });

  it('passes when the required block is present (even nested)', () => {
    const policy: BlockPolicy = { required: ['footer'] };
    const tree = doc([{ type: 'section', content: [footer()] }]);
    expect(validateBlockPolicy(tree, policy)).toEqual([]);
  });

  it('flags a disabled block that is present, including nested', () => {
    const policy: BlockPolicy = { disabled: ['button'] };
    const tree = doc([{ type: 'columns', content: [{ type: 'column', content: [button()] }] }]);
    const issues = validateBlockPolicy(tree, policy);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      code: 'disabled-present',
      blockType: 'button',
      count: 1,
    });
  });

  it('flags a once-block appearing more than once', () => {
    const policy: BlockPolicy = { once: ['logo'] };
    const issues = validateBlockPolicy(doc([logo(), logo()]), policy);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      code: 'duplicate-once',
      blockType: 'logo',
      count: 2,
    });
  });

  it('allows a once-block appearing exactly once', () => {
    const policy: BlockPolicy = { once: ['logo'] };
    expect(validateBlockPolicy(doc([logo()]), policy)).toEqual([]);
  });

  it('reports multiple independent violations together', () => {
    const policy: BlockPolicy = {
      disabled: ['button'],
      once: ['logo'],
      required: ['footer'],
    };
    const tree = doc([button(), logo(), logo()]);
    const codes = validateBlockPolicy(tree, policy)
      .map((i) => i.code)
      .sort();
    expect(codes).toEqual(['disabled-present', 'duplicate-once', 'required-missing']);
  });

  it('returns no issues for an empty or missing policy', () => {
    expect(validateBlockPolicy(doc([button()]), {})).toEqual([]);
    expect(validateBlockPolicy(doc([button()]), undefined)).toEqual([]);
  });
});

describe('predicates', () => {
  it('isBlockDisabled / isBlockOnce', () => {
    const policy: BlockPolicy = { disabled: ['button'], once: ['logo'] };
    expect(isBlockDisabled(policy, 'button')).toBe(true);
    expect(isBlockDisabled(policy, 'image')).toBe(false);
    expect(isBlockOnce(policy, 'logo')).toBe(true);
    expect(isBlockOnce(policy, 'image')).toBe(false);
    expect(isBlockDisabled(undefined, 'button')).toBe(false);
  });
});
