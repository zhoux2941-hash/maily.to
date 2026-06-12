import type { Editor } from '@tiptap/core';
import { useEffect, useState } from 'react';
import { evaluate, getDeclaredVariables, type QaReport } from '~/lib/qa';

/**
 * Live, document-phase QA for the editor. Subscribes to the editor's `update`
 * event and re-runs the SAME rule engine used by preview/send, but filtered to
 * `phases: ['document']`. Rendered-only rules (e.g. max-rendered-size) show up
 * in `report.deferredRuleIds` as "checked on preview/send".
 */
export function useTemplateQa(editor: Editor | null): QaReport | null {
  const [report, setReport] = useState<QaReport | null>(null);

  useEffect(() => {
    if (!editor) {
      setReport(null);
      return;
    }

    const run = () => {
      setReport(
        evaluate(editor.getJSON(), {
          phases: ['document'],
          declaredVariables: getDeclaredVariables(),
        })
      );
    };

    run();
    editor.on('update', run);
    return () => {
      editor.off('update', run);
    };
  }, [editor]);

  return report;
}
