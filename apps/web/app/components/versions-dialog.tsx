import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  HistoryIcon,
  Loader2Icon,
  RotateCcwIcon,
  CheckCircle2Icon,
} from 'lucide-react';
import { useState } from 'react';
import { useRevalidator } from 'react-router';
import { toast } from 'sonner';
import { httpGet, httpPost } from '~/lib/http';
import { cn } from '~/lib/classname';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';

type Version = {
  id: string;
  version: number;
  title: string;
  preview_text: string | null;
  published_at: string | null;
};

type VersionsResponse = {
  versions: Version[];
};

type VersionsDialogProps = {
  templateId: string;
  publishedVersionId: string | null;
};

export function VersionsDialog(props: VersionsDialogProps) {
  const { templateId, publishedVersionId } = props;

  const [open, setOpen] = useState(false);
  const revalidator = useRevalidator();
  const queryClient = useQueryClient();

  const { data: versionsData, isLoading } = useQuery<VersionsResponse>({
    queryKey: ['versions', templateId],
    queryFn: () =>
      httpGet<VersionsResponse>(
        `/api/v1/templates/${templateId}/versions`
      ),
    enabled: open,
  });

  const { mutate: restoreVersion, isPending: isRestoring } = useMutation({
    mutationFn: (versionId: string) =>
      httpPost(`/api/v1/templates/${templateId}/restore`, { versionId }),
    onSuccess: () => {
      revalidator.revalidate();
      queryClient.invalidateQueries({ queryKey: ['versions', templateId] });
      setOpen(false);
      toast.success('Version restored as draft');
    },
    onError: (error: any) => {
      toast.error(error?.message || 'Failed to restore version');
    },
  });

  const versions = versionsData?.versions ?? [];

  function formatDate(dateStr: string | null) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-white px-2 py-1 text-sm text-black hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 max-lg:w-7"
        disabled={isLoading}
      >
        <HistoryIcon className="inline-block size-4 shrink-0 lg:mr-1" />
        <span className="hidden lg:inline-block">Versions</span>
      </DialogTrigger>

      <DialogContent className="w-full max-w-md p-4">
        <DialogHeader>
          <DialogTitle>Version History</DialogTitle>
          <DialogDescription>
            All published snapshots of this template. Restore any version to use
            it as the current draft.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[400px] overflow-y-auto">
          {isLoading && (
            <div className="flex items-center justify-center py-8">
              <Loader2Icon className="size-5 animate-spin text-gray-400" />
            </div>
          )}

          {!isLoading && versions.length === 0 && (
            <p className="py-8 text-center text-sm text-gray-500">
              No published versions yet. Publish your first snapshot to start
              tracking versions.
            </p>
          )}

          {!isLoading && versions.length > 0 && (
            <ul className="divide-y divide-gray-100">
              {versions.map((v) => {
                const isCurrent = v.id === publishedVersionId;
                return (
                  <li
                    key={v.id}
                    className="flex items-center justify-between py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-900">
                          v{v.version}
                        </span>
                        {isCurrent && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-xs text-emerald-700">
                            <CheckCircle2Icon className="size-3" />
                            Current
                          </span>
                        )}
                      </div>
                      <p className="truncate text-sm text-gray-600">
                        {v.title}
                      </p>
                      <p className="text-xs text-gray-400">
                        {formatDate(v.published_at)}
                      </p>
                    </div>

                    <button
                      className={cn(
                        'ml-3 flex shrink-0 items-center rounded-md px-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50',
                        isCurrent
                          ? 'bg-gray-100 text-gray-400'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      )}
                      disabled={isRestoring}
                      onClick={() => restoreVersion(v.id)}
                    >
                      {isRestoring ? (
                        <Loader2Icon className="size-3 animate-spin" />
                      ) : (
                        <>
                          <RotateCcwIcon className="mr-1 size-3" />
                          Restore
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
