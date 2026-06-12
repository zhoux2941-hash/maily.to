import { httpGet } from '~/lib/http';
import type { Database } from '~/types/database';

export type SnippetRow = Database['public']['Tables']['snippets']['Row'];

export const SNIPPETS_QUERY_KEY = ['snippets'] as const;

type ListSnippetsResponse = {
  snippets: SnippetRow[];
};

export function snippetsQueryOptions() {
  return {
    queryKey: SNIPPETS_QUERY_KEY,
    queryFn: () => httpGet<ListSnippetsResponse>('/api/v1/snippets'),
  };
}
