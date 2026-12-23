import type { Thread } from '../types'

export type DateGroupLabel = 'Today' | 'Yesterday' | 'Previous 7 Days' | 'Older'

export function getDateGroup(iso: string): DateGroupLabel {
  const date = new Date(iso)
  const now = new Date()

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diffDays = Math.floor(
    (startOfToday.getTime() - startOfTarget.getTime()) / (1000 * 60 * 60 * 24)
  )

  if (diffDays <= 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays <= 7) return 'Previous 7 Days'
  return 'Older'
}

export function groupThreadsByDate(
  threads: Thread[]
): Array<{ label: DateGroupLabel; items: Thread[] }> {
  const order: DateGroupLabel[] = ['Today', 'Yesterday', 'Previous 7 Days', 'Older']
  const buckets = new Map<DateGroupLabel, Thread[]>()
  for (const label of order) buckets.set(label, [])

  for (const t of threads) {
    const label = getDateGroup(t.created_at)
    buckets.get(label)!.push(t)
  }

  return order
    .map((label) => ({ label, items: buckets.get(label) ?? [] }))
    .filter((group) => group.items.length > 0)
}

export function formatTimeShort(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
