import type { JSONContent } from '@tiptap/core';
import { remapSnippetVariables } from '@maily-to/core';
import { Maily } from './maily';

/**
 * Integration proof for the snippet namespace contract.
 *
 * `remapSnippetVariables` rewrites a snippet's *free* variable references
 * (and a repeat's own `each` / `showIfKey`, evaluated in the parent scope)
 * with a namespace prefix, while leaving *item-relative* references inside a
 * `repeat` untouched. These tests render the rewritten document through the
 * real `Maily` renderer to confirm `preview` / `send` honour the rewritten
 * contract with no renderer changes.
 */
function snippetContent(): JSONContent {
  return {
    type: 'doc',
    content: [
      {
        type: 'section',
        // free, top-level — evaluated in the host scope, gets namespaced
        attrs: { showIfKey: 'isVisible' },
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Save ' },
              // free, top-level variable — gets namespaced
              { type: 'variable', attrs: { id: 'discount', fallback: null } },
              { type: 'text', text: ' today' },
            ],
          },
          {
            type: 'repeat',
            // the collection name is resolved in the host scope -> namespaced
            attrs: { each: 'items', showIfKey: null },
            content: [
              {
                type: 'paragraph',
                content: [
                  // item-relative — its data comes from the namespaced
                  // collection's items, so it MUST stay bare
                  { type: 'variable', attrs: { id: 'name', fallback: null } },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}

describe('snippet render contract', () => {
  it('renders a remapped snippet using namespaced free + per-item values', async () => {
    const remapped = remapSnippetVariables(snippetContent(), 'coupon');

    const maily = new Maily(remapped);
    maily.setVariableValues({ coupon__discount: '20% OFF' });
    maily.setPayloadValues({
      coupon__isVisible: true,
      coupon__items: [{ name: 'Alice' }, { name: 'Bob' }],
    });

    const html = await maily.render();

    // free variable resolves under the namespaced key
    expect(html).toContain('20% OFF');
    // item-relative `name` resolves per loop item from the namespaced collection
    expect(html).toContain('Alice');
    expect(html).toContain('Bob');
    // nothing leaks as an unresolved placeholder
    expect(html).not.toContain('{{discount}}');
    expect(html).not.toContain('{{coupon__discount}}');
    expect(html).not.toContain('{{name}}');
  });

  it('honours the namespaced showIfKey to gate the section', async () => {
    const remapped = remapSnippetVariables(snippetContent(), 'promo');

    const maily = new Maily(remapped);
    maily.setVariableValues({ promo__discount: '20% OFF' });
    maily.setPayloadValues({
      promo__isVisible: false,
      promo__items: [{ name: 'Alice' }],
    });

    const html = await maily.render();

    // the section is hidden because its namespaced showIfKey is falsy
    expect(html).not.toContain('20% OFF');
    expect(html).not.toContain('Alice');
  });

  it('isolates the snippet collection from a host-template key of the same name', async () => {
    const remapped = remapSnippetVariables(snippetContent(), 'coupon');

    const maily = new Maily(remapped);
    maily.setVariableValues({ coupon__discount: '20% OFF' });
    maily.setPayloadValues({
      coupon__isVisible: true,
      // simulates a host template that already owns `items`
      items: [{ name: 'HostAlice' }],
      // the snippet's own, namespaced collection
      coupon__items: [{ name: 'SnippetBob' }],
    });

    const html = await maily.render();

    // the snippet renders from its namespaced collection, not the host's
    expect(html).toContain('SnippetBob');
    expect(html).not.toContain('HostAlice');
  });
});
