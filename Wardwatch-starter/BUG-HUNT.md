# Bug hunt (8 minutes)

Each snippet has at least one bug from Week 8. Under each one, write:

- **What breaks, and for whom:** one line.
- **The fix:** one line.

## 1

```tsx
// src/app/(app)/faults/[id]/page.tsx
export default async function FaultPage({ params }: PageProps<'/faults/[id]'>) {
  const fault = await getFault(params.id)
  return <FaultDetails fault={fault} />
}
```

- What breaks, and for whom:
- The fix:

## 2

```tsx
async function FaultsAndTypes() {
  const { api } = await signedInApi()
  const faults = await api.GET('/api/v1/faults')
  const types = await api.GET('/api/v1/fault-types')
  return <FaultList faults={faults.data} types={types.data} />
}
```

- What breaks, and for whom:
- The fix:

## 3

```ts
async function getMyFaults(accessToken: string) {
  'use cache'
  cacheLife('hours')
  const response = await fetch(`${process.env.API_BASE_URL}/api/v1/faults`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  return response.json()
}
```

- What breaks, and for whom:
- The fix:

## 4

```ts
// src/proxy.ts, after a successful refresh
const sealed = await sealSession(refreshed)
const response = NextResponse.next()
response.cookies.set(SESSION_COOKIE, sealed, sessionCookieOptions)
return response
```

- What breaks, and for whom:
- The fix:

## 5

```ts
'use server'

// Called by the "Mark fixed" button, which only officers can see.
export async function markFixed(faultId: string, role: string) {
  if (role !== 'officer') return { error: 'Only officers can do that.' }
  await serviceAccountApi.POST('/api/v1/faults/{id}/status', {
    params: { path: { id: faultId } },
    body: { status: 'fixed' },
  })
  refresh()
}
```

- What breaks, and for whom:
- The fix:

## 6

```tsx
'use client'
// The page renders the list on the server, from searchParams.
export function StatusFilter() {
  const [status, setStatus] = useQueryState('status', parseAsStringLiteral(statuses))
  return <NativeSelect value={status ?? ''} onChange={(e) => void setStatus(e.target.value || null)}>…</NativeSelect>
}
```

- What breaks, and for whom:
- The fix:

## 7

```tsx
const more = useInfiniteQuery({
  queryKey: ['faults'],
  queryFn: ({ pageParam }) => fetchPage(status, type, pageParam),
  initialPageParam: firstPageToken,
  getNextPageParam: (last) => last.nextPageToken ?? undefined,
})
```

- What breaks, and for whom:
- The fix:

## 8

```ts
'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useWatchlist = create(
  persist<WatchlistState>((set) => ({ watched: [], watch: (f) => set((s) => ({ watched: [...s.watched, f] })) }), {
    name: 'wardwatch:watchlist',
  }),
)
```

- What breaks, and for whom:
- The fix:
