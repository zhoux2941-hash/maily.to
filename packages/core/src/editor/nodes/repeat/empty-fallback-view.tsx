import { NodeViewProps, NodeViewWrapper, NodeViewContent } from '@tiptap/react';
import { InboxIcon } from 'lucide-react';

export function EmptyFallbackView(props: NodeViewProps) {
  const { editor } = props;

  return (
    <NodeViewWrapper
      data-type="empty-fallback"
      className="mly:relative mly:my-2 mly:rounded-md mly:border mly:border-dashed mly:border-orange-300 mly:p-3"
    >
      <div
        className="mly:mb-2 mly:flex mly:items-center mly:gap-1 mly:text-xs mly:text-orange-500"
        contentEditable={false}
      >
        <InboxIcon className="mly:size-3 mly:stroke-[2.5]" />
        <span>Empty State (shown when array is empty)</span>
      </div>
      <NodeViewContent className="is-editable" />
    </NodeViewWrapper>
  );
}
