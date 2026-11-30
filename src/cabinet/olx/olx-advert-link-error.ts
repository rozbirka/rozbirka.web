import { normalizeApiProblem } from '@/api/errors'
import {
  olxPublicationFailures,
  type olxPublicationMessages,
} from './olx-publication-messages'

const linkFailures: Record<string, keyof typeof olxPublicationMessages.uk> = {
  OLX_ADVERT_ALREADY_LINKED: 'linkAlreadyUsed',
  OLX_ADVERT_UNAVAILABLE: 'linkAdvertUnavailable',
  OLX_NOT_FOUND: 'linkAdvertUnavailable',
  OLX_INVALID_ADVERT: 'linkAdvertUnavailable',
  OLX_DRAFT_CHANGED: 'linkPartChanged',
  OLX_ALREADY_CREATED: 'linkPartChanged',
  OLX_INVALID_RESPONSE: 'linkProviderResponse',
  OLX_DISABLED: 'linkSyncUnavailable',
  OLX_WRITE_DISABLED: 'linkSyncUnavailable',
  FORBIDDEN: 'linkPermission',
}

export function olxAdvertLinkError(
  error: unknown,
): keyof typeof olxPublicationMessages.uk {
  const { kind, code = '' } = normalizeApiProblem(error)
  if (kind === 'forbidden') return 'linkPermission'
  if (kind === 'not-found' && !Object.hasOwn(linkFailures, code))
    return 'linkPartChanged'
  if (Object.hasOwn(linkFailures, code)) return linkFailures[code]!
  return Object.hasOwn(olxPublicationFailures, code)
    ? olxPublicationFailures[code]!
    : 'linkError'
}
