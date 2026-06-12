import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DialogClose } from '@radix-ui/react-dialog';
import {
  ClockIcon,
  Loader2Icon,
  RefreshCwIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { cn } from '~/lib/classname';
import { httpDelete, httpGet, httpPost } from '~/lib/http';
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
import { EmailPreviewIFrame } from './email-preview-iframe';

type SendHistoryDialogProps = {
  templateId: string;
};

type SnapshotSummary = {
  id: string;
  subject: string;
  preview_text: string | null;
  to_emails: string[];
  from_email: string | null;
  template_id: string | null;
  created_at: string | null;
};

type SnapshotDetail = {
  id: string;
  subject: string;
  preview_text: string | null;
  html: string;
  text: string | null;
  content: any;
  theme: any;
  locale: any;
  payload_profile: any;
  from_email: string | null;
  reply_to: string | null;
  to_emails: string[];
  template_id: string | null;
  created_at: string | null;
};

type SnapshotDetailResponse = {
  snapshot: SnapshotDetail;
};

type SnapshotListResponse = {
  snapshots: SnapshotSummary[];
};

export function SendHistoryDialog(props: SendHistoryDialogProps) {
  const { templateId } = props;

  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string | null>(
    null
  );
  const [selectedSnapshot, setSelectedSnapshot] =
    useState<SnapshotDetail | null>(null);
  const [showResendForm, setShowResendForm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Resend form state
  const [resendTo, setResendTo] = useState('');
  const [resendFrom, setResendFrom] = useState('');
  const [resendReplyTo, setResendReplyTo] = useState('');

  // Fetch snapshots list
  const { data: snapshotsData, isLoading: isLoadingSnapshots } = useQuery({
    queryKey: ['snapshots', templateId],
    queryFn: () =>
      httpGet<SnapshotListResponse>(`/api/v1/snapshots`, { templateId }),
    enabled: open,
  });

  // Fetch snapshot detail
  const { mutate: fetchSnapshotDetail, isPending: isLoadingDetail } =
    useMutation({
      mutationFn: (snapshotId: string) =>
        httpGet<SnapshotDetailResponse>(`/api/v1/snapshots/${snapshotId}`),
      onSuccess: (data) => {
        setSelectedSnapshot(data.snapshot);
        setResendTo(data.snapshot.to_emails.join(', '));
        setResendFrom(data.snapshot.from_email || '');
        setResendReplyTo(data.snapshot.reply_to || '');
      },
      onError: () => {
        toast.error('Failed to load snapshot details');
      },
    });

  // Resend mutation
  const { mutate: resendSnapshot, isPending: isResendPending } = useMutation({
    mutationFn: () => {
      if (!selectedSnapshotId) {
        throw new Error('No snapshot selected');
      }
      return httpPost(`/api/v1/snapshots/${selectedSnapshotId}/resend`, {
        to: resendTo,
        from: resendFrom,
        replyTo: resendReplyTo,
      });
    },
    onSuccess: () => {
      toast.success('Email has been resent from snapshot');
      setShowResendForm(false);
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to resend email');
    },
  });

  // Delete mutation
  const { mutate: deleteSnapshot, isPending: isDeletePending } = useMutation({
    mutationFn: () => {
      if (!selectedSnapshotId) {
        throw new Error('No snapshot selected');
      }
      return httpDelete(`/api/v1/snapshots/${selectedSnapshotId}`);
    },
    onSuccess: () => {
      toast.success('Snapshot deleted');
      setSelectedSnapshotId(null);
      setSelectedSnapshot(null);
      setShowDeleteConfirm(false);
      queryClient.invalidateQueries({ queryKey: ['snapshots', templateId] });
    },
    onError: () => {
      toast.error('Failed to delete snapshot');
    },
  });

  const snapshots = snapshotsData?.snapshots || [];

  function handleSelectSnapshot(snapshotId: string) {
    setSelectedSnapshotId(snapshotId);
    setShowResendForm(false);
    setShowDeleteConfirm(false);
    setSelectedSnapshot(null);
    fetchSnapshotDetail(snapshotId);
  }

  function handleBack() {
    setSelectedSnapshotId(null);
    setSelectedSnapshot(null);
    setShowResendForm(false);
    setShowDeleteConfirm(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-white px-2 py-1 text-sm text-black hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <ClockIcon className="mr-1 inline-block size-4" />
        <span className="hidden lg:inline-block">History</span>
      </DialogTrigger>

      {open && (
        <DialogContent className="z-[99999] flex max-w-[800px] flex-col border-none bg-transparent p-0 shadow-none max-[860px]:h-full max-[860px]:border-0 max-[860px]:p-2">
          <DialogHeader className="sr-only">
            <DialogTitle>Send History</DialogTitle>
            <DialogDescription>
              History of test sends for this template
            </DialogDescription>
          </DialogHeader>

          <div className="flex h-[80vh] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs">
            {/* Left panel: snapshot list */}
            <div className="flex w-[280px] shrink-0 flex-col border-r border-gray-200">
              <div className="border-b border-gray-200 px-4 py-3">
                <h3 className="text-sm font-medium">Send History</h3>
                <p className="text-xs text-gray-500">
                  {snapshots.length} snapshot{snapshots.length !== 1 ? 's' : ''}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto">
                {isLoadingSnapshots ? (
                  <div className="flex items-center justify-center p-6">
                    <Loader2Icon className="size-5 animate-spin text-gray-400" />
                  </div>
                ) : snapshots.length === 0 ? (
                  <div className="p-4 text-center text-sm text-gray-500">
                    No test sends yet
                  </div>
                ) : (
                  <ul>
                    {snapshots.map((snapshot) => (
                      <li key={snapshot.id}>
                        <button
                          className={cn(
                            'w-full cursor-pointer border-b border-gray-100 px-4 py-3 text-left transition-colors hover:bg-gray-50',
                            selectedSnapshotId === snapshot.id && 'bg-gray-50'
                          )}
                          onClick={() =>
                            handleSelectSnapshot(snapshot.id)
                          }
                        >
                          <p className="truncate text-sm font-medium">
                            {snapshot.subject}
                          </p>
                          <p className="truncate text-xs text-gray-500">
                            {snapshot.to_emails.join(', ')}
                          </p>
                          <p className="mt-1 text-xs text-gray-400">
                            {snapshot.created_at
                              ? new Date(snapshot.created_at).toLocaleString()
                              : ''}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Right panel: snapshot detail */}
            <div className="flex flex-1 flex-col overflow-hidden">
              {!selectedSnapshotId ? (
                <div className="flex flex-1 items-center justify-center text-sm text-gray-400">
                  Select a snapshot to view details
                </div>
              ) : isLoadingDetail ? (
                <div className="flex flex-1 items-center justify-center">
                  <Loader2Icon className="size-5 animate-spin text-gray-400" />
                </div>
              ) : selectedSnapshot ? (
                <>
                  {/* Detail header */}
                  <div className="border-b border-gray-200 px-4 py-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {selectedSnapshotId && (
                          <button
                            className="cursor-pointer text-sm text-gray-500 hover:text-gray-700"
                            onClick={handleBack}
                          >
                            &larr; Back
                          </button>
                        )}
                        <h4 className="truncate text-sm font-medium">
                          {selectedSnapshot.subject}
                        </h4>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          className="flex cursor-pointer items-center gap-1 rounded-md bg-black px-2 py-1 text-xs text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={isResendPending}
                          onClick={() => {
                            setShowResendForm(!showResendForm);
                            setShowDeleteConfirm(false);
                          }}
                        >
                          {isResendPending ? (
                            <Loader2Icon className="size-3 animate-spin" />
                          ) : (
                            <RefreshCwIcon className="size-3" />
                          )}
                          Resend
                        </button>
                        <button
                          className="flex cursor-pointer items-center gap-1 rounded-md bg-red-100 px-2 py-1 text-xs text-red-800 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={isDeletePending}
                          onClick={() => {
                            setShowDeleteConfirm(!showDeleteConfirm);
                            setShowResendForm(false);
                          }}
                        >
                          <Trash2Icon className="size-3" />
                          Delete
                        </button>
                      </div>
                    </div>

                    {/* Metadata */}
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                      <span>
                        <strong>To:</strong>{' '}
                        {selectedSnapshot.to_emails.join(', ')}
                      </span>
                      {selectedSnapshot.from_email && (
                        <span>
                          <strong>From:</strong> {selectedSnapshot.from_email}
                        </span>
                      )}
                      {selectedSnapshot.reply_to && (
                        <span>
                          <strong>Reply-To:</strong> {selectedSnapshot.reply_to}
                        </span>
                      )}
                      {selectedSnapshot.created_at && (
                        <span>
                          <strong>Sent:</strong>{' '}
                          {new Date(
                            selectedSnapshot.created_at
                          ).toLocaleString()}
                        </span>
                      )}
                      {selectedSnapshot.locale && (
                        <span>
                          <strong>Locale:</strong>{' '}
                          {(selectedSnapshot.locale as any)?.lang || 'en'}/
                          {(selectedSnapshot.locale as any)?.dir || 'ltr'}
                        </span>
                      )}
                      {!selectedSnapshot.template_id && (
                        <span className="rounded bg-yellow-50 px-1.5 py-0.5 text-yellow-700">
                          Template deleted
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Resend form */}
                  {showResendForm && (
                    <div className="border-b border-gray-200 bg-gray-50 px-4 py-3">
                      <div className="mb-2 flex items-center justify-between">
                        <h5 className="text-xs font-medium">
                          Resend Snapshot
                        </h5>
                        <button
                          className="cursor-pointer text-gray-400 hover:text-gray-600"
                          onClick={() => setShowResendForm(false)}
                        >
                          <XIcon className="size-3.5" />
                        </button>
                      </div>
                      <div className="space-y-2">
                        <Label className="flex items-center font-normal">
                          <span className="w-16 shrink-0 text-xs text-gray-600">
                            To
                          </span>
                          <Input
                            className="h-auto rounded border-gray-300 px-2 py-1 text-xs focus-visible:ring-0 focus-visible:ring-offset-0"
                            value={resendTo}
                            onChange={(e) => setResendTo(e.target.value)}
                            placeholder="recipient@example.com"
                          />
                        </Label>
                        <Label className="flex items-center font-normal">
                          <span className="w-16 shrink-0 text-xs text-gray-600">
                            From
                          </span>
                          <Input
                            className="h-auto rounded border-gray-300 px-2 py-1 text-xs focus-visible:ring-0 focus-visible:ring-offset-0"
                            value={resendFrom}
                            onChange={(e) => setResendFrom(e.target.value)}
                            placeholder="sender@example.com"
                          />
                        </Label>
                        <Label className="flex items-center font-normal">
                          <span className="w-16 shrink-0 text-xs text-gray-600">
                            Reply-To
                          </span>
                          <Input
                            className="h-auto rounded border-gray-300 px-2 py-1 text-xs focus-visible:ring-0 focus-visible:ring-offset-0"
                            value={resendReplyTo}
                            onChange={(e) => setResendReplyTo(e.target.value)}
                            placeholder="reply@example.com"
                          />
                        </Label>
                        <div className="flex justify-end">
                          <button
                            className="flex cursor-pointer items-center gap-1 rounded-md bg-black px-3 py-1.5 text-xs text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                            disabled={isResendPending || !resendTo || !resendFrom}
                            onClick={() => resendSnapshot()}
                          >
                            {isResendPending ? (
                              <Loader2Icon className="size-3 animate-spin" />
                            ) : (
                              <RefreshCwIcon className="size-3" />
                            )}
                            Send
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Delete confirmation */}
                  {showDeleteConfirm && (
                    <div className="border-b border-gray-200 bg-red-50 px-4 py-3">
                      <p className="mb-2 text-xs text-red-800">
                        Are you sure you want to delete this snapshot? This
                        action cannot be undone.
                      </p>
                      <div className="flex items-center gap-2">
                        <DialogClose>
                          <button
                            className="flex cursor-pointer items-center rounded-md bg-gray-100 px-3 py-1.5 text-xs hover:opacity-90"
                            onClick={() => setShowDeleteConfirm(false)}
                          >
                            Cancel
                          </button>
                        </DialogClose>
                        <button
                          className="flex cursor-pointer items-center gap-1 rounded-md bg-red-600 px-3 py-1.5 text-xs text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={isDeletePending}
                          onClick={() => deleteSnapshot()}
                        >
                          {isDeletePending ? (
                            <Loader2Icon className="size-3 animate-spin" />
                          ) : (
                            <Trash2Icon className="size-3" />
                          )}
                          Delete
                        </button>
                      </div>
                    </div>
                  )}

                  {/* HTML preview */}
                  <div className="flex-1 overflow-hidden">
                    <EmailPreviewIFrame
                      wrapperClassName="h-full w-full"
                      className="h-full w-full"
                      innerHTML={selectedSnapshot.html}
                    />
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
