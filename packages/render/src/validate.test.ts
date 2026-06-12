import { Maily } from './index';

describe('validate', () => {
  it('reports a missing required variable while substituting and surfaces the mailyId', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: { mailyId: 'p1' },
          content: [{ type: 'variable', attrs: { id: 'name', mailyId: 'v1' } }],
        },
      ],
    };

    const maily = new Maily(content);
    // turn on substitution without providing a value or a fallback
    maily.setShouldReplaceVariableValues(true);
    const result = maily.validate();

    expect(result.ok).toBe(false);
    const issue = result.issues.find((i) => i.kind === 'missing-variable');
    expect(issue).toBeTruthy();
    expect(issue?.severity).toBe('error');
    expect(issue?.location.nodeId).toBe('v1');
    expect(issue?.meta?.variable).toBe('name');
  });

  it('reports repeat-not-array when the payload value is not an array', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: { each: 'items', mailyId: 'r1' },
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'row' }] },
          ],
        },
      ],
    };

    const maily = new Maily(content);
    maily.setPayloadValue('items', 'not-an-array' as any);
    const result = maily.validate();

    expect(result.ok).toBe(false);
    const issue = result.issues.find((i) => i.kind === 'repeat-not-array');
    expect(issue).toBeTruthy();
    expect(issue?.location.nodeId).toBe('r1');
  });

  it('reports repeat-missing when substituting without data for the each key', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: { each: 'items', mailyId: 'r1' },
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'row' }] },
          ],
        },
      ],
    };

    const maily = new Maily(content);
    // substitution on, but `items` is never provided
    maily.setVariableValue('unrelated', 'x');
    const result = maily.validate();

    const issue = result.issues.find((i) => i.kind === 'repeat-missing');
    expect(issue).toBeTruthy();
    expect(issue?.location.nodeId).toBe('r1');
    expect(issue?.meta?.each).toBe('items');
  });

  it('reports an unsupported node with its positional path', () => {
    const content = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'ok' }] },
        { type: 'bogusNode', attrs: {} },
      ],
    };

    const maily = new Maily(content);
    const result = maily.validate();

    expect(result.ok).toBe(false);
    const issue = result.issues.find((i) => i.kind === 'unsupported-node');
    expect(issue).toBeTruthy();
    expect(issue?.location.path).toEqual([1]);
    expect(issue?.location.nodeType).toBe('bogusNode');
  });

  it('locates an id-less node via path + breadcrumb', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'section',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'variable', attrs: { id: 'name' } }],
            },
          ],
        },
      ],
    };

    const maily = new Maily(content);
    maily.setShouldReplaceVariableValues(true);
    const result = maily.validate();

    const issue = result.issues.find((i) => i.kind === 'missing-variable');
    expect(issue).toBeTruthy();
    expect(issue?.location.nodeId).toBeUndefined();
    expect(issue?.location.path).toEqual([0, 0, 0]);
    expect(issue?.location.breadcrumb).toContain('Section');
    expect(issue?.location.breadcrumb).toContain('Variable(name)');
  });

  it('returns ok with no issues for a valid, non-substituting template', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'variable', attrs: { id: 'name', fallback: 'Buddy' } },
          ],
        },
      ],
    };

    const maily = new Maily(content);
    const result = maily.validate();

    expect(result.ok).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it('de-duplicates the same source issue across repeat iterations', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: { each: 'rows', mailyId: 'r1' },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'variable', attrs: { id: 'name', mailyId: 'v1' } }],
            },
          ],
        },
      ],
    };

    const maily = new Maily(content);
    // two items, neither provides `name`
    maily.setPayloadValue('rows', [{}, {}]);
    const result = maily.validate();

    const missing = result.issues.filter((i) => i.kind === 'missing-variable');
    expect(missing).toHaveLength(1);
    expect(missing[0]?.location.nodeId).toBe('v1');
  });
});
