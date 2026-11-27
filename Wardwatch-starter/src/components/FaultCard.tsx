import Link from 'next/link'
import { MapPin } from 'lucide-react'
import type { Fault } from '@/api/types'
import { StatusBadge } from '@/components/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatWhen } from '@/lib/dates'

// One fault, as a card that links to its page. No hooks and no 'use client':
// it renders on the server, and inside Client Components too.
export function FaultCard({ fault }: { fault: Fault }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <CardTitle className="text-base">
          <Link href={`/faults/${fault.id}`} className="underline-offset-4 hover:underline">
            {fault.typeName} <span className="font-normal text-muted-foreground">· {fault.id}</span>
          </Link>
        </CardTitle>
        <StatusBadge status={fault.status} />
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p className="flex items-center gap-1">
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          {fault.location}
        </p>
        <p className="line-clamp-2 text-muted-foreground">{fault.description}</p>
        <p className="text-xs text-muted-foreground">
          Reported {formatWhen(fault.reportedAt)} by {fault.reportedBy}
        </p>
      </CardContent>
    </Card>
  )
}
