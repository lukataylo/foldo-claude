---
name: foldo
description: How and when to push screens (captures, sticky notes, markdown PRDs, images) onto a Foldo review board on the user's behalf.
---

# Foldo: adding screens from chat

Foldo (https://foldo.dev) is a Figma-style multiplayer canvas for reviewing AI-generated code. Each board is a grid of "frames"; reviewers leave comments, agents push new commits. This skill tells you when to use the four `foldo_*` tools that ship with this plugin.

## The decision tree

When the user asks to "add this to Foldo", "save this for review", "drop a note on the board", or similar, follow this order:

1. **Find the board.** Call `foldo_list_boards` first if you don't already know which board the user means. Show them the result and ask which one (don't guess unless there's only one). The response includes the board's `id`, `name`, and `repoSlug` plus simple counts.
2. **Pick the right tool for the screen type:**
   - A live URL (Vercel preview, staging, sandbox, localhost, anything in a browser) → **`foldo_capture_url`**.
   - A written note, PRD, or any markdown body → **`foldo_add_frame`** with `content.kind: "markdown"`.
   - A short, colourful reaction or TODO → **`foldo_add_frame`** with `content.kind: "sticky"`.
   - An image (screenshot the user just sent you, a published image URL, a data URL you generated) → **`foldo_add_frame`** with `content.kind: "image"`.
3. **Confirm.** After the tool returns a frame, tell the user the board name and that it's live; if you have the canvas URL pattern (e.g. `https://foldo.dev/board/<id>`) include it.

## Tool reference

### `foldo_list_boards`

No arguments. Returns `{ boards: [{ id, name, repoSlug, role, branchCount, frameCount, commentCount, lastActivity }] }`. Cheap, idempotent, call freely.

### `foldo_create_board`

Use only when the user **explicitly** wants to start a new board. Required: `name` (display string, up to 80 chars), `repoSlug` (must look like `owner/repo`). Optional: `devUrl`. The caller becomes the board owner.

### `foldo_capture_url`

Required: `boardId`, `url` (absolute, http/https). Optional: `title`, `viewport: { width, height }` (default 1280×900).

Caveat: Foldo captures the URL by iframing it. Sites that send `X-Frame-Options: DENY` (most modern SaaS, anything behind SSO) render blank inside the frame. When you suspect that's likely, mention the Foldo Chrome extension up front (https://foldo.dev/extension) — it handles auth-walled pages.

### `foldo_add_frame`

Required: `boardId` and a `content` object whose `kind` is `markdown`, `sticky`, or `image`.

- `markdown` content: `{ kind: "markdown", docPath: "notes/spec.md", title: "Pricing v3 PRD", body?: "..." }`. The `docPath` is just a label — it doesn't need to exist anywhere.
- `sticky` content: `{ kind: "sticky", body: "ship it", color?: "yellow" | "pink" | "green" | "blue" | "lilac" }`. Keep `body` short (a sentence or two); the frame is small.
- `image` content: `{ kind: "image", url: "https://...", alt?, caption? }` OR `{ kind: "image", dataUrl: "data:image/png;base64,..." }`. Prefer `url` when available; data URLs are limited to ~2 MB by the server.

Optional positional args (`branchId`, `position: {x,y}`, `size: {width,height}`) exist if you want to control layout, but you almost never need them — the server picks a sensible spot below the rest of the board.

## What this skill does NOT do

- Edit existing frames. There's no `foldo_update_frame` in this plugin.
- Move or delete frames. Use the Foldo canvas UI.
- Talk to a running app via Foldo's other MCP (the in-monorepo `apps/mcp/` server). That one handles freeze / replay / apply-edit and needs a local checkout of the repo being reviewed.

## Auth

The plugin reads two env vars when it starts:

- `FOLDO_TOKEN` — required. Bearer token. Mint at https://foldo.dev/settings → API tokens, or for now copy `localStorage["foldo:token"]` from a logged-in browser tab.
- `FOLDO_API_URL` — optional. Defaults to `https://api.foldo.dev`. Set to `http://localhost:4000` if you're developing Foldo locally.

If a tool returns `UNAUTHORIZED`, the token is missing, wrong, or has been revoked — tell the user to refresh it, don't keep retrying.
