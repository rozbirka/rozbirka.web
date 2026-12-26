import { registrationReferral } from '../src/auth/referral'

const name = 'rozbirka_referral'

export function readReferral(request: Request) {
  const entries = (request.headers.get('cookie') ?? '')
    .split(';')
    .map((value) => value.trim())
    .filter((value) => value.startsWith(`${name}=`))
  if (entries.length !== 1) return undefined
  const values = entries[0].slice(name.length + 1).split('.')
  const first = registrationReferral(values[0])
  const last = registrationReferral(values[1])
  return first && last && values.length === 2 ? { first, last } : undefined
}

// Only opaque visit IDs. Identity verifies existence, age and campaign state at sign-up.
export function referralCookie(
  url: URL,
  touch?: { first: string; last: string },
) {
  const local =
    url.protocol === 'http:' &&
    ['localhost', '127.0.0.1'].includes(url.hostname)
  const value = touch ? `${touch.first}.${touch.last}` : ''
  return `${name}=${value}; Max-Age=${touch ? 30 * 86400 : 0}; HttpOnly; ${local ? '' : 'Secure; '}SameSite=Lax; Path=/`
}
