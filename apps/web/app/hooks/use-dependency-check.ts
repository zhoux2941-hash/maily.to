import { useCallback, useState } from 'react';
import type { Editor } from '@tiptap/core';
import type { DependencyReport } from '@maily-to/render';
import { httpPost } from '~/lib/http';

type PreviewResponse = {
  html: string;
  dependencyReport: DependencyReport;
};

type UseDependencyCheckOptions = {
  editor: Editor | null;
  previewText?: string;
};

export function useDependencyCheck(opts: UseDependencyCheckOptions) {
  const { editor, previewText = '' } = opts;
  const [lastReport, setLastReport] = useState<DependencyReport | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const runCheck = useCallback(async (): Promise<DependencyReport | null> => {
    const json = editor?.getJSON();
    if (!json) return null;

    setIsChecking(true);
    try {
      const resp = await httpPost<PreviewResponse>(
        '/api/v1/emails/preview',
        {
          content: JSON.stringify(json),
          previewText,
        }
      );
      const report = resp.dependencyReport ?? null;
      setLastReport(report);
      return report;
    } finally {
      setIsChecking(false);
    }
  }, [editor, previewText]);

  return {
    runCheck,
    lastReport,
    isChecking,
    hasErrors: (lastReport?.summary.errors ?? 0) > 0,
    hasWarnings: (lastReport?.summary.warnings ?? 0) > 0,
  };
}
