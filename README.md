# Mehmaan AI — web

The staff workspace, the marketing site and the embeddable guest widget. Next.js
16 App Router, React 19, TanStack Query, Tailwind, shadcn components.

This app has no server-side data layer of its own: every screen is a client
component that calls the API
([`muthukumar154/mehmaan-api`](https://github.com/muthukumar154/mehmaan-api))
from the browser with the Better Auth session cookie.

## Setup

```bash
pnpm install
cp .env.example .env.local     # NEXT_PUBLIC_API_URL=http://localhost:3000
pnpm dev                       # http://localhost:3001
```

`NEXT_PUBLIC_API_URL` is baked into the bundle at build time, so changing it means
a rebuild, not just a restart. The API must list this origin in `CORS_ORIGIN`, and
its `BETTER_AUTH_URL` must point at the API — one mismatch and every request 401s
in the browser while `curl` works fine.

## Two apps, one repository

The hotel product is the Next.js app at the root. The retail (shop) product is a
second app in `apps/retail`, which imports the shared sign-in form, inbox, UI
components and `lib` from the root (`@/…`); its own files are `@retail/…`.

```bash
cp apps/retail/.env.example apps/retail/.env.local
pnpm dev:retail                # http://localhost:3003
pnpm build:retail
```

Each app lists only its own kind of business (`meFor` in `lib/industry.ts`).
Both have the admin console under `/admin`: the hotel app's lists every business,
the shop app's lists shops only (`AdminScope` in `components/admin/scope.tsx`).
There a platform admin can also add a shop's products, size charts and shop info.
The API must list
both origins: `CORS_ORIGIN=http://localhost:3001,http://localhost:3003`. The
Dockerfile builds the hotel app by default and the shop app with
`--target retail`.

Shop screens: **Products** (owners add and edit and choose the product types,
staff change stock), **Size
charts**, and **Shop info**, which is the knowledge base in shop words
(`components/knowledge/wording.ts`). Product photos are shrunk in the browser
before upload (`lib/products.ts`). **Import** reads the shop's Excel or CSV
file in the browser (`lib/spreadsheet.ts`), and **Add photos** finds the product
of each photo by the code in its file name (`lib/photo-names.ts`).

## Routes

| Route | Who | What |
|---|---|---|
| `/` | public | marketing page, package and pricing copy, demo-request form |
| `/login` | public | email and password sign-in against the API |
| `/overview` | signed in | conversation counts, channel mix, open leads, unanswered questions |
| `/inbox` | signed in | live conversation list, message thread, staff reply, assign, resolve |
| `/leads` | signed in | pipeline board, status changes |
| `/knowledge` | signed in | knowledge sources, search, ingest and delete |
| `/questions` | signed in | questions the assistant could not answer; answer writes to the knowledge base |
| `/settings` | signed in | hotel profile, assistant persona, team, channel health, widget snippet |
| `/admin` | platform admin | every hotel, demo requests, job queue, health |
| `/embed/[slug]` | public | the guest chat, loaded in an iframe by `public/widget.js` |

Owners manage settings and knowledge; staff answer guests. The gate is
`canManage(role)` in `components/shell/page.tsx`, layered on top of the API's own
permission checks — never instead of them.

## How data flows

- `lib/config.ts` — `API_URL`, trailing slashes stripped.
- `lib/auth-client.ts` — Better Auth client pointed at the API's `/api/auth`.
- `lib/api.ts` — one `fetch` wrapper: credentials included, 401 redirects to
  `/login`, API errors surface as `ApiError` with the server's message.
- `lib/queries.ts`, `lib/workspace.ts` — every TanStack Query hook and the exact
  response shapes the API returns. Add new endpoints here, not inline in components.
- `lib/realtime.ts` — subscribes to `/api/hotels/:slug/events` and invalidates the
  relevant queries. The stream carries notifications only; the refetch is what
  actually loads data, so permissions are always re-checked by the API.
- `lib/hotel-store.ts` — the hotel chosen in the switcher, per browser. A user in
  several hotels sees whichever one they picked.

## Conventions

- All UI copy lives in `lib/copy.ts` so a second language can be added in one file.
- `app/(app)/*` is behind the shell; `app/(marketing)/*` and `app/embed/*` are not.
- Pages set `export const instant = false` when they cannot render without a
  session. With cache components enabled, that is what keeps them out of the
  static shell instead of rendering a wrong first frame.
- Read `AGENTS.md` before touching this app: this Next.js version differs from
  older documentation, and `node_modules/next/dist/docs/` is the source of truth.

## Checks

```bash
pnpm typecheck
pnpm lint
pnpm build
pnpm build:retail
```

There is no component test suite yet. The inbox — optimistic send, SSE refetch and
pagination — is where regressions will hide first, so changes there deserve a
manual pass against the API.
