# Shared OpenNext → Cloudflare Workers template

This folder is a copyable reference for an existing Next.js App Router application. It is not a deployable application and is intentionally outside the v0 SDK Bun workspace.

## Baseline

- Node.js `>=22.12.0`
- `@opennextjs/cloudflare@1.20.20`
- `wrangler@4.171.0`
- `open-next.config.ts` located at the Next.js application root
- `wrangler.jsonc` with a unique staging Worker name

Copy the config files into the Next.js application root, replace the Worker name, and add the pinned development dependencies to that application's own manifest. Regenerate and commit that application's lockfile with its package manager; do not share lockfiles across repositories.

## Validation

Run the app's existing typecheck, lint, and production build first. Then run:

```sh
npm run build:worker
npx wrangler deploy --dry-run
```

The project acceptance gate is stricter than the platform's general upload ceiling: the gzip size reported by Wrangler must be **below 3 MiB**. CI must fail closed if Wrangler does not report a size or if the bundle is at or above 3072 KiB.

Preview and deploy commands are intentionally separate. A dry run is not a deployment; do not deploy, change DNS, or create paid resources without explicit approval.
