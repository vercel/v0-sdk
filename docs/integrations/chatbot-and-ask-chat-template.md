# Chatbot and eve template integration

This document defines the safe integration boundary for the two companion repositories.

## Repositories

- `752nb24b5k-sudo/chatbot`: Next.js 15 chatbot UI using AI SDK 5.
- `752nb24b5k-sudo/ask-chat-template`: Next.js 16 + eve 1.2.0 agent template using AI SDK 7, pnpm 12, and Node 26.
- `752nb24b5k-sudo/v0-sdk`: server SDK package `v0` and React adapter `@v0-sdk/react`.

## Compatibility decision

Do not install `@v0-sdk/react` directly into the current chatbot branch yet. Its peer dependency is `ai ^7.0.0`, while the chatbot currently pins `ai 5.0.0-beta.25` and `@ai-sdk/react 2.0.0-beta.25`. A direct client-transport integration would require a separately reviewed AI SDK 7 migration.

The server package `v0` is the shared integration boundary. Keep `V0_API_KEY` server-side; never expose it through a `NEXT_PUBLIC_*` variable or browser bundle.

## Chatbot integration

The chatbot repository now contains a server-only adapter in `lib/v0.server.ts` and authenticated routes:

- `POST /api/v0/chats` creates a v0 chat.
- `POST /api/v0/chats/:chatId/messages` proxies the v0 SSE message stream.
- `POST /api/v0/chats/:chatId/resume` resumes an existing stream.

The routes require a server-to-server bearer token named `V0_PROXY_TOKEN`. The upstream API key is read only from `V0_API_KEY`. Neither secret is sent to browser code. Do not expose these endpoints to a browser client unless that client has a separate trusted server-side authentication flow.

The adapter calls the v0 API v2 contract directly (`https://api.v0.dev/v2`) and preserves the upstream SSE body. It does not install `@v0-sdk/react`, so the chatbot remains on AI SDK 5 without a peer-dependency conflict with the SDK React package's AI SDK 7 requirement.

## eve template integration

The eve template now contains `agent/lib/v0.ts` and the auto-discovered tool `agent/tools/v0_create_chat.ts`. The tool creates a v0 chat from a validated prompt and returns its chat ID to the agent. It runs server-side and reads `V0_API_KEY` only from the environment.

The tool uses the v0 API v2 create-chat endpoint directly. It does not replace eve, the existing app authentication, chat persistence, or memory. Streaming follow-up can be added through the same v0 message-stream endpoint when the agent workflow requires it.

## Environment and security

Set `V0_API_KEY` only in the server-side environment for each Preview deployment. For the chatbot proxy routes, also set `V0_PROXY_TOKEN` as a separate high-entropy server-to-server credential. Do not commit either secret or expose either to client-side code.

The existing starter modes in `ask-chat-template` remain independent. Database, Blob, Neon, Upstash, Sign in with Vercel, and Vercel Connect provisioning are not required for the basic v0 tool, and no paid service should be provisioned as part of this integration.

## Validation gates

1. Keep the v0 API adapter server-side; no client SDK dependency or lockfile change is required for the current integration.
2. Run typecheck and production build.
3. Test the chatbot routes with missing proxy token (503), invalid token (401), invalid payload (400), upstream API error (502), and successful create/stream/resume requests.
4. Test the eve tool with missing key, API error, and successful response.
5. Confirm the API key is absent from browser bundles and client network requests.
6. Verify each Preview independently before considering any merge.

The companion repositories contain the adapter implementations on their staging branches; this document records their integration contract.
