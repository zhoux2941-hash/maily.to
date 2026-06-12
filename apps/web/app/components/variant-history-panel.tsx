import { useQuery, useMutation } from '@tanstack/react-query';
import { ClockIcon, Loader2Icon, RotateCcwIcon } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '~/lib/classname';
import {
  variantVersionsQueryOptions,
  rollbackVariant,
} from '~/hooks/use-template-with-variants';
import type { TemplateVariantVersion } from '~/lib/locale-boundary';

type VariantHistoryPanelProps = {
  templateId: string;
  variantId: string | undefined;
  locale: string;
  onRollbackComplete?: () => void;
};

export function VariantHistoryPanel(props: VariantHistoryPanelProps) {
  const { templateId, variantId, locale, onRollbackComplete } = props;

  const { data, isLoading, refetch } = useQuery(
    variantId
      ? variantVersionsQueryOptions(templateId, variantId)
      : { queryKey: ['variant-versions', 'none'], queryFn: () => ({ versions: [] }) }
  );

  const { mutateAsync: rollback, isPending: isRollbackPending } = useMutation({
    mutationFn: (version: number) => rollbackVariant(templateId, variantId!, version),
    onSuccess: () => {
      toast.success(`Rolled back to selected version`);
      refetch();
      onRollbackComplete?.();
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to rollback');
    },
  });

  if (!variantId) {
    return (
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-center text-sm text-gray-500">
        No variant selected
      </div>
    );
  }

  const versions = data?.versions || [];

  return (
    <div className="rounded-lg border border-gray-200 bg-white">
      <div className="flex items-center gap-2 border-b border-gray-200 px-3 py-2">
        <ClockIcon className="size-4 text-gray-500" />
        <h3 className="text-sm font-medium">
          History <span className="text-gray-400">({locale})</span>
        </h3>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-4">
          <Loader2Icon className="size-4 animate-spin text-gray-400" />
        </div>
      ) : versions.length === 0 ? (
        <p className="p-3 text-center text-xs text-gray-500">
          No version history
        </p>
      ) : (
        <div className="max-h-64 overflow-y-auto">
          {versions.map((v: TemplateVariantVersion, idx: number) => (
            <div
              key={v.id}
              className={cn(
                'flex items-center justify-between border-b border-gray-100 px-3 py-2 text-xs',
                idx === 0 && 'bg-green-50'
              )}
            >
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-medium">v{v.version}</span>
                  {idx === 0 && (
                    <span className="rounded bg-green-100 px-1 py-0.5 text-[10px] text-green-700">
                      current
                    </span>
                  )}
                </div>
                {v.changeSummary && (
                  <span className="text-gray-500">{v.changeSummary}</span>
                )}
                {v.createdAt && (
                  <span className="text-gray-400">
                    {new Date(v.createdAt).toLocaleString()}
                  </span>
                )}
              </div>

              {idx > 0 && (
                <button
                  className="flex items-center gap-1 rounded-md px-1.5 py-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-black disabled:opacity-50"
                  disabled={isRollbackPending}
                  onClick={() => {
                    toast.promise(rollback(v.version), {
                      loading: 'Rolling back...',
                      success: `Rolled back to v${v.version}`,
                      error: (err: any) => err?.message || 'Rollback failed',
                    });
                  }}
                  title={`Restore to version ${v.version}`}
                >
                  {isRollbackPending ? (
                    <Loader2Icon className="size-3 animate-spin" />
                  ) : (
                    <RotateCcwIcon className="size-3" />
                  )}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
