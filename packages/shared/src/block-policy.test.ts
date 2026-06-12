import {
  validateBlockPolicy,
  canInsertBlockType,
  filterContentByBlockPolicy,
  BlockPolicySchema,
  BlockPolicy,
  JSONContentLike,
} from './block-policy';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function doc(...children: JSONContentLike[]): JSONContentLike {
  return { type: 'doc', content: children };
}

function node(type: string, ...children: JSONContentLike[]): JSONContentLike {
  return children.length ? { type, content: children } : { type };
}

function columns(...children: JSONContentLike[]): JSONContentLike {
  return {
    type: 'columns',
    content: children.map((c) => ({
      type: 'column',
      content: [c],
    })),
  };
}

// ---------------------------------------------------------------------------
// validateBlockPolicy
// ---------------------------------------------------------------------------

describe('validateBlockPolicy', () => {
  it('returns no violations for empty policy', () => {
    const document = doc(node('paragraph'), node('heading'));
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: [],
      requiredBlocks: [],
    };

    const violations = validateBlockPolicy(document, policy);
    expect(violations).toEqual([]);
  });

  it('detects disabled blocks at top level', () => {
    const document = doc(node('paragraph'), node('image'));
    const policy: BlockPolicy = {
      disabledBlocks: ['image'],
      uniqueBlocks: [],
      requiredBlocks: [],
    };

    const violations = validateBlockPolicy(document, policy);
    expect(violations).toHaveLength(1);
    expect(violations[0].kind).toBe('disabled');
    expect(violations[0].blockType).toBe('image');
  });

  it('detects disabled blocks nested inside containers', () => {
    const document = doc(
      node('paragraph'),
      node('section', node('image'))
    );
    const policy: BlockPolicy = {
      disabledBlocks: ['image'],
      uniqueBlocks: [],
      requiredBlocks: [],
    };

    const violations = validateBlockPolicy(document, policy);
    expect(violations).toHaveLength(1);
    expect(violations[0].kind).toBe('disabled');
    expect(violations[0].blockType).toBe('image');
  });

  it('detects disabled blocks deeply nested in columns', () => {
    const document = doc(columns(node('spacer'), node('button')));
    const policy: BlockPolicy = {
      disabledBlocks: ['button'],
      uniqueBlocks: [],
      requiredBlocks: [],
    };

    const violations = validateBlockPolicy(document, policy);
    expect(violations).toHaveLength(1);
    expect(violations[0].kind).toBe('disabled');
    expect(violations[0].blockType).toBe('button');
  });

  it('detects excess unique blocks', () => {
    const document = doc(node('spacer'), node('spacer'));
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: ['spacer'],
      requiredBlocks: [],
    };

    const violations = validateBlockPolicy(document, policy);
    expect(violations).toHaveLength(1);
    expect(violations[0].kind).toBe('unique-exceeded');
    expect(violations[0].blockType).toBe('spacer');
  });

  it('does not flag single unique block', () => {
    const document = doc(node('paragraph'), node('spacer'));
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: ['spacer'],
      requiredBlocks: [],
    };

    const violations = validateBlockPolicy(document, policy);
    expect(violations).toEqual([]);
  });

  it('counts unique blocks inside layout wrappers as top-level', () => {
    const document = doc(
      node('spacer'),
      columns(node('spacer'))
    );
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: ['spacer'],
      requiredBlocks: [],
    };

    const violations = validateBlockPolicy(document, policy);
    expect(violations).toHaveLength(1);
    expect(violations[0].kind).toBe('unique-exceeded');
  });

  it('detects missing required blocks', () => {
    const document = doc(node('paragraph'));
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: [],
      requiredBlocks: ['footer'],
    };

    const violations = validateBlockPolicy(document, policy);
    expect(violations).toHaveLength(1);
    expect(violations[0].kind).toBe('required-missing');
    expect(violations[0].blockType).toBe('footer');
  });

  it('does not flag present required blocks', () => {
    const document = doc(node('paragraph'), node('footer'));
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: [],
      requiredBlocks: ['footer'],
    };

    const violations = validateBlockPolicy(document, policy);
    expect(violations).toEqual([]);
  });

  it('counts required blocks inside columns as top-level', () => {
    const document = doc(columns(node('footer')));
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: [],
      requiredBlocks: ['footer'],
    };

    const violations = validateBlockPolicy(document, policy);
    expect(violations).toEqual([]);
  });

  it('detects multiple violation types simultaneously', () => {
    const document = doc(
      node('image'),
      node('spacer'),
      node('spacer')
    );
    const policy: BlockPolicy = {
      disabledBlocks: ['image'],
      uniqueBlocks: ['spacer'],
      requiredBlocks: ['footer'],
    };

    const violations = validateBlockPolicy(document, policy);
    expect(violations).toHaveLength(3);

    const kinds = violations.map((v) => v.kind);
    expect(kinds).toContain('disabled');
    expect(kinds).toContain('unique-exceeded');
    expect(kinds).toContain('required-missing');
  });
});

// ---------------------------------------------------------------------------
// canInsertBlockType
// ---------------------------------------------------------------------------

describe('canInsertBlockType', () => {
  it('allows insertion when no policy constraints', () => {
    const document = doc(node('paragraph'));
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: [],
      requiredBlocks: [],
    };

    expect(canInsertBlockType('image', document, policy)).toBe(true);
  });

  it('blocks insertion of disabled block types', () => {
    const document = doc(node('paragraph'));
    const policy: BlockPolicy = {
      disabledBlocks: ['image'],
      uniqueBlocks: [],
      requiredBlocks: [],
    };

    expect(canInsertBlockType('image', document, policy)).toBe(false);
  });

  it('blocks insertion of unique block that already exists', () => {
    const document = doc(node('spacer'));
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: ['spacer'],
      requiredBlocks: [],
    };

    expect(canInsertBlockType('spacer', document, policy)).toBe(false);
  });

  it('allows insertion of unique block that does not exist yet', () => {
    const document = doc(node('paragraph'));
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: ['spacer'],
      requiredBlocks: [],
    };

    expect(canInsertBlockType('spacer', document, policy)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// filterContentByBlockPolicy
// ---------------------------------------------------------------------------

describe('filterContentByBlockPolicy', () => {
  it('returns document unchanged when no violations', () => {
    const document = doc(node('paragraph'), node('heading'));
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: [],
      requiredBlocks: [],
    };

    const result = filterContentByBlockPolicy(document, policy);
    expect(result).toEqual(document);
  });

  it('strips disabled block types from top level', () => {
    const document = doc(node('paragraph'), node('image'), node('heading'));
    const policy: BlockPolicy = {
      disabledBlocks: ['image'],
      uniqueBlocks: [],
      requiredBlocks: [],
    };

    const result = filterContentByBlockPolicy(document, policy);
    expect(result.content).toHaveLength(2);
    expect(result.content?.[0].type).toBe('paragraph');
    expect(result.content?.[1].type).toBe('heading');
  });

  it('strips disabled block types from nested containers', () => {
    const document = doc(
      node('paragraph'),
      node('section', node('image'), node('heading'))
    );
    const policy: BlockPolicy = {
      disabledBlocks: ['image'],
      uniqueBlocks: [],
      requiredBlocks: [],
    };

    const result = filterContentByBlockPolicy(document, policy);
    const section = result.content?.[1];
    expect(section?.content).toHaveLength(1);
    expect(section?.content?.[0].type).toBe('heading');
  });

  it('keeps only first occurrence of unique blocks', () => {
    const document = doc(node('spacer'), node('paragraph'), node('spacer'));
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: ['spacer'],
      requiredBlocks: [],
    };

    const result = filterContentByBlockPolicy(document, policy);
    expect(result.content).toHaveLength(2);
    expect(result.content?.[0].type).toBe('spacer');
    expect(result.content?.[1].type).toBe('paragraph');
  });

  it('handles combined disabled + unique filtering', () => {
    const document = doc(
      node('image'),
      node('spacer'),
      node('paragraph'),
      node('spacer')
    );
    const policy: BlockPolicy = {
      disabledBlocks: ['image'],
      uniqueBlocks: ['spacer'],
      requiredBlocks: [],
    };

    const result = filterContentByBlockPolicy(document, policy);
    expect(result.content).toHaveLength(2);
    expect(result.content?.[0].type).toBe('spacer');
    expect(result.content?.[1].type).toBe('paragraph');
  });

  it('does not auto-insert required blocks', () => {
    const document = doc(node('paragraph'));
    const policy: BlockPolicy = {
      disabledBlocks: [],
      uniqueBlocks: [],
      requiredBlocks: ['footer'],
    };

    const result = filterContentByBlockPolicy(document, policy);
    expect(result.content).toHaveLength(1);
    expect(result.content?.[0].type).toBe('paragraph');
  });
});

// ---------------------------------------------------------------------------
// BlockPolicySchema
// ---------------------------------------------------------------------------

describe('BlockPolicySchema', () => {
  it('provides defaults for missing fields', () => {
    const result = BlockPolicySchema.parse({});
    expect(result).toEqual({
      disabledBlocks: [],
      uniqueBlocks: [],
      requiredBlocks: [],
    });
  });

  it('accepts valid policy', () => {
    const result = BlockPolicySchema.parse({
      disabledBlocks: ['image'],
      uniqueBlocks: ['spacer'],
      requiredBlocks: ['footer'],
    });
    expect(result.disabledBlocks).toEqual(['image']);
    expect(result.uniqueBlocks).toEqual(['spacer']);
    expect(result.requiredBlocks).toEqual(['footer']);
  });
});
