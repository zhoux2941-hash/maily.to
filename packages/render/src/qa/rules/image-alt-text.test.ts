import { imageAltText } from './image-alt-text';

describe('imageAltText', () => {
  const ctx = (content: any) => ({ content });

  it('should pass when all images have alt text', () => {
    const result = imageAltText.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: { src: 'https://example.com/img.png', alt: 'A photo' },
          },
        ],
      })
    );
    expect(result).toHaveLength(0);
  });

  it('should fail when image has empty alt', () => {
    const result = imageAltText.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: { src: 'https://example.com/img.png', alt: '' },
          },
        ],
      })
    );
    expect(result).toHaveLength(1);
    expect(result[0].ruleId).toBe('image-alt-text');
    expect(result[0].severity).toBe('error');
    expect(result[0].nodeType).toBe('image');
  });

  it('should fail when image has no alt attribute at all', () => {
    const result = imageAltText.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: { src: 'https://example.com/img.png' },
          },
        ],
      })
    );
    expect(result).toHaveLength(1);
  });

  it('should fail when image alt is whitespace only', () => {
    const result = imageAltText.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: { src: 'https://example.com/img.png', alt: '   ' },
          },
        ],
      })
    );
    expect(result).toHaveLength(1);
  });

  it('should check inlineImage nodes', () => {
    const result = imageAltText.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'inlineImage',
                attrs: { src: 'icon.png', alt: '' },
              },
            ],
          },
        ],
      })
    );
    expect(result).toHaveLength(1);
    expect(result[0].nodeType).toBe('inlineImage');
  });

  it('should report multiple violations for multiple images', () => {
    const result = imageAltText.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: { src: 'a.png', alt: '' },
          },
          {
            type: 'image',
            attrs: { src: 'b.png' },
          },
          {
            type: 'image',
            attrs: { src: 'c.png', alt: 'Good alt text' },
          },
        ],
      })
    );
    expect(result).toHaveLength(2);
  });

  it('should pass when no images exist', () => {
    const result = imageAltText.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'No images here' }],
          },
        ],
      })
    );
    expect(result).toHaveLength(0);
  });
});
