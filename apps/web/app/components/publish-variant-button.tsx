import { useMutation } from '@tanstack/react-query';
import { Loader2Icon, RocketIcon, CheckCircle2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '~/lib/classname';
import { publishVariant } from '~/hooks/use-template-with-variants';

type PublishVariantButtonProps = {
  templateId: string;
  variantId: string | undefined;
  locale: string;
  publishedAt: string | null;
  onPublished?: () => void;
};

export function PublishVariantButton(props: PublishVariantButtonProps) {
  const { templateId, variantId, locale, publishedAt, onPublished } = props;

  const { mutateAsync, isPending } = useMutation({
    mutationFn: () => publishVariant(templateId, variantId!),
    onSuccess: () => {
      toast.success(`Published ${locale} variant`);
      onPublished?.();
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to publish');
    },
  });

  if (!variantId) return null;

  return (
    <div className="flex items-center gap-2">
      <button
        className={cn(
          'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
          publishedAt
            ? 'bg-green-100 text-green-700 hover:bg-green-200'
            : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
        )}
        disabled={isPending}
        onClick={() => {
          toast.promise(mutateAsync(), {
            loading: `Publishing ${locale}...`,
            success: `Published ${locale} variant`,
            error: (err: any) => err?.message || 'Publish failed',
          });
        }}
      >
        {isPending ? (
          <Loader2Icon className="size-3.5 animate-spin" />
        ) : publishedAt ? (
          <CheckCircle2Icon className="size-3.5" />
        ) : (
          <RocketIcon className="size-3.5" />
        )}
        <span>{publishedAt ? 'Re-publish' : 'Publish'}</span>
      </button>

      {publishedAt && (
        <span className="text-[10px] text-gray-400">
          Last: {new Date(publishedAt).toLocaleString()}
        </span>
      )}
    </div>
  );
}
