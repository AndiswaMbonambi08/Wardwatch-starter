# WardWatch

The starter for the Week 8 revision challenge. Residents report faults in their ward (potholes, streetlights, burst pipes), and the ward officer works through them. This app shows the public list of fault types, lets people sign in, lists the faults they may see, and follows each one until it's fixed.

The brief (the rounds, the rules and the timings) is the PDF your instructor hands out. This file covers how to run the project and the API you'll be calling.

## Run it

You need Node 24, and **two terminals**.

```bash
npm ci
cp .env.example .env.local     # then fill in SESSION_SECRET (the file says how)
```

Terminal 1, the API:

```bash
npm run api                    # http://localhost:4100
```

Terminal 2, the app:

```bash
npm run dev                    # http://localhost:3000
```

If port 3000 is busy, stop Matric Compass or RondiTrack first.

Checks: `npm run typecheck`, `npm run lint`, `npm run build`.

## Accounts

Every account's password is `WardWatch-2026!`.

| Email | Role | Sees |
|---|---|---|
| `officer@wardwatch.test` | officer, Ward 58 | Every fault in Ward 58 (23) |
| `lerato@wardwatch.test` | resident, Ward 58 | Only her own faults (6) |
| `bongani@wardwatch.test` | resident, Ward 58 | Only his own faults |
| `naledi@wardwatch.test` | resident, Ward 12 | Only her own faults, in another ward |

## The API

A real HTTP server on port 4100, called by **your Next.js server**, never by the browser. It has no CORS headers, so a browser can't call it anyway. The contract is `openapi.json`, and `src/api/schema.d.ts` was generated from it with `npm run generate:api`.

**Read the contract before you code: it is not the same as Matric Compass.**

| Endpoint | Notes |
|---|---|
| `GET /api/v1/fault-types` | **Public: no token.** The same for everyone. |
| `POST /api/v1/auth/login` | Body `{ email, password }`. Returns `{ access_token, refresh_token, token_type, expires_in }`: **both tokens in the body, snake_case.** No cookies. |
| `POST /api/v1/auth/refresh` | Body `{ refresh_token }`. Returns new tokens. A refresh token works **once**; presenting a spent one revokes every token in its family. |
| `POST /api/v1/auth/logout` | Body `{ refresh_token }`. 204. |
| `GET /api/v1/me` | `{ id, name, email, role, ward }`. `role` is `"resident"` or `"officer"`, lower case. |
| `GET /api/v1/faults?status=&type=&sort=&pageSize=&pageToken=` | `{ items, nextPageToken }`. **`nextPageToken` is `null` on the last page.** `status` is `open`, `in_progress` or `fixed`; `type` is a fault type's `id`; `sort` is `newest` (the default) or `oldest`. Anything else is a 400. A page token only works with the filters and sort it came from. |
| `GET /api/v1/faults/{id}` | 404 if it doesn't exist **or isn't yours to see**. |
| `GET /api/v1/faults/{id}/updates` | The fault's history. **Slow: about 1.5 seconds.** |
| `POST /api/v1/faults/{id}/status` | Body `{ status, note? }`. **Officers only**: anyone else gets 403. |
| `POST /api/v1/faults` | Body `{ typeId, location, description }`. 201, 400 with an `errors` map, or 409. |

- **Access tokens last 2 minutes.** They're JWTs, so `exp` says when.
- Dates are UTC instants. `formatWhen` shows them in South African time.
- Every error is `application/problem+json`, with a `correlationId`.

## The control page

Open **http://localhost:4100** while the API runs. It shows every request the API received, newest first (a red row means a browser called it directly), and has buttons to:

- make the next `GET /faults` answer **500**;
- **revoke every session**, so every token stops working at once;
- reset the faults.

Restarting the API also resets the data and signs everyone out.

## What's here

| Path | What it is |
|---|---|
| `openapi.json`, `src/api/schema.d.ts`, `src/api/types.ts` | The contract, the generated types, and short names for them |
| `src/api/errors.ts`, `src/lib/errorMessages.ts`, `src/components/ErrorView.tsx` | `ApiError`, error wording, and the error view with its reference (Week 7) |
| `src/components/FaultCard.tsx`, `StatusBadge.tsx`, `FaultTimeline.tsx`, `CardSkeletons.tsx` | The fault's card, its status, its history, and loading placeholders. Ready to use. |
| `src/lib/dates.ts` | `formatWhen`: "28 Oct, 14:05", in South African time |
| `src/components/ui/` | shadcn: badge, button, card, input, label, native-select, skeleton |
| `fake-api/` | The API. You don't need to read or change it. |
| `BUG-HUNT.md`, `PROGRESS.md` | You fill these in |

`next.config.ts` already has `cacheComponents`, `partialPrefetching` and the React Compiler on, as Matric Compass does from Day 2.

Installed and ready, at the same versions as Matric Compass: `jose`, `server-only`, `openapi-fetch`, `nuqs`, `@tanstack/react-query`, `zustand` and `zod`.
