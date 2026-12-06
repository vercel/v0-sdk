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

Install the server SDK in the chatbot repository:

```bash
pnpm add v0
```

Add a server route such as `app/api/v0/chats/route.ts`:

```ts
import { v0 } from "v0";

export async function POST(request: Request) {
  const { message } = (await request.json()) as { message?: string };

  if (!process.env.V0_API_KEY) {
    return Response.json({ error: "V0_API_KEY is not configured" }, { status: 503 });
  }

  if (typeof message !== "string" || message.trim().length === 0) {
    return Response.json({ error: "message is required" }, { status: 400 });
  }

  const result = await v0.chats.create({ message: message.trim() });

  if (result.error) {
    return Response.json({ error: result.error.message }, { status: 502 });
  }

  return Response.json({ chat: result.data.chat });
}
```

The existing Anthropic/Fireworks/Groq chat route remains unchanged. This adds v0 app generation as a separate server capability without forcing an AI SDK major-version migration.

## eve template integration

Install the server SDK in the eve template repository:

```bash
pnpm add v0
```

Add an eve tool at `agent/tools/v0_create_chat.ts`:

```ts
import { v0 } from "v0";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description: "Create a v0-generated application from a natural-language request.",
  inputSchema: z.object({ message: z.string().min(1) }),
  async execute({ message }) {
    if (!process.env.V0_API_KEY) {
      throw new Error("V0_API_KEY is not configured");
    }

    const result = await v0.chats.create({ message });

    if (result.error) {
      throw new Error(result.error.message);
    }

    return {
      chatId: result.data.chat.id,
      webUrl: result.data.chat.webUrl,
    };
  },
});
```

This keeps eve as the agent/orchestration runtime and exposes v0 generation as a narrowly scoped tool. Do not replace eve, auth, chat persistence, or memory with copied code from another repository.

## Environment and security

Set `V0_API_KEY` only in the server-side environment for each Preview deployment. Do not commit secrets, add the key to `.env.example` with a real value, or expose it to client-side code.

The existing starter modes in `ask-chat-template` remain independent. Database, Blob, Neon, Upstash, Sign in with Vercel, and Vercel Connect provisioning are not required for the basic v0 tool, and no paid service should be provisioned as part of this integration.

## Validation gates

1. Install the SDK and regenerate the lockfile with the repository's pinned package manager.
2. Run typecheck and production build.
3. Test the chatbot route with missing key, invalid payload, API error, and successful response.
4. Test the eve tool with missing key, API error, and successful response.
5. Confirm the API key is absent from browser bundles and client network requests.
6. Verify each Preview independently before considering any merge.

This is an integration contract and implementation reference. The application repositories are not modified by this document alone.
