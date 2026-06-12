import { useMemo, useState } from 'react';
import { HistoryIcon, RotateCcwIcon } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { cn } from '~/lib/classname';
import { diffLines, type DiffLine } from '~/lib/diff';
import {
  stableStringify,
  type TemplateSnapshot,
  type TemplateVersion,
} from '~/lib/template-versions';

type DiffField = 'subject' | 'previewText' | 'content' | 'theme';

const FIELDS: { key: DiffField; label: string }[] = [
  { key: 'subject', label: 'Subject' },
  { key: 'previewText', label: 'Preview' },
  { key: 'content', label: 'Content' },
  { key: 'theme', label: 'Theme' },
];

type VersionHistoryDialogProps = {
  versions: TemplateVersion[];
  /**
   * Computes a snapshot of the live editor state. Called when the dialog opens
   * so the diff reflects the latest (possibly restored) on-screen content.
   */
  getCurrentSnapshot: () => TemplateSnapshot;
  onRestore: (version: TemplateVersion) => void;
  disabled?: boolean;
};

function fieldValue(snapshot: TemplateSnapshot, field: DiffField): string {
  if (field === 'subject') {
    return snapshot.subject;
  }
  if (field === 'previewText') {
    return snapshot.previewText;
  }
  if (field === 'content') {
    return snapshot.content;
  }
  return stableStringify(snapshot.theme);
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function VersionHistoryDialog(props: VersionHistoryDialogProps) {
  const { versions, getCurrentSnapshot, onRestore, disabled } = props;

  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<TemplateSnapshot | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [field, setField] = useState<DiffField>('content');

  const selectedVersion = useMemo(
    () => versions.find((version) => version.id === selectedId) ?? null,
    [versions, selectedId]
  );

  const diff: DiffLine[] = useMemo(() => {
    if (!current || !selectedVersion) {
      return [];
    }
    return diffLines(
      fieldValue(selectedVersion, field),
      fieldValue(current, field)
    );
  }, [current, selectedVersion, field]);

  const handleOpenChange = (next: boolean) => {
    if (next) {
      setCurrent(getCurrentSnapshot());
      setSelectedId(versions[0]?.id ?? null);
      setField('content');
    }
    setOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md border border-gray-200 bg-white px-2 py-1 text-sm text-black hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 max-lg:w-7"
        disabled={disabled}
      >
        <HistoryIcon className="inline-block size-4 shrink-0 lg:mr-1" />
        <span className="hidden lg:inline-block">History</span>
      </DialogTrigger>

      <DialogContent className="max-w-3xl gap-0 p-0">
        <DialogHeader className="border-b border-gray-200 p-4">
          <DialogTitle>Version History</DialogTitle>
          <DialogDescription>
            Compare a saved version against the current editor, then restore it.
          </DialogDescription>
        </DialogHeader>

        {versions.length === 0 ? (
          <div className="p-6 text-sm text-gray-500">
            No saved versions yet. Update the template to record one.
          </div>
        ) : (
          <div className="grid max-h-[70vh] grid-cols-[200px_1fr]">
            <ul className="max-h-[70vh] overflow-y-auto border-r border-gray-200">
              {versions.map((version, index) => {
                const number = versions.length - index;
                const isActive = version.id === selectedVersion?.id;
                return (
                  <li
                    key={version.id}
                    className={cn(
                      'flex flex-col gap-1 border-b border-gray-100 px-3 py-2',
                      isActive && 'bg-gray-50'
                    )}
                  >
                    <button
                      type="button"
                      className="text-left"
                      onClick={() => setSelectedId(version.id)}
                    >
                      <span className="text-sm font-medium">v{number}</span>
                      <span className="block text-xs text-gray-500">
                        {formatDate(version.createdAt)}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="flex items-center gap-1 self-start rounded-md bg-black px-2 py-0.5 text-xs text-white hover:opacity-90"
                      onClick={() => {
                        onRestore(version);
                        setOpen(false);
                      }}
                    >
                      <RotateCcwIcon className="size-3" />
                      Restore
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="flex max-h-[70vh] flex-col overflow-hidden">
              <div className="flex flex-wrap gap-1 border-b border-gray-200 p-2">
                {FIELDS.map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    className={cn(
                      'rounded-md px-2 py-1 text-xs',
                      field === entry.key
                        ? 'bg-black text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    )}
                    onClick={() => setField(entry.key)}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>

              <DiffView lines={diff} />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DiffView(props: { lines: DiffLine[] }) {
  const { lines } = props;

  const hasDiff = lines.some((line) => line.type !== 'equal');

  return (
    <div className="grow overflow-auto p-2">
      {!hasDiff && (
        <p className="px-2 py-1 text-xs text-gray-500">
          No changes between this version and the current editor.
        </p>
      )}
      <pre className="font-mono text-xs leading-relaxed">
        {lines.map((line, index) => (
          <div
            key={index}
            className={cn(
              'whitespace-pre-wrap px-2',
              line.type === 'add' && 'bg-green-50 text-green-700',
              line.type === 'remove' && 'bg-red-50 text-red-700',
              line.type === 'equal' && 'text-gray-500'
            )}
          >
            <span className="select-none pr-2 text-gray-400">
              {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
            </span>
            {line.value || ' '}
          </div>
        ))}
      </pre>
    </div>
  );
}
