// MCP server wiring. Exposes the four foldo_* tools over stdio.

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { loadClientConfig, FoldoApiError, type ClientConfig } from './client.ts';
import {
  addFrameInputSchema,
  addFrameJsonSchema,
  runAddFrame,
} from './tools/addFrame.ts';
import {
  captureUrlInputSchema,
  captureUrlJsonSchema,
  runCaptureUrl,
} from './tools/captureUrl.ts';
import {
  createBoardInputSchema,
  createBoardJsonSchema,
  runCreateBoard,
} from './tools/createBoard.ts';
import {
  listBoardsInputSchema,
  listBoardsJsonSchema,
  runListBoards,
} from './tools/listBoards.ts';

function log(line: string): void {
  // stdout is reserved for the MCP JSON-RPC transport; everything human-readable
  // must go to stderr or the protocol breaks.
  process.stderr.write(`[foldo-mcp] ${line}\n`);
}

export async function start(): Promise<void> {
  let config: ClientConfig;
  try {
    config = loadClientConfig();
  } catch (err) {
    log((err as Error).message);
    process.exit(2);
  }

  log(`baseUrl=${config.baseUrl} tokenPrefix=${config.token.slice(0, 6)}…`);

  const server = new Server(
    { name: 'foldo-mcp', version: '0.1.0' },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: 'foldo_list_boards',
        description:
          "List the Foldo boards the authenticated user can see. Always call this first when the user asks to do something on 'their' board — every other tool needs a boardId.",
        inputSchema: listBoardsJsonSchema,
      },
      {
        name: 'foldo_create_board',
        description:
          'Create a new Foldo board. Use this when the user explicitly wants to start a fresh board (e.g. "make a new board for pixel/website"). The caller becomes the owner.',
        inputSchema: createBoardJsonSchema,
      },
      {
        name: 'foldo_capture_url',
        description:
          'Snapshot a public URL into a board as a new "app" frame. Best for previews, staging, and any page you want to discuss visually. The frame iframes the URL on the canvas — sites that block embedding (X-Frame-Options: DENY) will appear blank; use the Foldo Chrome extension for those.',
        inputSchema: captureUrlJsonSchema,
      },
      {
        name: 'foldo_add_frame',
        description:
          'Add a new free-form frame to a board. Supports three kinds: "markdown" (PRDs, design notes, READMEs), "sticky" (short coloured Post-its), and "image" (use a URL or a base64 data: URL). Use this when the user wants to drop standalone content onto the canvas that isn\'t tied to a running app.',
        inputSchema: addFrameJsonSchema,
      },
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const name = req.params.name;
    const args = (req.params.arguments ?? {}) as Record<string, unknown>;
    try {
      switch (name) {
        case 'foldo_list_boards': {
          listBoardsInputSchema.parse(args);
          return toolJsonResult(await runListBoards(config));
        }
        case 'foldo_create_board': {
          const parsed = createBoardInputSchema.parse(args);
          return toolJsonResult(await runCreateBoard(config, parsed));
        }
        case 'foldo_capture_url': {
          const parsed = captureUrlInputSchema.parse(args);
          return toolJsonResult(await runCaptureUrl(config, parsed));
        }
        case 'foldo_add_frame': {
          const parsed = addFrameInputSchema.parse(args);
          return toolJsonResult(await runAddFrame(config, parsed));
        }
        default:
          return toolErrorResult(`unknown tool: ${String(name)}`);
      }
    } catch (err) {
      const message =
        err instanceof FoldoApiError
          ? `${err.code}: ${err.message}`
          : err instanceof Error
            ? err.message
            : String(err);
      log(`tool ${String(name)} failed: ${message}`);
      return toolErrorResult(message);
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  log('stdio ready');

  const shutdown = async (signal: string): Promise<void> => {
    log(`received ${signal}, shutting down`);
    try {
      await server.close();
    } catch {
      /* noop */
    }
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

function toolJsonResult(value: unknown): {
  content: Array<{ type: 'text'; text: string }>;
} {
  return {
    content: [{ type: 'text', text: JSON.stringify(value, null, 2) }],
  };
}

function toolErrorResult(message: string): {
  content: Array<{ type: 'text'; text: string }>;
  isError: true;
} {
  return {
    content: [{ type: 'text', text: `error: ${message}` }],
    isError: true,
  };
}
