import { describe, it, expect } from 'vitest';
import { validateTemplate } from './validate';
import { Maily, renderWithErrors } from './index';
import { TemplateErrorCode } from '@maily-to/shared';

describe('validateTemplate', () => {
  it('should return no errors for a valid template', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: { nodeId: 'abc123' },
          content: [{ type: 'text', text: 'Hello' }],
        },
      ],
    };

    const errors = validateTemplate(content);
    expect(errors).toEqual([]);
  });

  it('should report unknown node type', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'unknownNode',
          attrs: { nodeId: 'xyz' },
        },
      ],
    };

    const errors = validateTemplate(content);
    expect(errors).toHaveLength(1);
    expect(errors[0].code).toBe(TemplateErrorCode.V_UNKNOWN_NODE_TYPE);
    expect(errors[0].severity).toBe('error');
    expect(errors[0].location.nodeId).toBe('xyz');
    expect(errors[0].location.path).toEqual([0]);
  });

  it('should report repeat without each attribute', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: { nodeId: 'r1' },
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x' }] }],
        },
      ],
    };

    const errors = validateTemplate(content);
    expect(errors).toHaveLength(1);
    expect(errors[0].code).toBe(TemplateErrorCode.V_INVALID_REPEAT_EACH);
    expect(errors[0].severity).toBe('error');
  });

  it('should report repeat with valid each but unavailable variable', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: { nodeId: 'r2', each: 'items' },
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x' }] }],
        },
      ],
    };

    const errors = validateTemplate(content, {
      availableVariables: new Set(['other']),
    });
    expect(errors).toHaveLength(1);
    expect(errors[0].code).toBe(TemplateErrorCode.V_INVALID_REPEAT_EACH);
    expect(errors[0].severity).toBe('warning');
  });

  it('should report button without URL', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: { nodeId: 'b1', text: 'Click me' },
        },
      ],
    };

    const errors = validateTemplate(content);
    expect(errors).toHaveLength(1);
    expect(errors[0].code).toBe(TemplateErrorCode.V_MISSING_REQUIRED_ATTR);
    expect(errors[0].severity).toBe('warning');
  });

  it('should report image without src', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: { nodeId: 'i1' },
        },
      ],
    };

    const errors = validateTemplate(content);
    expect(errors).toHaveLength(1);
    expect(errors[0].code).toBe(TemplateErrorCode.V_MISSING_REQUIRED_ATTR);
  });

  it('should report required variable without fallback when not in available vars', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'variable',
              attrs: { nodeId: 'v1', id: 'email', required: true },
            },
          ],
        },
      ],
    };

    const errors = validateTemplate(content, {
      availableVariables: new Set(['name']),
    });
    expect(errors).toHaveLength(1);
    expect(errors[0].code).toBe(TemplateErrorCode.V_REQUIRED_VARIABLE);
    expect(errors[0].severity).toBe('warning');
  });

  it('should include path for nested errors', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: { nodeId: 's1' },
          content: [
            {
              type: 'columns',
              attrs: { nodeId: 'c1' },
              content: [
                {
                  type: 'column',
                  attrs: { nodeId: 'col1' },
                  content: [
                    {
                      type: 'unknownWidget',
                      attrs: { nodeId: 'uw1' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const errors = validateTemplate(content);
    expect(errors).toHaveLength(1);
    expect(errors[0].location.path).toEqual([0, 0, 0, 0]);
    expect(errors[0].location.nodeId).toBe('uw1');
  });

  it('should report malformed JSON (no doc root)', () => {
    const errors = validateTemplate({ type: 'paragraph' });
    expect(errors).toHaveLength(1);
    expect(errors[0].code).toBe(TemplateErrorCode.V_MALFORMED_JSON);
  });

  it('should report empty content', () => {
    const errors = validateTemplate({ type: 'doc', content: [] });
    expect(errors).toHaveLength(1);
    expect(errors[0].code).toBe(TemplateErrorCode.V_EMPTY_CONTENT);
    expect(errors[0].severity).toBe('warning');
  });

  it('should report showIfKey referencing unknown variable', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: { nodeId: 'p1', showIfKey: 'is_premium' },
          content: [{ type: 'text', text: 'Premium!' }],
        },
      ],
    };

    const errors = validateTemplate(content, {
      availableVariables: new Set(['name']),
    });
    expect(errors).toHaveLength(1);
    expect(errors[0].code).toBe(TemplateErrorCode.V_INVALID_ATTR_VALUE);
    expect(errors[0].severity).toBe('info');
  });
});

describe('renderWithErrors', () => {
  it('should return html with no errors for valid template', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Hello World' }],
        },
      ],
    };

    const result = await renderWithErrors(content);
    expect(result.html).toBeDefined();
    expect(result.errors).toEqual([]);
  });

  it('should return errors for unknown node type', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'totallyFakeNode',
          attrs: { nodeId: 'bad1' },
        },
      ],
    };

    const result = await renderWithErrors(content);
    expect(result.html).toBeUndefined();
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0].code).toBe(TemplateErrorCode.V_UNKNOWN_NODE_TYPE);
  });

  it('should collect render-time errors', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: { nodeId: 'r1', each: 'items' },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'item' }],
            },
          ],
        },
      ],
    };

    const maily = new Maily(content);
    // Set a non-array payload for "items" to trigger R_RENDER_EXCEPTION
    maily.setPayloadValue('items', 'not-an-array' as any);
    const result = await maily.renderWithErrors();

    expect(result.errors.some((e) => e.code === TemplateErrorCode.R_RENDER_EXCEPTION)).toBe(true);
  });

  it('should not break existing render() function', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Still works' }],
        },
      ],
    };

    // The old render() should still work and return a string
    const { render } = await import('./index');
    const html = await render(content);
    expect(typeof html).toBe('string');
    expect(html).toContain('Still works');
  });
});
