import { CircleAlert, CircleCheck, CircleHelp, Wrench, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

const STATUS_STYLES: Record<string, { label: string; icon: LucideIcon; className: string }> = {
  open: { label: 'Open', icon: CircleAlert, className: 'text-red-700 dark:text-red-300' },
  in_progress: { label: 'In progress', icon: Wrench, className: 'text-amber-800 dark:text-amber-300' },
  fixed: {
    label: 'Fixed',
    icon: CircleCheck,
    className: 'bg-emerald-600/10 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300',
  },
}

// A word and an icon, never colour alone (WCAG 2.2 SC 1.4.1).
export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] ?? { label: status, icon: CircleHelp, className: '' }
  const Icon = style.icon
  return (
    <Badge variant="outline" className={style.className}>
      <Icon />
      {style.label}
    </Badge>
  )
}

export function statusLabel(status: string): string {
  return STATUS_STYLES[status]?.label ?? status
}
