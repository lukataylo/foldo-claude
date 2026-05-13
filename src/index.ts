// Entry point. Spawned by `npx -y github:lukataylo/foldo-claude foldo-mcp`,
// the Claude Code plugin loader, or any other MCP host. Stdio only.

import { start } from './server.ts';

start().catch((err) => {
  process.stderr.write(`[foldo-mcp] fatal: ${(err as Error).stack ?? err}\n`);
  process.exit(1);
});
