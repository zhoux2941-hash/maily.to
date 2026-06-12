import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.check';
import { QARuleEngine } from '@maily-to/render';
import { serializeZodError } from '~/lib/errors';

export async function action(args: Route.ActionArgs) {
  const { request } = args;
  if (request.method !== 'POST') {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
  }

  const body = await request.json();
  const schema = z.object({
    content: z.string().min(1, 'Please provide content'),
    declaredVariables: z.array(z.string()).optional(),
  });

  const { data: bodyData, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { content, declaredVariables } = bodyData;
  const jsonContent = JSON.parse(content);

  const engine = new QARuleEngine();
  const qa = await engine.checkFull(jsonContent, {
    declaredVariables,
  });

  return { qa };
}
