import { z } from 'zod';
import { foldoFetch, type ClientConfig } from '../client.ts';

export const createBoardInputSchema = z
  .object({
    name: z.string().min(1).max(80),
    repoSlug: z.string().regex(/^[\w.-]+\/[\w.-]+$/, 'must look like owner/repo'),
    devUrl: z.string().url().optional(),
  })
  .strict();

export const createBoardJsonSchema = {
  type: 'object',
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 80 },
    repoSlug: { type: 'string', pattern: '^[\\w.-]+/[\\w.-]+$' },
    devUrl: { type: 'string', format: 'uri' },
  },
  required: ['name', 'repoSlug'],
  additionalProperties: false,
} as const;

interface CreateBoardResponse {
  board: {
    id: string;
    name: string;
    repoSlug: string;
    devUrl?: string;
    createdAt: string;
  };
}

export async function runCreateBoard(
  config: ClientConfig,
  args: z.infer<typeof createBoardInputSchema>,
): Promise<CreateBoardResponse> {
  return foldoFetch<CreateBoardResponse>(config, '/api/boards', {
    method: 'POST',
    body: args,
  });
}
