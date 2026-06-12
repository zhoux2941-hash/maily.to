// `ensureNodeIds` lives in `@maily-to/shared`, which has no test runner of its
// own, so its unit coverage rides along here in the render package (which
// already depends on shared and runs vitest).
import { ensureNodeIds, MAILY_ID_ATTR } from '@maily-to/shared';

describe('ensureNodeIds', () => {
  it('back-fills ids on locatable nodes and descends into children', () => {
    const json = {
      type: 'doc',
      content: [
        {
          type: 'section',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'hi' }] },
          ],
        },
      ],
    };

    const result = ensureNodeIds(json);

    // mutates and returns the same object
    expect(result).toBe(json);

    const section = result.content[0] as any;
    const paragraph = section.content[0] as any;
    expect(typeof section.attrs?.[MAILY_ID_ATTR]).toBe('string');
    expect(typeof paragraph.attrs?.[MAILY_ID_ATTR]).toBe('string');
  });

  it('does not assign ids to non-locatable node types', () => {
    const json = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'hi' }] }],
    };

    ensureNodeIds(json);

    const paragraph = json.content[0] as any;
    const text = paragraph.content[0] as any;
    // `doc` and `text` are not locatable node types
    expect((json as any).attrs?.[MAILY_ID_ATTR]).toBeUndefined();
    expect(text.attrs?.[MAILY_ID_ATTR]).toBeUndefined();
  });

  it('preserves existing ids and is idempotent', () => {
    const json = {
      type: 'doc',
      content: [
        { type: 'paragraph', attrs: { mailyId: 'keep-me' }, content: [] },
        { type: 'paragraph', content: [] },
      ],
    };

    ensureNodeIds(json);
    const firstId = (json.content[0] as any).attrs?.mailyId;
    const secondId = (json.content[1] as any).attrs?.mailyId;
    expect(firstId).toBe('keep-me');
    expect(typeof secondId).toBe('string');

    // running again keeps every id stable
    ensureNodeIds(json);
    expect((json.content[0] as any).attrs?.mailyId).toBe('keep-me');
    expect((json.content[1] as any).attrs?.mailyId).toBe(secondId);
  });
});
