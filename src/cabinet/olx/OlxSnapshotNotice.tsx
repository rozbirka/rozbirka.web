import { DateValue, Notice } from '@/components/app'
import { useT } from '@/i18n'
import { olxLiveMessages } from './olx-live-messages'

export function OlxSnapshotNotice({
  checkedAt,
}: {
  checkedAt?: string | null
}) {
  const t = useT(olxLiveMessages)
  return (
    <Notice tone="warn">
      {t('advertSnapshotStale')}{' '}
      {checkedAt && (
        <>
          {t('checkedAt')} <DateValue value={checkedAt} />
        </>
      )}
    </Notice>
  )
}
