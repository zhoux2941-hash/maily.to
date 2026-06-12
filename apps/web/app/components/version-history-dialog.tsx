import { useMutation, useQuery } from '@tanstack/react-query';
import type { JSONContent } from '@tiptap/core';
import {
  ArrowLeftIcon,
  EyeIcon,
  HistoryIcon,
  Loader2Icon,
  RotateCcwIcon,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { httpGet, httpPost } from '~/lib/http';
import { EmailPreviewIFrame } from './email-preview-iframe';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';

type VersionListItem = {
  id: string;
  version: number;
  title: string;
  preview_text: string | null;
  published_at: string;
};

type RestoredVersion = {
  versionId: string;
  title: string;
  previewText: string;
  content: JSONContent;
};

type VersionHistoryDialogProps = {
  templateId: string;
  // The version currently marked as published (for the "Current" badge).
  publishedVersionId: string | null;
  // Called after a snapshot has been restored into the draft so the editor can
  // reflect it immediately.
  onRestored: (version: RestoredVersion) => void;
};

export function VersionHistoryDialog(props: VersionHistoryDialogProps) {
  const { templateId, publishedVersionId, onRestored } = props;

  const [open, setOpen] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewVersion, setPreviewVersion] = useState<number | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['template-versions', templateId],
    queryFn: () =>
      httpGet<{ versions: VersionListItem[] }>(
        `/api/v1/templates/${templateId}/versions`
      ),
    enabled: open,
  });

  const versions = data?.versions ?? [];

  const { mutateAsync: previewVersionFn, isPending: isPreviewPending } =
    useMutation({
      mutationFn: async (versionId: string) => {
        const { version } = await httpGet<{
          version: { content: JSONContent; preview_text: string | null };
        }>(`/api/v1/templates/${templateId}/versions/${versionId}`);

        return httpPost<{ html: string }>('/api/v1/emails/preview', {
          content: JSON.stringify(version.content),
          previewText: version.preview_text ?? '',
        });
      },
    });

  const { mutateAsync: restoreVersionFn, isPending: isRestorePending } =
    useMutation({
      mutationFn: (versionId: string) =>
        httpPost<RestoredVersion & { status: string }>(
          `/api/v1/templates/${templateId}/versions/${versionId}`,
          {}
        ),
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setPreviewHtml(null);
          setPreviewVersion(null);
        }
      }}
    >
      <DialogTrigger className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md border border-gray-200 bg-white px-2 py-1 text-sm text-black hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 max-lg:w-7">
        <HistoryIcon className="inline-block size-4 shrink-0 lg:mr-1" />
        <span className="hidden lg:inline-block">History</span>
      </DialogTrigger>

      <DialogContent className="flex max-h-[80vh] w-full max-w-md flex-col p-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {previewHtml !== null && (
              <button
                type="button"
                className="flex items-center text-sm text-gray-500 hover:text-gray-800"
                onClick={() => {
                  setPreviewHtml(null);
                  setPreviewVersion(null);
                }}
              >
                <ArrowLeftIcon className="size-4" />
              </button>
            )}
            {previewHtml !== null
              ? `Published v${previewVersion}`
              : 'Version history'}
          </DialogTitle>
        </DialogHeader>

        {previewHtml !== null ? (
          <div className="flex min-h-[60vh] w-full grow overflow-hidden rounded-lg border border-gray-200 bg-white">
            <EmailPreviewIFrame
              wrapperClassName="w-full"
              className="h-full w-full grow"
              innerHTML={previewHtml}
            />
          </div>
        ) : isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2Icon className="size-6 animate-spin text-gray-400" />
          </div>
        ) : versions.length === 0 ? (
          <p className="py-10 text-center text-sm text-gray-500">
            No published versions yet. Publish the draft to create the first
            snapshot.
          </p>
        ) : (
          <ul className="flex flex-col gap-2 overflow-y-auto">
            {versions.map((version) => (
              <li
                key={version.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 p-2.5"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    v{version.version}
                    {version.id === publishedVersionId && (
                      <span className="rounded bg-green-100 px-1 text-xs font-normal text-green-700">
                        Current
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-gray-500">
                    {new Date(version.published_at).toLocaleString()}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    className="flex size-7 items-center justify-center rounded-md border border-gray-200 text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                    title="Preview this version"
                    disabled={isPreviewPending}
                    onClick={async () => {
                      try {
                        const { html } = await previewVersionFn(version.id);
                        setPreviewVersion(version.version);
                        setPreviewHtml(html);
                      } catch (error: any) {
                        toast.error(
                          error?.message || 'Failed to preview version'
                        );
                      }
                    }}
                  >
                    <EyeIcon className="size-4" />
                  </button>
                  <button
                    type="button"
                    className="flex size-7 items-center justify-center rounded-md border border-gray-200 text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                    title="Restore this version into the draft"
                    disabled={isRestorePending}
                    onClick={() => {
                      toast.promise(
                        restoreVersionFn(version.id).then((restored) => {
                          onRestored({
                            versionId: version.id,
                            title: restored.title,
                            previewText: restored.previewText ?? '',
                            content:
                              typeof restored.content === 'string'
                                ? JSON.parse(restored.content)
                                : restored.content,
                          });
                          setOpen(false);
                        }),
                        {
                          loading: 'Restoring version...',
                          success: `Restored v${version.version} into the draft`,
                          error: (err) =>
                            err?.message || 'Failed to restore version',
                        }
                      );
                    }}
                  >
                    <RotateCcwIcon className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
