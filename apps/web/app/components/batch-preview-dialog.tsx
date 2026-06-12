import { useMutation } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { Button } from './ui/button';
import { httpPost } from '~/lib/http';
import type { Editor } from '@tiptap/core';
import { useState, useCallback } from 'react';
import { EmailPreviewIFrame } from './email-preview-iframe';
import {
  LayersIcon,
  Loader2Icon,
  AlertCircleIcon,
  CheckCircle2Icon,
  PlusIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '~/lib/classname';

type BatchPreviewDialogProps = {
  previewText?: string;
  editor: Editor | null;
};

type ScenarioError = {
  index: number;
  label: string;
  message: string;
  nodeType?: string;
};

type ScenarioResult =
  | { index: number; label: string; status: 'success'; html: string }
  | { index: number; label: string; status: 'error'; error: ScenarioError };

type BatchResponse = {
  results: ScenarioResult[];
  errors: ScenarioError[];
  hasErrors: boolean;
};

const DEFAULT_SCENARIOS_JSON = JSON.stringify(
  [
    {
      label: 'Default data',
      payloads: {
        isVip: true,
        items: [{ title: 'Product A' }, { title: 'Product B' }],
      },
      variableValues: {
        name: 'Alice',
        email: 'alice@example.com',
      },
    },
    {
      label: 'Empty state',
      payloads: {
        isVip: false,
        items: [],
      },
      variableValues: {
        name: '',
        email: '',
      },
    },
  ],
  null,
  2
);

export function BatchPreviewDialog(props: BatchPreviewDialogProps) {
  const { previewText = '', editor } = props;

  const [open, setOpen] = useState(false);
  const [scenariosJson, setScenariosJson] = useState(DEFAULT_SCENARIOS_JSON);
  const [results, setResults] = useState<BatchResponse | null>(null);
  const [activeTab, setActiveTab] = useState(0);

  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      const json = editor?.getJSON();
      if (!json) {
        throw new Error('No email content to preview');
      }

      let scenarios;
      try {
        scenarios = JSON.parse(scenariosJson);
      } catch {
        throw new Error('Invalid JSON in scenarios editor');
      }

      if (!Array.isArray(scenarios) || scenarios.length === 0) {
        throw new Error('Scenarios must be a non-empty array');
      }

      return httpPost<BatchResponse>('/api/v1/emails/preview/batch', {
        content: JSON.stringify(json),
        scenarios,
        previewText,
      });
    },
    onSuccess: (data) => {
      setResults(data);
      setActiveTab(0);
      setOpen(true);

      if (data.hasErrors) {
        toast.warning(
          `${data.errors.length} of ${data.results.length} scenarios failed`
        );
      } else {
        toast.success(`All ${data.results.length} scenarios rendered successfully`);
      }
    },
    onError: (error) => {
      toast.error(error?.message || 'Failed to run batch preview');
    },
  });

  const handleRun = useCallback(() => {
    if (!editor) {
      toast.error('No email content to preview');
      return;
    }
    mutate();
  }, [editor, mutate]);

  const handleAddScenario = useCallback(
    (template: Record<string, any>) => {
      try {
        const current = JSON.parse(scenariosJson);
        if (Array.isArray(current)) {
          current.push(template);
          setScenariosJson(JSON.stringify(current, null, 2));
        }
      } catch {
        toast.error('Fix JSON syntax before adding a scenario');
      }
    },
    [scenariosJson]
  );

  const activeResult = results?.results[activeTab];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md border border-black bg-white px-2 py-1 text-sm text-black hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 max-lg:w-7"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleRun();
        }}
        disabled={isPending}
      >
        {isPending ? (
          <Loader2Icon className="inline-block size-4 shrink-0 animate-spin lg:mr-1" />
        ) : (
          <LayersIcon className="inline-block size-4 shrink-0 lg:mr-1" />
        )}
        <span className="hidden lg:inline-block">Batch Preview</span>
      </DialogTrigger>

      {open && (
        <DialogContent className="z-[99999] flex max-h-[90vh] w-[95vw] max-w-[1100px] flex-col gap-0 overflow-hidden border border-gray-200 bg-white p-0 shadow-xl">
          <DialogHeader className="border-b border-gray-100 px-5 py-3">
            <DialogTitle className="flex items-center gap-2 text-base">
              <LayersIcon className="size-4" />
              Batch Scenario Preview
            </DialogTitle>
            <DialogDescription className="text-sm">
              Define multiple payload datasets and preview all scenarios at once.
              Errors in one scenario won't block others.
            </DialogDescription>
          </DialogHeader>

          <div className="flex min-h-0 grow">
            {/* Left panel — Scenario editor */}
            <div className="flex w-[420px] shrink-0 flex-col border-r border-gray-200">
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2">
                <span className="text-xs font-medium text-gray-500 uppercase">
                  Scenarios (JSON)
                </span>
                <div className="flex gap-1">
                  <Button
                    className="h-6 gap-1 px-2 text-xs"
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() =>
                      handleAddScenario({
                        label: `Scenario ${
                          (() => {
                            try {
                              return JSON.parse(scenariosJson).length + 1;
                            } catch {
                              return '?';
                            }
                          })()
                        }`,
                        payloads: {},
                        variableValues: {},
                      })
                    }
                  >
                    <PlusIcon className="size-3" />
                    Add
                  </Button>
                  <Button
                    className="h-6 gap-1 px-2 text-xs"
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() =>
                      handleAddScenario({
                        label: 'showIf test',
                        payloads: { showIfKey: true },
                      })
                    }
                  >
                    +showIf
                  </Button>
                  <Button
                    className="h-6 gap-1 px-2 text-xs"
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() =>
                      handleAddScenario({
                        label: 'repeat test',
                        payloads: { items: [{ title: 'Item 1' }] },
                      })
                    }
                  >
                    +repeat
                  </Button>
                </div>
              </div>

              <textarea
                className="grow resize-none bg-gray-50 p-4 font-mono text-xs leading-relaxed text-gray-800 focus:outline-none"
                value={scenariosJson}
                onChange={(e) => setScenariosJson(e.target.value)}
                spellCheck={false}
                placeholder='[{"label":"Scenario 1","payloads":{...},"variableValues":{...}}]'
              />

              <div className="border-t border-gray-100 p-3">
                <Button
                  className="w-full gap-1.5"
                  size="sm"
                  type="button"
                  disabled={isPending}
                  onClick={handleRun}
                >
                  {isPending ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <LayersIcon className="size-4" />
                  )}
                  {isPending ? 'Running...' : 'Run Batch Preview'}
                </Button>
              </div>
            </div>

            {/* Right panel — Results */}
            <div className="flex min-w-0 grow flex-col">
              {results ? (
                <>
                  {/* Error summary */}
                  {results.hasErrors && (
                    <div className="flex items-center gap-2 border-b border-red-100 bg-red-50 px-4 py-2">
                      <AlertCircleIcon className="size-4 shrink-0 text-red-500" />
                      <span className="text-sm text-red-700">
                        {results.errors.length} of {results.results.length}{' '}
                        scenario{results.results.length !== 1 ? 's' : ''} failed
                      </span>
                      <details className="ml-auto">
                        <summary className="cursor-pointer text-xs text-red-600 hover:text-red-800">
                          Details
                        </summary>
                        <ul className="mt-1 space-y-1 pl-4">
                          {results.errors.map((err) => (
                            <li
                              key={err.index}
                              className="text-xs text-red-600"
                            >
                              <strong>[{err.label}]</strong>{ '}'}
                              {err.nodeType && (
                                <span className="ml-1 rounded bg-red-100 px-1 py-0.5 text-[10px] font-mono">
                                  {err.nodeType}
                                </span>
                              )}
                              {' '}{err.message}
                            </li>
                          ))}
                        </ul>
                      </details>
                    </div>
                  )}

                  {/* Tab bar */}
                  <div className="flex overflow-x-auto border-b border-gray-200 bg-gray-50">
                    {results.results.map((r, i) => (
                      <button
                        key={i}
                        className={cn(
                          'flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors',
                          activeTab === i
                            ? 'border-black text-black'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                        )}
                        type="button"
                        onClick={() => setActiveTab(i)}
                      >
                        {r.status === 'success' ? (
                          <CheckCircle2Icon className="size-3 text-green-500" />
                        ) : (
                          <AlertCircleIcon className="size-3 text-red-500" />
                        )}
                        {r.label}
                      </button>
                    ))}
                  </div>

                  {/* Active tab content */}
                  <div className="min-h-0 grow overflow-auto">
                    {activeResult?.status === 'success' ? (
                      <div className="relative h-full">
                        <EmailPreviewIFrame
                          wrapperClassName="h-full w-full"
                          className="h-full w-full"
                          innerHTML={activeResult.html}
                        />
                      </div>
                    ) : activeResult?.status === 'error' ? (
                      <div className="flex flex-col items-center justify-center gap-4 p-8 text-center">
                        <AlertCircleIcon className="size-10 text-red-400" />
                        <div>
                          <h3 className="text-sm font-medium text-gray-900">
                            Scenario "{activeResult.label}" failed
                          </h3>
                          <p className="mt-1 text-sm text-gray-500">
                            {activeResult.error.message}
                          </p>
                          {activeResult.error.nodeType && (
                            <span className="mt-2 inline-block rounded bg-red-100 px-2 py-0.5 font-mono text-xs text-red-700">
                              node: {activeResult.error.nodeType}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-gray-400">
                        Select a scenario tab to view results
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex grow flex-col items-center justify-center gap-3 text-center">
                  <LayersIcon className="size-10 text-gray-300" />
                  <div>
                    <h3 className="text-sm font-medium text-gray-700">
                      No results yet
                    </h3>
                    <p className="mt-1 max-w-xs text-xs text-gray-400">
                      Define your scenarios in the JSON editor on the left,
                      then click "Run Batch Preview" to render all of them at
                      once.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
