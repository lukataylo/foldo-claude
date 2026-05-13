import { z } from 'zod';
import { foldoFetch, type ClientConfig } from '../client.ts';

export const listBoardsInputSchema = z.object({}).strict();
export const listBoardsJsonSchema = {
  type: 'object',
  properties: {},
  additionalProperties: false,
} as const;

interface HomeBoardSummary {
  id: string;
  name: string;
  repoSlug: string;
  devUrl?: string;
  role?: 'owner' | 'editor' | 'viewer';
  branchCount: number;
  frameCount: number;
  commentCount: number;
  lastActivity: string | null;
}

interface HomeResponse {
  boards: HomeBoardSummary[];
}

export async function runListBoards(config: ClientConfig): Promise<{
  boards: HomeBoardSummary[];
}> {
  const data = await foldoFetch<HomeResponse>(config, '/api/home');
  return { boards: data.boards };
}
