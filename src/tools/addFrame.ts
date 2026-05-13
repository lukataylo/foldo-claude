import { z } from 'zod';
import { foldoFetch, type ClientConfig } from '../client.ts';

// We deliberately accept only the three "free-form" content kinds that an
// agent can usefully fill in without canvas context. App / arrow frames need
// iframes / coordinates that don't make sense from a chat conversation.

const STICKY_COLORS = ['yellow', 'pink', 'green', 'blue', 'lilac'] as const;

const markdownContent = z
  .object({
    kind: z.literal('markdown'),
    docPath: z.string().min(1).max(200),
    title: z.string().min(1).max(160),
    body: z.string().max(64_000).optional(),
  })
  .strict();

const stickyContent = z
  .object({
    kind: z.literal('sticky'),
    body: z.string().max(4_000),
    color: z.enum(STICKY_COLORS).optional(),
  })
  .strict();

const imageContent = z
  .object({
    kind: z.literal('image'),
    url: z.string().url().optional(),
    dataUrl: z.string().startsWith('data:image/').optional(),
    alt: z.string().max(200).optional(),
    caption: z.string().max(300).optional(),
  })
  .strict();

export const addFrameInputSchema = z
  .object({
    boardId: z.string().min(1),
    content: z.discriminatedUnion('kind', [
      markdownContent,
      stickyContent,
      imageContent,
    ]),
    branchId: z.string().min(1).optional(),
    position: z
      .object({
        x: z.number(),
        y: z.number(),
      })
      .optional(),
    size: z
      .object({
        width: z.number().positive().max(4096),
        height: z.number().positive().max(8192),
      })
      .optional(),
  })
  .strict()
  .refine(
    (a) =>
      a.content.kind !== 'image' ||
      Boolean(a.content.url) ||
      Boolean(a.content.dataUrl),
    { message: 'image content requires either url or dataUrl' },
  );

// JSON Schema in MCP form (subset of full Zod schema, simplified for client UX).
export const addFrameJsonSchema = {
  type: 'object',
  properties: {
    boardId: { type: 'string', minLength: 1 },
    content: {
      oneOf: [
        {
          type: 'object',
          properties: {
            kind: { const: 'markdown' },
            docPath: { type: 'string' },
            title: { type: 'string' },
            body: { type: 'string' },
          },
          required: ['kind', 'docPath', 'title'],
          additionalProperties: false,
        },
        {
          type: 'object',
          properties: {
            kind: { const: 'sticky' },
            body: { type: 'string' },
            color: { type: 'string', enum: [...STICKY_COLORS] },
          },
          required: ['kind', 'body'],
          additionalProperties: false,
        },
        {
          type: 'object',
          properties: {
            kind: { const: 'image' },
            url: { type: 'string', format: 'uri' },
            dataUrl: { type: 'string' },
            alt: { type: 'string' },
            caption: { type: 'string' },
          },
          required: ['kind'],
          additionalProperties: false,
        },
      ],
    },
    branchId: { type: 'string' },
    position: {
      type: 'object',
      properties: { x: { type: 'number' }, y: { type: 'number' } },
      required: ['x', 'y'],
      additionalProperties: false,
    },
    size: {
      type: 'object',
      properties: {
        width: { type: 'number', exclusiveMinimum: 0 },
        height: { type: 'number', exclusiveMinimum: 0 },
      },
      required: ['width', 'height'],
      additionalProperties: false,
    },
  },
  required: ['boardId', 'content'],
  additionalProperties: false,
} as const;

interface AddFrameResponse {
  id: string;
  boardId: string;
  branchId: string;
  kind: string;
}

const DEFAULT_SIZES: Record<string, { width: number; height: number }> = {
  markdown: { width: 540, height: 700 },
  sticky: { width: 220, height: 180 },
  image: { width: 480, height: 320 },
};

export async function runAddFrame(
  config: ClientConfig,
  args: z.infer<typeof addFrameInputSchema>,
): Promise<AddFrameResponse> {
  // Best-guess values for the canvas fields the agent doesn't usually know.
  const board = await foldoFetch<{
    board: { id: string; name: string; repoSlug: string };
    frames: Array<{ position: { x: number; y: number }; size: { width: number; height: number } }>;
    branches: Array<{ id: string; headSha: string; name: string }>;
  }>(config, `/api/boards/${encodeURIComponent(args.boardId)}`);

  const branchId =
    args.branchId ??
    board.branches.find((b) => b.name === 'captures')?.id ??
    board.branches[0]?.id ??
    'main';
  const headSha = board.branches.find((b) => b.id === branchId)?.headSha ?? '0000000';

  // Drop new frames just below the lowest existing one.
  const maxY = board.frames.reduce(
    (m, f) => Math.max(m, f.position.y + f.size.height),
    0,
  );
  const size =
    args.size ?? DEFAULT_SIZES[args.content.kind as keyof typeof DEFAULT_SIZES] ?? DEFAULT_SIZES.sticky;
  const position = args.position ?? { x: 80, y: maxY + 120 };

  return foldoFetch<AddFrameResponse>(config, '/api/frames', {
    method: 'POST',
    body: {
      boardId: args.boardId,
      branchId,
      commitSha: headSha,
      commitMessage: commitMessageFor(args.content),
      kind: args.content.kind,
      position,
      size,
      content: args.content,
    },
  });
}

function commitMessageFor(c: z.infer<typeof addFrameInputSchema>['content']): string {
  if (c.kind === 'markdown') return `doc: ${c.title}`;
  if (c.kind === 'sticky') return `sticky: ${truncate(c.body, 48)}`;
  if (c.kind === 'image') return `image: ${truncate(c.caption ?? c.alt ?? 'attachment', 48)}`;
  return 'frame';
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}
