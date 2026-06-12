import {
  collectVariableNames,
  extractSnippetVariables,
  generateNamespace,
  remapSnippetVariables,
  SNIPPET_NAMESPACE_SEPARATOR,
} from './variables';

/**
 * A fixture exercising every variable contract site, with both free
 * (top-level) references and item-relative references nested inside `repeat`s.
 * Returned from a factory so each test gets a pristine copy.
 */
function makeDoc() {
  return {
    type: 'doc',
    content: [
      {
        type: 'section',
        attrs: { showIfKey: 'isVisible' },
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'variable',
                attrs: { id: 'firstName', fallback: 'there' },
              },
              {
                type: 'text',
                text: 'profile',
                marks: [
                  {
                    type: 'link',
                    attrs: {
                      href: 'https://profileUrl',
                      isUrlVariable: true,
                    },
                  },
                ],
              },
              {
                type: 'text',
                text: 'home',
                marks: [
                  {
                    type: 'link',
                    attrs: {
                      href: 'https://example.com',
                      isUrlVariable: false,
                    },
                  },
                ],
              },
            ],
          },
          {
            type: 'button',
            attrs: {
              isUrlVariable: true,
              url: 'ctaUrl',
              isTextVariable: true,
              text: 'ctaText',
            },
          },
          {
            type: 'button',
            attrs: {
              isUrlVariable: false,
              url: 'https://example.com',
              isTextVariable: false,
              text: 'Click me',
            },
          },
          {
            type: 'logo',
            attrs: { isSrcVariable: true, src: 'logoSrc' },
          },
          {
            type: 'image',
            attrs: {
              isSrcVariable: true,
              src: 'imgSrc',
              isExternalLinkVariable: true,
              externalLink: 'imgLink',
            },
          },
          {
            type: 'repeat',
            attrs: { each: 'items', showIfKey: 'hasItems' },
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'variable', attrs: { id: 'name' } }],
              },
              {
                type: 'button',
                attrs: { isUrlVariable: true, url: 'rowUrl' },
              },
              {
                type: 'repeat',
                attrs: { each: 'subItems' },
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'variable', attrs: { id: 'sub' } }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}

describe('remapSnippetVariables', () => {
  it('namespaces all free contract sites', () => {
    const out = remapSnippetVariables(makeDoc(), 'coupon') as any;
    const section = out.content[0];
    const [paragraph, ctaButton, literalButton, logo, image, repeat] =
      section.content;

    // block showIfKey
    expect(section.attrs.showIfKey).toBe('coupon__isVisible');
    // variable id
    expect(paragraph.content[0].attrs.id).toBe('coupon__firstName');
    // link mark url-variable (protocol stripped, stored bare)
    expect(paragraph.content[1].marks[0].attrs.href).toBe('coupon__profileUrl');
    // button url + text variables
    expect(ctaButton.attrs.url).toBe('coupon__ctaUrl');
    expect(ctaButton.attrs.text).toBe('coupon__ctaText');
    // logo src
    expect(logo.attrs.src).toBe('coupon__logoSrc');
    // image src + externalLink
    expect(image.attrs.src).toBe('coupon__imgSrc');
    expect(image.attrs.externalLink).toBe('coupon__imgLink');
    // repeat each + showIfKey (parent-scoped)
    expect(repeat.attrs.each).toBe('coupon__items');
    expect(repeat.attrs.showIfKey).toBe('coupon__hasItems');
  });

  it('leaves literal (non-variable) references untouched', () => {
    const out = remapSnippetVariables(makeDoc(), 'coupon') as any;
    const section = out.content[0];
    const literalLink = section.content[0].content[2].marks[0];
    const literalButton = section.content[2];

    expect(literalLink.attrs.href).toBe('https://example.com');
    expect(literalButton.attrs.url).toBe('https://example.com');
    expect(literalButton.attrs.text).toBe('Click me');
  });

  it('does NOT namespace item-relative references inside a repeat', () => {
    const out = remapSnippetVariables(makeDoc(), 'coupon') as any;
    const repeat = out.content[0].content[5];

    // variable inside the loop keeps its bare (item-relative) name
    expect(repeat.content[0].content[0].attrs.id).toBe('name');
    // button url-variable inside the loop is untouched
    expect(repeat.content[1].attrs.url).toBe('rowUrl');
    // a nested repeat's `each` is itself item-relative
    const nestedRepeat = repeat.content[2];
    expect(nestedRepeat.attrs.each).toBe('subItems');
    expect(nestedRepeat.content[0].content[0].attrs.id).toBe('sub');
  });

  it('does not mutate the input document', () => {
    const doc = makeDoc();
    const before = JSON.stringify(doc);
    remapSnippetVariables(doc, 'coupon');
    expect(JSON.stringify(doc)).toBe(before);
  });

  it('returns a clone unchanged when namespace is empty', () => {
    const doc = makeDoc();
    const out = remapSnippetVariables(doc, '') as any;
    expect(out).toEqual(doc);
    expect(out).not.toBe(doc);
  });

  it('uses the configured separator', () => {
    const out = remapSnippetVariables(makeDoc(), 'ns') as any;
    expect(out.content[0].content[0].content[0].attrs.id).toBe(
      `ns${SNIPPET_NAMESPACE_SEPARATOR}firstName`
    );
  });
});

describe('extractSnippetVariables', () => {
  it('returns only free names, sorted and unique', () => {
    expect(extractSnippetVariables(makeDoc())).toEqual([
      'ctaText',
      'ctaUrl',
      'firstName',
      'hasItems',
      'imgLink',
      'imgSrc',
      'isVisible',
      'items',
      'logoSrc',
      'profileUrl',
    ]);
  });

  it('excludes item-relative names', () => {
    const vars = extractSnippetVariables(makeDoc());
    expect(vars).not.toContain('name');
    expect(vars).not.toContain('rowUrl');
    expect(vars).not.toContain('subItems');
    expect(vars).not.toContain('sub');
  });
});

describe('collectVariableNames', () => {
  it('collects every name including loop-internal ones', () => {
    const names = collectVariableNames(makeDoc());
    // free
    expect(names.has('firstName')).toBe(true);
    expect(names.has('items')).toBe(true);
    expect(names.has('profileUrl')).toBe(true);
    // loop-internal
    expect(names.has('name')).toBe(true);
    expect(names.has('rowUrl')).toBe(true);
    expect(names.has('subItems')).toBe(true);
    expect(names.has('sub')).toBe(true);
    expect(names.size).toBe(14);
  });
});

describe('generateNamespace', () => {
  it('slugifies the name', () => {
    expect(generateNamespace('My Coupon!', new Set())).toBe('mycoupon');
  });

  it('falls back to "snippet" for empty slugs', () => {
    expect(generateNamespace('!!!', new Set())).toBe('snippet');
  });

  it('bumps a numeric suffix on direct collision', () => {
    expect(generateNamespace('coupon', new Set(['coupon']))).toBe('coupon1');
    expect(generateNamespace('coupon', new Set(['coupon', 'coupon1']))).toBe(
      'coupon2'
    );
  });

  it('treats an existing prefixed name as a collision', () => {
    expect(
      generateNamespace('coupon', new Set([`coupon${SNIPPET_NAMESPACE_SEPARATOR}x`]))
    ).toBe('coupon1');
  });
});
