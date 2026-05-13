import { z } from 'zod';
import { foldoFetch, type ClientConfig } from '../client.ts';

export const captureUrlInputSchema = z
  .object({
    boardId: z.string().min(1),
    url: z.string().url(),
    title: z.string().min(1).max(120).optional(),
    viewport: z
      .object({
        width: z.number().int().positive().max(4096),
        height: z.number().int().positive().max(8192),
      })
      .optional(),
  })
  .strict();

export const captureUrlJsonSchema = {
  type: 'object',
  properties: {
    boardId: { type: 'string', minLength: 1 },
    url: { type: 'string', format: 'uri' },
    title: { type: 'string', minLength: 1, maxLength: 120 },
    viewport: {
      type: 'object',
      properties: {
        width: { type: 'integer', minimum: 1, maximum: 4096 },
        height: { type: 'integer', minimum: 1, maximum: 8192 },
      },
      required: ['width', 'height'],
      additionalProperties: false,
    },
  },
  required: ['boardId', 'url'],
  additionalProperties: false,
} as const;

interface CaptureResponse {
  frame: {
    id: string;
    boardId: string;
    branchId: string;
    commitSha: string;
    commitMessage: string;
    capturedFromUrl?: string;
  };
}

export async function runCaptureUrl(
  config: ClientConfig,
  args: z.infer<typeof captureUrlInputSchema>,
): Promise<CaptureResponse> {
  return foldoFetch<CaptureResponse>(config, '/api/captures', {
    method: 'POST',
    body: {
      boardId: args.boardId,
      url: args.url,
      title: args.title ?? new URL(args.url).host,
      viewport: args.viewport ?? { width: 1280, height: 900 },
    },
  });
}
