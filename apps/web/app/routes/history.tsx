import type { Route } from './+types/history';
import { redirect, Link, useRevalidator } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeftIcon, EyeIcon, Loader2Icon, SendIcon } from 'lucide-react';
import { createSupabaseServerClient } from '~/lib/supabase/server';
import { mergeRouteModuleMeta } from '~/lib/merge-meta';
import { httpPost } from '~/lib/http';
import { cn } from '~/lib/classname';
import type { Database } from '~/types/database';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/dialog';
import { EmailPreviewIFrame } from '~/components/email-preview-iframe';

type Snapshot = Database['public']['Tables']['email_test_snapshots']['Row'];

export const meta = mergeRouteModuleMeta(() => [
  { title: 'Send History | Maily' },
  { name: 'robots', content: 'noindex' },
  { name: 'googlebot', content: 'noindex' },
]);

export async function loader(args: Route.LoaderArgs) {
  const { request } = args;
  const url = new URL(request.url);
  const templateId = url.searchParams.get('templateId');

  const headers = new Headers();
  const supabase = createSupabaseServerClient(request, headers);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw redirect('/login', { headers });
  }

  let query = supabase
    .from('email_test_snapshots')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (templateId) {
    query = query.eq('template_id', templateId);
  }

  const { data: snapshots } = await query;

  return { snapshots: snapshots ?? [], templateId };
}

function formatDate(value: string | null) {
  if (!value) {
    return '—';
  }
  return new Date(value).toLocaleString();
}

function StatusBadge({ status }: { status: string }) {
  const isSent = status === 'sent';
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        isSent ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
      )}
    >
      {status}
    </span>
  );
}

function ViewSnapshotDialog({ snapshot }: { snapshot: Snapshot }) {
  return (
    <Dialog>
      <DialogTrigger
        className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-sm text-black hover:bg-gray-100"
        title="View frozen email"
      >
        <EyeIcon className="size-3.5 shrink-0" />
        View
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{snapshot.subject}</DialogTitle>
        </DialogHeader>

        <dl className="grid grid-cols-[80px_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-gray-500">Template</dt>
          <dd>{snapshot.template_title ?? 'Deleted template'}</dd>
          <dt className="text-gray-500">From</dt>
          <dd>{snapshot.from_email}</dd>
          <dt className="text-gray-500">To</dt>
          <dd>{snapshot.to_email}</dd>
          {snapshot.profile_name ? (
            <>
              <dt className="text-gray-500">Profile</dt>
              <dd>{snapshot.profile_name}</dd>
            </>
          ) : null}
          {snapshot.locale ? (
            <>
              <dt className="text-gray-500">Locale</dt>
              <dd>{snapshot.locale}</dd>
            </>
          ) : null}
          <dt className="text-gray-500">Sent</dt>
          <dd>{formatDate(snapshot.created_at)}</dd>
          {snapshot.status !== 'sent' && snapshot.error_message ? (
            <>
              <dt className="text-gray-500">Error</dt>
              <dd className="text-red-600">{snapshot.error_message}</dd>
            </>
          ) : null}
        </dl>

        <EmailPreviewIFrame
          className="h-[60vh] w-full"
          innerHTML={snapshot.html}
          wrapperClassName="overflow-hidden rounded-md border border-gray-200"
        />
      </DialogContent>
    </Dialog>
  );
}

function HistoryRow({ snapshot }: { snapshot: Snapshot }) {
  const revalidator = useRevalidator();

  const { mutateAsync: resend, isPending } = useMutation({
    mutationFn: () => httpPost(`/api/v1/test-sends/${snapshot.id}/resend`, {}),
    onSettled: () => {
      revalidator.revalidate();
    },
  });

  return (
    <tr className="border-b border-gray-100 last:border-b-0">
      <td className="whitespace-nowrap py-3 pr-4 text-sm text-gray-600">
        {formatDate(snapshot.created_at)}
      </td>
      <td className="py-3 pr-4 text-sm font-medium text-gray-900">
        {snapshot.subject}
      </td>
      <td className="py-3 pr-4 text-sm text-gray-600">{snapshot.to_email}</td>
      <td className="py-3 pr-4 text-sm text-gray-600">
        {snapshot.template_title ?? (
          <span className="italic text-gray-400">Deleted template</span>
        )}
      </td>
      <td className="py-3 pr-4">
        <StatusBadge status={snapshot.status} />
      </td>
      <td className="py-3">
        <div className="flex items-center justify-end gap-1.5">
          <ViewSnapshotDialog snapshot={snapshot} />
          <button
            className="inline-flex items-center gap-1 rounded-md bg-black px-2 py-1 text-sm text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
            disabled={isPending}
            onClick={() => {
              toast.promise(resend(), {
                loading: 'Re-sending email...',
                success: 'Email has been re-sent',
                error: (err) => err?.message || 'Failed to re-send email',
              });
            }}
          >
            {isPending ? (
              <Loader2Icon className="size-3.5 shrink-0 animate-spin" />
            ) : (
              <SendIcon className="size-3.5 shrink-0" />
            )}
            Re-send
          </button>
        </div>
      </td>
    </tr>
  );
}

export default function HistoryPage(props: Route.ComponentProps) {
  const { snapshots, templateId } = props.loaderData;
  const backTo = templateId ? `/templates/${templateId}` : '/templates';

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="mb-6">
        <Link
          className="mb-3 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800"
          to={backTo}
        >
          <ArrowLeftIcon className="size-4 shrink-0" />
          Back to editor
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Send history</h1>
        <p className="mt-1 text-sm text-gray-500">
          Every test send is frozen as a snapshot. Re-send uses the saved
          content, so it is unaffected by later template edits or deletion.
        </p>
      </header>

      {snapshots.length === 0 ? (
        <div className="rounded-md border border-dashed border-gray-200 py-16 text-center text-sm text-gray-500">
          No test sends yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-gray-200">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-left">
                <th className="px-4 py-2 text-xs font-medium text-gray-500">
                  Date
                </th>
                <th className="px-4 py-2 text-xs font-medium text-gray-500">
                  Subject
                </th>
                <th className="px-4 py-2 text-xs font-medium text-gray-500">
                  To
                </th>
                <th className="px-4 py-2 text-xs font-medium text-gray-500">
                  Template
                </th>
                <th className="px-4 py-2 text-xs font-medium text-gray-500">
                  Status
                </th>
                <th className="px-4 py-2 text-right text-xs font-medium text-gray-500">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="[&_td:first-child]:pl-4 [&_td:last-child]:pr-4">
              {snapshots.map((snapshot) => (
                <HistoryRow key={snapshot.id} snapshot={snapshot} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
