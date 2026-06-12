import { useMutation, useQuery } from '@tanstack/react-query';
import { ClockIcon, Loader2Icon, RotateCcwIcon } from 'lucide-react';
import { useState } from 'react';
import { useRevalidator } from 'react-router';
import { toast } from 'sonner';
import { httpGet, httpPost } from '~/lib/http';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';

type VersionItem = {
  id: string;
  version_number: number;
  title: string;
  change_note: string | null;
  created_at: string | null;
};

type VersionHistoryPanelProps = {
  templateId: string;
};

function fetchVersions(templateId: string) {
  return httpGet<{ versions: VersionItem[] }>(
    `/api/v1/templates/${templateId}/versions`
  );
}

export function VersionHistoryPanel(props: VersionHistoryPanelProps) {
  const { templateId } = props;

  const [open, setOpen] = useState(false);
  const [confirmVersion, setConfirmVersion] = useState<VersionItem | null>(
    null
  );
  const revalidator = useRevalidator();

  const { data, isLoading } = useQuery({
    queryKey: ['versions', templateId],
    queryFn: () => fetchVersions(templateId),
    enabled: open,
  });

  const versions = data?.versions || [];

  const { mutate: rollback, isPending: isRollingBack } = useMutation({
    mutationFn: (version: VersionItem) =>
      httpPost(
        `/api/v1/templates/${templateId}/versions/${version.id}/rollback`,
        {}
      ),
    onSuccess: () => {
      toast.success('Template has been rolled back to the selected version');
      setConfirmVersion(null);
      revalidator.revalidate();
      setOpen(false);
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to rollback');
    },
  });

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-white px-2 py-1 text-sm text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        type="button"
      >
        <ClockIcon className="mr-1 inline-block size-4" />
        <span className="hidden lg:inline-block">History</span>
      </DialogTrigger>

      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Version History</DialogTitle>
          <DialogDescription>
            Previous versions of this template. Rollback will restore the
            template to the selected version.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2Icon className="size-6 animate-spin text-gray-400" />
          </div>
        ) : versions.length === 0 ? (
          <div className="py-8 text-center text-sm text-gray-500">
            No version history yet. Versions are created each time you update
            the template.
          </div>
        ) : (
          <div className="max-h-[60vh] overflow-y-auto">
            <div className="flex flex-col gap-2">
              {versions.map((version) => (
                <div
                  key={version.id}
                  className="flex items-center justify-between rounded-md border border-gray-100 p-3"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">
                      v{version.version_number} — {version.title}
                    </span>
                    <span className="text-xs text-gray-500">
                      {formatDate(version.created_at)}
                    </span>
                    {version.change_note && (
                      <span className="text-xs text-gray-400">
                        {version.change_note}
                      </span>
                    )}
                  </div>
                  <button
                    className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs text-gray-600 hover:bg-gray-100"
                    type="button"
                    onClick={() => setConfirmVersion(version)}
                    disabled={isRollingBack}
                  >
                    <RotateCcwIcon className="size-3" />
                    Restore
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Confirmation */}
        {confirmVersion && (
          <div className="rounded-md border border-yellow-200 bg-yellow-50 p-3">
            <p className="text-sm text-yellow-800">
              Restore to v{confirmVersion.version_number} — "
              {confirmVersion.title}"? A safety snapshot of the current state
              will be saved first.
            </p>
            <div className="mt-2 flex justify-end gap-2">
              <button
                className="rounded-md px-2 py-1 text-xs text-gray-500 hover:bg-white"
                type="button"
                onClick={() => setConfirmVersion(null)}
              >
                Cancel
              </button>
              <button
                className="flex items-center gap-1 rounded-md bg-black px-3 py-1 text-xs text-white disabled:opacity-50"
                type="button"
                disabled={isRollingBack}
                onClick={() => rollback(confirmVersion)}
              >
                {isRollingBack ? (
                  <Loader2Icon className="size-3 animate-spin" />
                ) : (
                  <RotateCcwIcon className="size-3" />
                )}
                Confirm Restore
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
