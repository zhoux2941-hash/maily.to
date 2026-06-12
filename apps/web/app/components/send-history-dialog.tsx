import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  HistoryIcon,
  Loader2Icon,
  MailIcon,
  CheckCircle2Icon,
  XCircleIcon,
  SendIcon,
  RefreshCwIcon,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { cn } from '~/lib/classname';
import { httpGet, httpPost } from '~/lib/http';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './ui/tooltip';
import { EmailPreviewIFrame } from './email-preview-iframe';

type SnapshotListItem = {
  id: string;
  subject: string;
  send_to: string[];
  send_from: string;
  send_status: string;
  send_error: string | null;
  created_at: string;
  template_title: string;
};

type SnapshotDetail = {
  id: string;
  template_content: any;
  template_title: string;
  template_preview_text: string | null;
  payload_values: any;
  subject: string;
  plain_text_strategy: string;
  rendered_html: string;
  rendered_plain_text: string;
  send_to: string[];
  send_from: string;
  send_reply_to: string | null;
  send_status: string;
  send_error: string | null;
  created_at: string;
};

type SendHistoryDialogProps = {
  templateId: string;
};

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SendHistoryDialog(props: SendHistoryDialogProps) {
  const { templateId } = props;

  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resendTo, setResendTo] = useState('');
  const [resendFrom, setResendFrom] = useState('');
  const [resendReplyTo, setResendReplyTo] = useState('');

  // fetch snapshot list
  const { data: listData, isLoading: isLoadingList } = useQuery({
    queryKey: ['snapshots', templateId],
    queryFn: () =>
      httpGet<{ snapshots: SnapshotListItem[] }>(
        '/api/v1/snapshots',
        { templateId }
      ),
    enabled: open,
  });

  // fetch snapshot detail
  const { data: detailData, isLoading: isLoadingDetail } = useQuery({
    queryKey: ['snapshot-detail', selectedId],
    queryFn: () =>
      httpGet<{ snapshot: SnapshotDetail }>(
        `/api/v1/snapshots/${selectedId}`
      ),
    enabled: !!selectedId,
  });

  // resend mutation
  const { mutateAsync: resendSnapshot, isPending: isResending } = useMutation({
    mutationFn: async (mode: 'snapshot' | 'current') => {
      if (!selectedId) throw new Error('No snapshot selected');
      return httpPost(`/api/v1/snapshots/${selectedId}/resend`, {
        mode,
        to: resendTo,
        from: resendFrom,
        replyTo: resendReplyTo,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['snapshots', templateId] });
    },
  });

  const snapshots = listData?.snapshots || [];
  const snapshot = detailData?.snapshot;

  function handleSelect(id: string) {
    setSelectedId(id);
  }

  function handleResend(mode: 'snapshot' | 'current') {
    if (!resendTo || !resendFrom) {
      toast.error('Please provide both "To" and "From" addresses');
      return;
    }

    const label =
      mode === 'snapshot' ? 'Snapshot Resend' : 'Current Template Resend';

    toast.promise(resendSnapshot(mode), {
      loading: `Resending (${label})...`,
      success: `Email resent successfully via ${label}`,
      error: (err) => err?.message || `Failed to resend via ${label}`,
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) {
          setSelectedId(null);
          setResendTo('');
          setResendFrom('');
          setResendReplyTo('');
        }
      }}
    >
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <DialogTrigger
              className="flex items-center rounded-md bg-white px-2 py-1 text-sm text-black hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
            >
              <HistoryIcon className="mr-1 inline-block size-4" />
              <span className="hidden lg:inline-block">History</span>
            </DialogTrigger>
          </TooltipTrigger>
          <TooltipContent>View test send history</TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <DialogContent className="flex h-[80vh] max-w-4xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-gray-200 px-6 py-4">
          <DialogTitle>Test Send History</DialogTitle>
          <DialogDescription>
            Review past test sends. Snapshots preserve the exact rendered output
            even if the template changes.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 grow">
          {/* Left panel: snapshot list */}
          <div className="flex w-72 shrink-0 flex-col border-r border-gray-200">
            <div className="grow overflow-y-auto">
              {isLoadingList && (
                <div className="flex items-center justify-center p-6">
                  <Loader2Icon className="size-5 animate-spin text-gray-400" />
                </div>
              )}

              {!isLoadingList && snapshots.length === 0 && (
                <div className="flex flex-col items-center gap-2 p-6 text-center text-sm text-gray-400">
                  <MailIcon className="size-8" />
                  <span>No test sends yet.</span>
                </div>
              )}

              {!isLoadingList &&
                snapshots.map((item) => (
                  <button
                    key={item.id}
                    className={cn(
                      'flex w-full flex-col gap-1 border-b border-gray-100 px-4 py-3 text-left transition-colors hover:bg-gray-50',
                      selectedId === item.id && 'bg-blue-50 hover:bg-blue-50'
                    )}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-gray-900">
                        {item.subject || '(no subject)'}
                      </span>
                      {item.send_status === 'sent' ? (
                        <CheckCircle2Icon className="size-4 shrink-0 text-green-500" />
                      ) : (
                        <XCircleIcon className="size-4 shrink-0 text-red-500" />
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-gray-500">
                        {item.send_to.join(', ')}
                      </span>
                      <span className="shrink-0 text-xs text-gray-400">
                        {formatDate(item.created_at)}
                      </span>
                    </div>
                    {item.send_status === 'failed' && item.send_error && (
                      <span className="truncate text-xs text-red-400">
                        {item.send_error}
                      </span>
                    )}
                  </button>
                ))}
            </div>
          </div>

          {/* Right panel: detail + resend */}
          <div className="flex min-w-0 grow flex-col">
            {!selectedId && (
              <div className="flex h-full items-center justify-center text-sm text-gray-400">
                Select a snapshot to view details
              </div>
            )}

            {selectedId && isLoadingDetail && (
              <div className="flex h-full items-center justify-center">
                <Loader2Icon className="size-5 animate-spin text-gray-400" />
              </div>
            )}

            {selectedId && snapshot && (
              <div className="flex h-full flex-col">
                {/* Preview iframe */}
                <div className="min-h-0 grow overflow-auto">
                  <EmailPreviewIFrame
                    innerHTML={snapshot.rendered_html}
                    wrapperClassName="h-full w-full"
                    className="h-full w-full"
                    showOpenInNewTab={true}
                  />
                </div>

                {/* Resend form */}
                <div className="shrink-0 border-t border-gray-200 px-4 py-3">
                  <div className="mb-2 flex items-center gap-3">
                    <Label className="flex grow items-center gap-2 font-normal">
                      <span className="w-10 shrink-0 text-xs text-gray-500">
                        To
                      </span>
                      <Input
                        className="h-8 text-sm font-normal"
                        placeholder="recipient@example.com"
                        value={resendTo}
                        onChange={(e) => setResendTo(e.target.value)}
                      />
                    </Label>
                    <Label className="flex grow items-center gap-2 font-normal">
                      <span className="w-10 shrink-0 text-xs text-gray-500">
                        From
                      </span>
                      <Input
                        className="h-8 text-sm font-normal"
                        placeholder="sender@example.com"
                        value={resendFrom}
                        onChange={(e) => setResendFrom(e.target.value)}
                      />
                    </Label>
                    <Label className="flex grow items-center gap-2 font-normal">
                      <span className="w-12 shrink-0 text-xs text-gray-500">
                        Reply-To
                      </span>
                      <Input
                        className="h-8 text-sm font-normal"
                        placeholder="optional"
                        value={resendReplyTo}
                        onChange={(e) => setResendReplyTo(e.target.value)}
                      />
                    </Label>
                  </div>

                  <div className="flex items-center gap-2">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            className="flex items-center gap-1.5 rounded-md bg-gray-800 px-3 py-1.5 text-sm text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
                            type="button"
                            disabled={isResending || !resendTo || !resendFrom}
                            onClick={() => handleResend('snapshot')}
                          >
                            {isResending ? (
                              <Loader2Icon className="size-3.5 animate-spin" />
                            ) : (
                              <SendIcon className="size-3.5" />
                            )}
                            Resend from Snapshot
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className="max-w-xs">
                          Uses the exact HTML that was rendered and saved at the
                          time of this test send. Ignores any template changes
                          made since then.
                        </TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            className="flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-800 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                            type="button"
                            disabled={isResending || !resendTo || !resendFrom}
                            onClick={() => handleResend('current')}
                          >
                            {isResending ? (
                              <Loader2Icon className="size-3.5 animate-spin" />
                            ) : (
                              <RefreshCwIcon className="size-3.5" />
                            )}
                            Resend from Current Template
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className="max-w-xs">
                          Re-renders the email using the current version of this
                          template. Useful for testing template changes against
                          the same send context.
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
