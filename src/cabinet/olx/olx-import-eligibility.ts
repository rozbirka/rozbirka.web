import type { OlxAdvert } from '@/api/olx-live'

export function canImportOlxAdvert(advert: OlxAdvert) {
  return (
    !advert.linkedPart &&
    ['active', 'unpaid', 'limited'].includes(advert.status)
  )
}
