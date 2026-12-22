import type { OlxLocalAdvert } from '@/api/olx-live'
import { StatusPill } from '@/components/app'
import { useT } from '@/i18n'
import { olxLiveMessages } from './olx-live-messages'
import { olxPublicationMessages } from './olx-publication-messages'

export function OlxDraftStatus({ draft }: { draft: OlxLocalAdvert }) {
  const t = useT(olxLiveMessages)
  const tp = useT(olxPublicationMessages)
  if (draft.excluded) return <StatusPill>{tp('partTabExcluded')}</StatusPill>
  switch (draft.draftReadiness) {
    case 'ready':
      return <StatusPill tone="ok">{tp('partTabReady')}</StatusPill>
    case 'incomplete':
      return <StatusPill tone="warn">{t('advertWaiting')}</StatusPill>
    case 'unavailable':
      return <StatusPill>{t('draftCheckUnavailable')}</StatusPill>
    default:
      return null
  }
}
