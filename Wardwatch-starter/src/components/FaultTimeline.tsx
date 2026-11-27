import type { FaultUpdate } from '@/api/types'
import { StatusBadge } from '@/components/StatusBadge'
import { formatWhen } from '@/lib/dates'

// A fault's history, oldest first, as GET /faults/{id}/updates returns it.
export function FaultTimeline({ updates }: { updates: FaultUpdate[] }) {
  return (
    <ol className="space-y-3 border-l pl-4">
      {updates.map((update) => (
        // An update has no id, but the list only ever grows at the end.
        <li key={`${update.at}|${update.status}`} className="space-y-1 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={update.status} />
            <span className="text-muted-foreground">
              {formatWhen(update.at)} · {update.by}
            </span>
          </div>
          {update.note !== null && <p>{update.note}</p>}
        </li>
      ))}
    </ol>
  )
}
