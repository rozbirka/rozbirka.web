import type { OlxAdvert } from '@/api/olx-live'

export function exactOlxAdvertId(query: string) {
  const text = query.trim()
  const prefix =
    /^(?:(?:оголошення|advert|ogłoszenie)\s+)?(?:№|#|no\.|nr\.?)\s*/iu
  const digits = text.replace(prefix, '').replace(/\s/g, '')
  return /^[0-9]{1,30}$/.test(digits) &&
    (digits.length >= 6 || prefix.test(text))
    ? digits
    : null
}

export function filterOlxAdverts(adverts: OlxAdvert[], query: string) {
  const exact = exactOlxAdvertId(query)
  if (exact) return adverts.filter(({ id }) => id === exact)
  const title = query.trim().toLocaleLowerCase()
  const number = title.replace(/[\s#№]/g, '')

  return adverts.filter(
    (advert) =>
      advert.title.toLocaleLowerCase().includes(title) ||
      (number !== '' && advert.id.includes(number)),
  )
}
