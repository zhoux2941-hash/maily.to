import type { Route } from './+types/templates.$templateId';
import { redirect, type MetaFunction } from 'react-router';
import { createSupabaseServerClient } from '~/lib/supabase/server';
import { EmailEditorSandbox } from '~/components/email-editor-sandbox';
import { mergeRouteModuleMeta } from '~/lib/merge-meta';
import { mapTemplateRow, mapVariantRow } from '~/lib/locale-boundary';

export const meta: Route.MetaFunction = mergeRouteModuleMeta((args) => {
  const { templateData } = args.data;

  const title = templateData
    ? `${templateData.template.title} | Maily`
    : 'Template | Maily';
  const description = templateData
    ? `Edit your template: ${templateData.template.title}`
    : 'Edit your template.';

  return [
    { title },
    { name: 'description', content: description },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'og:title', content: title },
    { name: 'og:description', content: description },
    { name: 'robots', content: 'noindex' },
    { name: 'googlebot', content: 'noindex' },
  ];
});

export async function loader(args: Route.LoaderArgs) {
  const { request, params } = args;
  const { templateId } = params;

  const headers = new Headers();
  const supabase = createSupabaseServerClient(request, headers);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw redirect('/login', { headers });
  }

  // Fetch template shell
  const { data: template } = await supabase
    .from('templates')
    .select('*')
    .eq('id', templateId)
    .eq('user_id', user.id)
    .single();

  if (!template) {
    throw redirect('/templates');
  }

  // Fetch all locale variants
  const { data: variants } = await supabase
    .from('template_variants')
    .select('*')
    .eq('template_id', templateId)
    .order('locale');

  const templateData = {
    template: mapTemplateRow(template),
    variants: (variants || []).map(mapVariantRow),
  };

  return { templateData };
}

export default function TemplatePage(props: Route.ComponentProps) {
  const { loaderData } = props;
  const { templateData } = loaderData;

  return (
    <EmailEditorSandbox
      key={templateData.template.id}
      templateData={templateData}
      autofocus="end"
    />
  );
}
