import type { StatusTone } from '@/components/app'
import type { OlxBatchResult } from './OlxBatchSheet'
import type { olxBatchMessages } from './olx-batch-messages'

type Message = keyof typeof olxBatchMessages.uk
export type OlxBatchStatus = OlxBatchResult['status']

/**
 * Publication review groups, in the order the seller works through them:
 * what still needs data first, then what is ready, then everything that the
 * batch will not touch.
 */
export const splitGroups = [
  { status: 'blocked', heading: 'blockedGroup', tone: 'warn' },
  { status: 'ready', heading: 'readyGroup', tone: 'ok' },
  { status: 'failed', heading: 'failedGroup', tone: 'danger' },
  { status: 'payment', heading: 'paymentGroup', tone: 'warn' },
  { status: 'pending', heading: 'pending', tone: 'info' },
  { status: 'skipped', heading: 'skipped', tone: 'neutral' },
  { status: 'replacement', heading: 'replacementGroup', tone: 'warn' },
  { status: 'linked', heading: 'linkedGroup', tone: 'neutral' },
  { status: 'excluded', heading: 'excludedGroup', tone: 'neutral' },
] as const satisfies readonly {
  status: OlxBatchStatus
  heading: Message
  tone: StatusTone
}[]

/** Rows in the order the list shows them, so "next" means the row below. */
export function orderedSplitRows(rows: readonly OlxBatchResult[]) {
  return splitGroups.flatMap((group) =>
    rows.filter((row) => row.status === group.status),
  )
}

/** The row the detail pane opens with: the first one that still needs data. */
export function defaultSplitRow(rows: readonly OlxBatchResult[]) {
  const ordered = orderedSplitRows(rows)
  return ordered.find((row) => row.status === 'blocked') ?? ordered[0]
}
