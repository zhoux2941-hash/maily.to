import { walkJSONContent, findNodes, hasNode } from './walker';

describe('walkJSONContent', () => {
  it('should visit the root node', () => {
    const root = { type: 'doc', content: [] };
    const visited: string[] = [];

    walkJSONContent(root, (node) => {
      visited.push(node.type || '');
    });

    expect(visited).toEqual(['doc']);
  });

  it('should visit all child nodes recursively', () => {
    const root = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Hello' }],
        },
        {
          type: 'footer',
          content: [{ type: 'text', text: 'Footer' }],
        },
      ],
    };
    const visited: string[] = [];

    walkJSONContent(root, (node) => {
      visited.push(node.type || '');
    });

    expect(visited).toEqual([
      'doc',
      'paragraph',
      'text',
      'footer',
      'text',
    ]);
  });

  it('should provide correct paths', () => {
    const root = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Hello' }],
        },
      ],
    };
    const paths: string[] = [];

    walkJSONContent(root, (_node, _parent, path) => {
      paths.push(path);
    });

    expect(paths).toEqual(['', 'content.0', 'content.0.content.0']);
  });

  it('should provide parent references', () => {
    const root = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }],
    };
    const parentTypes: (string | undefined)[] = [];

    walkJSONContent(root, (_node, parent) => {
      parentTypes.push(parent?.type);
    });

    expect(parentTypes).toEqual([undefined, 'doc', 'paragraph']);
  });

  it('should handle empty content arrays', () => {
    const root = { type: 'doc', content: [] };
    const visited: string[] = [];

    walkJSONContent(root, (node) => {
      visited.push(node.type || '');
    });

    expect(visited).toEqual(['doc']);
  });
});

describe('findNodes', () => {
  it('should return matching nodes with paths', () => {
    const root = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [] },
        { type: 'footer', content: [] },
      ],
    };

    const results = findNodes(root, (n) => n.type === 'footer');

    expect(results).toHaveLength(1);
    expect(results[0].node.type).toBe('footer');
    expect(results[0].path).toBe('content.1');
  });

  it('should return empty array when no matches', () => {
    const root = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [] }],
    };

    const results = findNodes(root, (n) => n.type === 'footer');
    expect(results).toHaveLength(0);
  });
});

describe('hasNode', () => {
  it('should return true when a matching node exists', () => {
    const root = {
      type: 'doc',
      content: [{ type: 'footer', content: [] }],
    };

    expect(hasNode(root, (n) => n.type === 'footer')).toBe(true);
  });

  it('should return false when no matching node exists', () => {
    const root = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [] }],
    };

    expect(hasNode(root, (n) => n.type === 'footer')).toBe(false);
  });
});
