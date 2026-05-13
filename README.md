<p align="center">
  <img src="assets/logo.svg" alt="Foldo" width="120" height="120" />
</p>

<h1 align="center">foldo-claude</h1>

<p align="center">
  <strong>Drop screens onto a Foldo board from Claude (or any MCP-capable agent).</strong><br />
  Captures URLs, sticky notes, markdown PRDs, and images, with one command.
</p>

<p align="center">
  <a href="https://foldo.dev">foldo.dev</a> ·
  <a href="https://foldo.dev/docs">docs</a> ·
  <a href="https://foldo.dev/extension">chrome extension</a> ·
  <a href="LICENSE">MIT</a>
</p>

<p align="center">
  <img src="assets/screenshot-canvas.png" alt="A Foldo canvas with multiple branches and frames" width="780" />
</p>

---

## What this is

[Foldo](https://foldo.dev) is a Figma-style multiplayer canvas for reviewing AI-generated code. Branches become rows of live frames. Reviewers leave pinned comments. Agents push new commits in response.

This repo ships **two install paths** for hooking Claude (or any other MCP host) into Foldo so it can drop new screens onto your boards on your behalf:

1. **Stand-alone MCP server** ([install](#install-as-an-mcp-server)) — works with Claude Code, Cursor, Aider, custom agents, anything that speaks Model Context Protocol.
2. **Claude Code plugin** ([install](#install-as-a-claude-code-plugin)) — one command, bundles the MCP server + a skill that teaches Claude when to use each tool.

Both paths expose the same four tools:

| Tool | What it does |
|---|---|
| `foldo_list_boards` | List the boards the authenticated user can see. |
| `foldo_create_board` | Start a fresh board (owner = caller). |
| `foldo_capture_url` | Snapshot a public URL as a new app frame. |
| `foldo_add_frame` | Add a free-form frame: markdown, sticky note, or image. |

---

## Install as a Claude Code plugin

One command, in Claude Code:

```text
/plugin install lukataylo/foldo-claude
```

Then set the auth env var so the plugin can talk to your Foldo account:

```bash
# In your shell, before launching Claude Code:
export FOLDO_TOKEN="<paste from foldo.dev/settings → API tokens>"
```

Reload the plugin and you're done. The skill in `skills/foldo.md` teaches Claude when to reach for each tool; the four tools appear in the MCP tool picker as `foldo_*`.

## Install as an MCP server

If you're not using Claude Code (Cursor, Aider, a custom agent, the Anthropic API directly), wire it up the standard MCP way:

```bash
claude mcp add foldo -- npx -y github:lukataylo/foldo-claude foldo-mcp
```

Or, in your MCP host's config (the exact key name varies):

```jsonc
{
  "mcpServers": {
    "foldo": {
      "command": "npx",
      "args": ["-y", "github:lukataylo/foldo-claude", "foldo-mcp"],
      "env": {
        "FOLDO_API_URL": "https://api.foldo.dev",
        "FOLDO_TOKEN": "<your-token-here>"
      }
    }
  }
}
```

For local development, point the agent at your own server:

```jsonc
"env": {
  "FOLDO_API_URL": "http://localhost:4000",
  "FOLDO_TOKEN": "<dev-token>"
}
```

---

## Tools

### `foldo_list_boards`

```text
foldo_list_boards()
→ { boards: [{ id, name, repoSlug, role, branchCount, frameCount, commentCount, lastActivity }] }
```

Always call this first when the user says "my board". Cheap and idempotent.

### `foldo_create_board`

```text
foldo_create_board({
  name: "acme landing",
  repoSlug: "acme/landing",
  devUrl: "https://staging.acme.dev"   // optional
})
→ { board: { id, name, repoSlug, devUrl, createdAt } }
```

`repoSlug` must look like `owner/repo`. The caller becomes the board owner.

### `foldo_capture_url`

```text
foldo_capture_url({
  boardId: "b-...",
  url: "https://acme-landing-git-feat-cta.vercel.app/pricing",
  title: "feat/cta-revamp · pricing",        // optional
  viewport: { width: 1280, height: 900 }      // optional
})
→ { frame: { id, boardId, branchId, commitSha, commitMessage, capturedFromUrl } }
```

Foldo captures the URL by iframing it inside a canvas frame. Sites that send `X-Frame-Options: DENY` (most modern SaaS, anything behind SSO) will render blank — use the [Foldo Chrome extension](https://foldo.dev/extension) for those.

### `foldo_add_frame`

```text
foldo_add_frame({
  boardId: "b-...",
  content: {
    kind: "markdown" | "sticky" | "image",
    // … see below
  },
  branchId?: string,                  // defaults to captures branch
  position?: { x, y },                // server picks below existing frames
  size?: { width, height }            // sensible defaults per kind
})
→ { id, boardId, branchId, kind }
```

Content payloads:

```jsonc
// markdown
{ "kind": "markdown", "docPath": "notes/spec.md", "title": "Pricing v3 PRD", "body": "## Why\n..." }

// sticky
{ "kind": "sticky", "body": "ship it", "color": "yellow" }   // colors: yellow | pink | green | blue | lilac

// image (url or base64 data URL)
{ "kind": "image", "url": "https://example.com/shot.png", "alt": "before", "caption": "current pricing" }
{ "kind": "image", "dataUrl": "data:image/png;base64,iVBORw0KGgo..." }
```

---

## Auth

The MCP process reads two env vars at boot:

| Env var | Required | Default |
|---|---|---|
| `FOLDO_TOKEN` | yes | — |
| `FOLDO_API_URL` | no | `https://api.foldo.dev` |

Today you mint a token by:

1. Signing in at https://foldo.dev/login (or your local instance).
2. Copying `localStorage["foldo:token"]` from the browser DevTools.

A first-class **API tokens** UI is in flight at `foldo.dev/settings`. Once that ships, you'll mint long-lived tokens with a label there and the localStorage hack will fade.

Tokens grant access to every board your account can see. **Treat them like passwords.** Revoke from `/settings` (or `DELETE /api/auth/tokens/:id` once the API ships).

---

## Screenshots

<table>
<tr>
<td width="50%"><img src="assets/screenshot-home.png" alt="Foldo home screen with board grid" /></td>
<td width="50%"><img src="assets/screenshot-extension.png" alt="Foldo Chrome extension install page" /></td>
</tr>
<tr>
<td><sub>Home: your boards, recents, starred, account menu.</sub></td>
<td><sub>Extension: the companion path for auth-walled / X-Frame-Options pages.</sub></td>
</tr>
<tr>
<td><img src="assets/screenshot-canvas.png" alt="Foldo canvas with multiple branches" /></td>
<td><img src="assets/screenshot-capture.png" alt="Prepend-URL capture viewer" /></td>
</tr>
<tr>
<td><sub>Canvas: where the screens this plugin adds end up.</sub></td>
<td><sub><code>foldo.dev/c/&lt;url&gt;</code>: the equivalent capture flow without an MCP, useful for quick previews.</sub></td>
</tr>
</table>

---

## How it differs from the in-repo MCP

There are **two** Foldo MCP servers and they serve different jobs:

| | This repo (`foldo-claude`) | In the main repo (`apps/mcp/`) |
|---|---|---|
| Who installs it | Anyone with a Foldo account who wants to push screens from their agent | Developers working **inside** a Foldo-managed repo |
| Tools | `foldo_list_boards`, `foldo_create_board`, `foldo_capture_url`, `foldo_add_frame` | `foldo_freeze_current_state`, `foldo_replay_recipe`, `foldo_apply_edit_prompt`, `foldo_list_branches` |
| Touches your filesystem? | No | Yes — runs git, runs playwright |
| Auth | Bearer token to api.foldo.dev | Demo token; intended for local use |
| Distribution | This public repo | Lives in the main Foldo monorepo |

Run both at once if you want — they're independent.

---

## Development

```bash
git clone https://github.com/lukataylo/foldo-claude
cd foldo-claude
npm install
FOLDO_TOKEN=… npm run dev
```

The MCP server speaks JSON-RPC on stdio. To smoke-test by hand:

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | FOLDO_TOKEN=… node bin/foldo-mcp.mjs
```

`npm run typecheck` runs the TypeScript checker against `src/`.

---

## Contributing

Open a PR. Keep the runtime dependency list short — anything that needs a native build belongs in the heavier `apps/mcp/` server, not here.

## License

[MIT](LICENSE). Same as the rest of Foldo.
