import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HistoryIcon, Loader2Icon, RotateCcwIcon } from 'lucide-react';
import { useState } from 'react';
import { useRevalidator } from 'react-router';
import { toast } from 'sonner';
import { cn } from '~/lib/classname';
import { httpGet, httpPost } from '~/lib/http';
import type { Database } from '~/types/database';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';

type VersionSummary = {
  id: string;
  version: number;
  title: string;
  preview_text: string | null;
  created_at: string | null;
};

type VersionDetail = Database['public']['Tables']['mail_versions']['Row'];

type VersionHistoryDialogProps = {
  templateId: string;
  onRestore?: (restoredTemplate: {
    title: string;
    preview_text: string | null;
    content: string;
  }) => void;
};

export function VersionHistoryDialog(props: VersionHistoryDialogProps) {
  const { templateId, onRestore } = props;

  const queryClient = useQueryClient();
  const revalidator = useRevalidator();
  const [open, setOpen] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<VersionDetail | null>(null);

  // Fetch version list
  const { data: versionsData, isLoading: isLoadingVersions } = useQuery({
    queryKey: ['template-versions', templateId],
    queryFn: async () => {
      return httpGet<{ versions: VersionSummary[] }>(
        `/api/v1/templates/${templateId}/versions`
      );
    },
    enabled: open,
  });

  // Fetch selected version detail
  const { isLoading: isLoadingDetail } = useQuery({
    queryKey: ['template-version-detail', templateId, selectedVersionId],
    queryFn: async () => {
      const data = await httpGet<{ version: VersionDetail }>(
        `/api/v1/templates/${templateId}/versions/${selectedVersionId}`
      );
      setSelectedVersion(data.version);
      return data;
    },
    enabled: !!selectedVersionId,
  });

  // Restore mutation
  const { mutate: restoreVersion, isPending: isRestoring } = useMutation({
    mutationFn: async () => {
      return httpPost<{
        template: { title: string; preview_text: string | null; content: string };
        restoredFromVersion: number;
      }>(`/api/v1/templates/${templateId}/versions/${selectedVersionId}/restore`, {});
    },
    onSuccess: (data) => {
      toast.success(`Restored to version ${data.restoredFromVersion}`);
      queryClient.invalidateQueries({ queryKey: ['template-versions', templateId] });
      revalidator.revalidate();
      onRestore?.({
        title: data.template.title,
        preview_text: data.template.preview_text,
        content: data.template.content,
      });
      setOpen(false);
    },
    onError: (error: any) => {
      toast.error(error?.message || 'Failed to restore version');
    },
  });

  const versions = versionsData?.versions || [];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-white px-2 py-1 text-sm text-black hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 max-lg:w-7"
        type="button"
      >
        <HistoryIcon className="inline-block size-4 shrink-0 lg:mr-1" />
        <span className="hidden lg:inline-block">History</span>
      </DialogTrigger>

      <DialogContent className="max-h-[80vh] max-w-2xl overflow-hidden p-0">
        <DialogHeader className="border-b border-gray-200 px-6 py-4">
          <DialogTitle>Version History</DialogTitle>
          <DialogDescription>
            View and restore previous versions of this template.
          </DialogDescription>
        </DialogHeader>

        <div className="flex max-h-[calc(80vh-80px)]">
          {/* Left panel: version list */}
          <div className="w-64 shrink-0 overflow-y-auto border-r border-gray-200">
            {isLoadingVersions && (
              <div className="flex items-center justify-center py-8">
                <Loader2Icon className="size-5 animate-spin text-gray-400" />
              </div>
            )}
            {!isLoadingVersions && versions.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-gray-500">
                No versions yet
              </p>
            )}
            <ul className="py-1">
              {versions.map((v) => (
                <li key={v.id}>
                  <button
                    type="button"
                    className={cn(
                      'w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50',
                      selectedVersionId === v.id && 'bg-gray-100'
                    )}
                    onClick={() => setSelectedVersionId(v.id)}
                  >
                    <div className="font-medium">Version {v.version}</div>
                    <div className="truncate text-xs text-gray-500">{v.title}</div>
                    <div className="text-xs text-gray-400">
                      {v.created_at ? new Date(v.created_at).toLocaleString() : ''}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Right panel: version detail */}
          <div className="flex grow flex-col overflow-y-auto p-6">
            {!selectedVersionId && (
              <p className="text-center text-sm text-gray-500">
                Select a version to view details
              </p>
            )}
            {isLoadingDetail && (
              <div className="flex items-center justify-center py-8">
                <Loader2Icon className="size-5 animate-spin text-gray-400" />
              </div>
            )}
            {selectedVersion && !isLoadingDetail && (
              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-medium uppercase text-gray-500">Subject</h4>
                  <p className="mt-1 text-sm">{selectedVersion.title}</p>
                </div>
                <div>
                  <h4 className="text-xs font-medium uppercase text-gray-500">Preview Text</h4>
                  <p className="mt-1 text-sm text-gray-600">
                    {selectedVersion.preview_text || '(none)'}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-medium uppercase text-gray-500">Theme</h4>
                  <p className="mt-1 text-sm text-gray-600">
                    {selectedVersion.theme ? 'Custom theme captured' : 'No theme data'}
                  </p>
                </div>
                <div>
                  <h4 className="mb-2 text-xs font-medium uppercase text-gray-500">Content</h4>
                  <p className="text-xs text-gray-400">
                    Full content snapshot is stored and will be restored.
                  </p>
                </div>

                <div className="border-t border-gray-200 pt-4">
                  <button
                    type="button"
                    className="flex items-center gap-1.5 rounded-md bg-black px-3 py-1.5 text-sm text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={isRestoring}
                    onClick={() => restoreVersion()}
                  >
                    {isRestoring ? (
                      <Loader2Icon className="size-4 animate-spin" />
                    ) : (
                      <RotateCcwIcon className="size-4" />
                    )}
                    Restore This Version
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
