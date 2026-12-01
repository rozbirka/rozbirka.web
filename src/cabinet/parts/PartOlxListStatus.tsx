import { TriangleAlert } from 'lucide-react'
import type { PartOlxStatus } from '@/api/parts'
import type { StatusTone } from '@/components/app'
import { useFormat, useT } from '@/i18n'
import { cn } from '@/lib/utils'
import { olxLiveMessages } from '../olx/olx-live-messages'
import { usePartOlxPresentation } from './use-part-olx-presentation'

const statusDot: Record<StatusTone, string> = {
  neutral: 'border-current',
  ok: 'border-state-ok bg-state-ok',
  info: 'border-state-info bg-state-info',
  warn: 'border-state-warn bg-state-warn',
  danger: 'border-state-danger bg-state-danger',
}

export function PartOlxListStatus({ status }: { status: PartOlxStatus }) {
  const fmt = useFormat()
  const t = useT(olxLiveMessages)
  const { label, tone, reason, attention } = usePartOlxPresentation(status)
  const checkedAt = status.checkedAt ? fmt.dateTime(status.checkedAt) : null
  const checked = checkedAt ? t('checked', { date: checkedAt }) : null
  const description = [label, reason, checked].filter(Boolean).join(' · ')
  return (
    <span
      className={cn(
        'rounded-rz-xs border-app-line-2 text-micro inline-flex h-4 w-fit items-center gap-1 border px-1 font-mono leading-none font-semibold whitespace-nowrap',
        tone === 'neutral' ? 'text-app-dim' : 'text-app-strong',
      )}
      title={`OLX · ${description}`}
    >
      <span
        aria-hidden
        className={cn('size-1 rounded-full border', statusDot[tone])}
      />
      OLX
      {attention && (
        <TriangleAlert aria-hidden className="text-state-warn size-2.5" />
      )}
      <span className="sr-only"> · {description}</span>
    </span>
  )
}
