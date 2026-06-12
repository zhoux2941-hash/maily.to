import { useState } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  ArrowLeftIcon,
  HistoryIcon,
  Loader2Icon,
  RefreshCwIcon,
  RotateCcwIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { httpGet, httpPost } from '~/lib/http';
import { cn } from '~/lib/classname';
import type { Database } from '~/types/database';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { EmailPreviewIFrame } from './email-preview-iframe';

type TestSend = Database['public']['Tables']['mail_test_sends']['Row'];

type TestSendHistoryDialogProps = {
  templateId: string;
};

const STRATEGY_LABELS: Record<string, string> = {
  html_only: 'HTML only',
  html_plus_text: 'HTML + text',
};

const SOURCE_LABELS: Record<string, string> = {
  manual: 'Manual',
  resend_snapshot: 'Resent (snapshot)',
  resend_current: 'Resent (current)',
};

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        status === 'success'
          ? 'bg-green-100 text-green-700'
          : 'bg-red-100 text-red-700'
      )}
    >
      {status}
    </span>
  );
}

function InfoField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs font-medium uppercase tracking-wide text-gray-400">
        {label}
      </span>
      <span className="break-words text-sm text-gray-800">{children}</span>
    </div>
  );
}

export function TestSendHistoryDialog(props: TestSendHistoryDialogProps) {
  const { templateId } = props;
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'list' | 'detail' | 'compare'>('list');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const listQuery = useQuery({
    queryKey: ['test-sends', templateId],
    queryFn: () =>
      httpGet<{ testSends: TestSend[] }>('/api/v1/test-sends', { templateId }),
    enabled: open,
  });

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['test-sends', templateId] });
  }

  function resetTo(viewName: 'list') {
    setView(viewName);
    setSelectedId(null);
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 2) {
        return [prev[1], id];
      }
      return [...prev, id];
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          resetTo('list');
          setCompareIds([]);
        }
      }}
    >
      <DialogTrigger className="flex min-h-[28px] cursor-pointer items-center gap-1 rounded-md bg-white px-2 py-1 text-sm text-black hover:bg-gray-100">
        <HistoryIcon className="inline-block size-4 shrink-0" />
        <span className="hidden lg:inline-block">History</span>
      </DialogTrigger>

      <DialogContent className="z-[99999] flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-left">
            {view !== 'list' && (
              <button
                type="button"
                onClick={() => resetTo('list')}
                className="flex items-center gap-1 text-sm font-normal text-gray-500 hover:text-gray-800"
              >
                <ArrowLeftIcon className="size-4" /> Back
              </button>
            )}
            <span>Test send history</span>
          </DialogTitle>
          <DialogDescription className="text-left">
            Every test send is snapshotted with its template content, dataset,
            subject, plain-text strategy and final HTML/text — replayable even
            after the template changes or is deleted.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-auto">
          {listQuery.isPending && (
            <div className="flex items-center justify-center py-10 text-gray-500">
              <Loader2Icon className="mr-2 size-4 animate-spin" /> Loading…
            </div>
          )}

          {listQuery.isError && (
            <div className="py-10 text-center text-sm text-red-600">
              Failed to load history.
            </div>
          )}

          {listQuery.data && view === 'list' && (
            <ListView
              testSends={listQuery.data.testSends}
              compareIds={compareIds}
              onOpenDetail={(id) => {
                setSelectedId(id);
                setView('detail');
              }}
              onToggleCompare={toggleCompare}
              onCompare={() => setView('compare')}
            />
          )}

          {view === 'detail' && selectedId && (
            <DetailView
              id={selectedId}
              onResent={invalidate}
            />
          )}

          {view === 'compare' && compareIds.length === 2 && (
            <CompareView ids={[compareIds[0], compareIds[1]]} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ListView(props: {
  testSends: TestSend[];
  compareIds: string[];
  onOpenDetail: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onCompare: () => void;
}) {
  const { testSends, compareIds, onOpenDetail, onToggleCompare, onCompare } =
    props;

  if (testSends.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-gray-500">
        No test sends yet for this template.
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between border-b border-gray-100 px-1 py-2">
        <span className="text-sm text-gray-500">
          {testSends.length} snapshot{testSends.length === 1 ? '' : 's'}
        </span>
        <button
          type="button"
          disabled={compareIds.length !== 2}
          onClick={onCompare}
          className="rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          Compare selected ({compareIds.length}/2)
        </button>
      </div>

      <ul className="divide-y divide-gray-100">
        {testSends.map((ts) => (
          <li
            key={ts.id}
            className="flex items-center gap-3 px-1 py-2.5 hover:bg-gray-50"
          >
            <input
              type="checkbox"
              className="size-4 shrink-0"
              checked={compareIds.includes(ts.id)}
              onChange={() => onToggleCompare(ts.id)}
              aria-label="Select to compare"
            />
            <button
              type="button"
              onClick={() => onOpenDetail(ts.id)}
              className="flex min-w-0 flex-1 flex-col items-start text-left"
            >
              <span className="flex w-full items-center gap-2">
                <span className="truncate font-medium text-gray-900">
                  {ts.subject || '(no subject)'}
                </span>
                <StatusBadge status={ts.status} />
              </span>
              <span className="text-xs text-gray-500">
                {formatDate(ts.created_at)} ·{' '}
                {STRATEGY_LABELS[ts.plain_text_strategy] ??
                  ts.plain_text_strategy}{' '}
                · {SOURCE_LABELS[ts.source] ?? ts.source}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DetailView(props: { id: string; onResent: () => void }) {
  const { id, onResent } = props;

  const detailQuery = useQuery({
    queryKey: ['test-send', id],
    queryFn: () => httpGet<{ testSend: TestSend }>(`/api/v1/test-sends/${id}`),
  });

  const resendSnapshot = useMutation({
    mutationFn: () =>
      httpPost(`/api/v1/test-sends/${id}/resend`, { mode: 'snapshot' }),
    onSuccess: () => onResent(),
  });

  const resendCurrent = useMutation({
    mutationFn: () =>
      httpPost(`/api/v1/test-sends/${id}/resend`, { mode: 'current' }),
    onSuccess: () => onResent(),
  });

  if (detailQuery.isPending) {
    return (
      <div className="flex items-center justify-center py-10 text-gray-500">
        <Loader2Icon className="mr-2 size-4 animate-spin" /> Loading…
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="py-10 text-center text-sm text-red-600">
        Failed to load snapshot.
      </div>
    );
  }

  const ts = detailQuery.data.testSend;
  const canResendCurrent = !!ts.template_id;

  return (
    <div className="flex flex-col gap-4 py-2">
      <div className="grid grid-cols-2 gap-3">
        <InfoField label="Subject">{ts.subject || '(no subject)'}</InfoField>
        <InfoField label="Status">
          <StatusBadge status={ts.status} />
        </InfoField>
        <InfoField label="Strategy">
          {STRATEGY_LABELS[ts.plain_text_strategy] ?? ts.plain_text_strategy}
        </InfoField>
        <InfoField label="Source">
          {SOURCE_LABELS[ts.source] ?? ts.source}
        </InfoField>
        <InfoField label="To">{ts.to_emails.join(', ')}</InfoField>
        <InfoField label="Sent at">{formatDate(ts.created_at)}</InfoField>
        <InfoField label="Template">
          {ts.template_title ?? '(unknown / deleted)'}
        </InfoField>
        <InfoField label="Fingerprint">
          <code className="text-xs">
            {ts.template_fingerprint.slice(0, 16)}…
          </code>
        </InfoField>
      </div>

      {ts.status === 'failed' && ts.error_message && (
        <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ts.error_message}
        </div>
      )}

      <div>
        <span className="text-xs font-medium uppercase tracking-wide text-gray-400">
          Dataset
        </span>
        <pre className="mt-1 max-h-32 overflow-auto rounded-md bg-gray-50 p-2 text-xs">
          {JSON.stringify(ts.dataset, null, 2)}
        </pre>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={resendSnapshot.isPending}
          onClick={() =>
            toast.promise(resendSnapshot.mutateAsync(), {
              loading: 'Resending snapshot…',
              success: 'Snapshot resent',
              error: (err) => err?.message || 'Failed to resend',
            })
          }
          className="flex items-center gap-1.5 rounded-md bg-black px-2.5 py-1.5 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {resendSnapshot.isPending ? (
            <Loader2Icon className="size-4 animate-spin" />
          ) : (
            <RotateCcwIcon className="size-4" />
          )}
          Resend (snapshot)
        </button>

        <button
          type="button"
          disabled={!canResendCurrent || resendCurrent.isPending}
          title={
            canResendCurrent
              ? 'Re-render from the current template, reusing this snapshot’s dataset'
              : 'Template no longer linked — only snapshot resend is available'
          }
          onClick={() =>
            toast.promise(resendCurrent.mutateAsync(), {
              loading: 'Resending with current template…',
              success: 'Resent with current template',
              error: (err) => err?.message || 'Failed to resend',
            })
          }
          className="flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-black hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {resendCurrent.isPending ? (
            <Loader2Icon className="size-4 animate-spin" />
          ) : (
            <RefreshCwIcon className="size-4" />
          )}
          Resend with current template
        </button>
      </div>

      <div className="h-[40vh] overflow-hidden rounded-md border border-gray-200">
        <EmailPreviewIFrame
          wrapperClassName="h-full"
          className="h-full w-full"
          innerHTML={ts.rendered_html}
        />
      </div>

      {ts.rendered_text && (
        <div>
          <span className="text-xs font-medium uppercase tracking-wide text-gray-400">
            Plain text
          </span>
          <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-md bg-gray-50 p-2 text-xs">
            {ts.rendered_text}
          </pre>
        </div>
      )}
    </div>
  );
}

function CompareView(props: { ids: [string, string] }) {
  const { ids } = props;

  const compareQuery = useQuery({
    queryKey: ['test-send-compare', ids[0], ids[1]],
    queryFn: async () => {
      const [a, b] = await Promise.all([
        httpGet<{ testSend: TestSend }>(`/api/v1/test-sends/${ids[0]}`),
        httpGet<{ testSend: TestSend }>(`/api/v1/test-sends/${ids[1]}`),
      ]);
      return [a.testSend, b.testSend] as const;
    },
  });

  if (compareQuery.isPending) {
    return (
      <div className="flex items-center justify-center py-10 text-gray-500">
        <Loader2Icon className="mr-2 size-4 animate-spin" /> Loading…
      </div>
    );
  }

  if (compareQuery.isError || !compareQuery.data) {
    return (
      <div className="py-10 text-center text-sm text-red-600">
        Failed to load snapshots.
      </div>
    );
  }

  const [a, b] = compareQuery.data;
  const diff = (x: string, y: string) =>
    x === y ? 'text-gray-700' : 'font-semibold text-amber-700';

  const rows: { label: string; a: string; b: string }[] = [
    { label: 'Subject', a: a.subject, b: b.subject },
    {
      label: 'Strategy',
      a: STRATEGY_LABELS[a.plain_text_strategy] ?? a.plain_text_strategy,
      b: STRATEGY_LABELS[b.plain_text_strategy] ?? b.plain_text_strategy,
    },
    {
      label: 'Fingerprint',
      a: a.template_fingerprint.slice(0, 12),
      b: b.template_fingerprint.slice(0, 12),
    },
    {
      label: 'Dataset',
      a: JSON.stringify(a.dataset),
      b: JSON.stringify(b.dataset),
    },
    { label: 'Sent at', a: formatDate(a.created_at), b: formatDate(b.created_at) },
  ];

  return (
    <div className="flex flex-col gap-3 py-2">
      <table className="w-full table-fixed border-collapse text-sm">
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-gray-100">
              <td className="w-24 py-1.5 pr-2 align-top text-xs uppercase tracking-wide text-gray-400">
                {row.label}
              </td>
              <td className={cn('break-words py-1.5 pr-2 align-top', diff(row.a, row.b))}>
                {row.a}
              </td>
              <td className={cn('break-words py-1.5 align-top', diff(row.a, row.b))}>
                {row.b}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-3">
        {[a, b].map((ts, idx) => (
          <div
            key={ts.id}
            className="h-[40vh] overflow-hidden rounded-md border border-gray-200"
          >
            <EmailPreviewIFrame
              wrapperClassName="h-full"
              className="h-full w-full"
              showOpenInNewTab={false}
              innerHTML={ts.rendered_html}
              key={`${ts.id}-${idx}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
