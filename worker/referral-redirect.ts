import { registrationReferral } from '../src/auth/referral'
import { readReferral, referralCookie } from './referral-cookie'
import { callIdentity, upstreamData, type SessionEnv } from './session'

export async function referralRedirect(
  request: Request,
  url: URL,
  env: SessionEnv,
) {
  const short = /^\/r\/([a-z0-9][a-z0-9-]{1,30}[a-z0-9])\/?$/i.exec(
    url.pathname,
  )
  const legacy =
    /^\/login\/?$/.test(url.pathname) &&
    url.searchParams.get('purpose') === 'registration' &&
    url.searchParams.getAll('ref').length === 1
      ? registrationReferral(url.searchParams.get('ref'))
      : undefined
  const code = short?.[1] ?? legacy
  if (!code || !['GET', 'HEAD'].includes(request.method)) return null
  const target = new URL('/login', url)
  if (legacy) target.search = url.search
  target.searchParams.delete('ref')
  target.searchParams.set('purpose', 'registration')
  const headers = new Headers({
    Location: target.pathname + target.search,
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex',
    'Referrer-Policy': 'no-referrer',
  })
  const redirect = () => new Response(null, { status: 302, headers })
  const purpose =
    request.headers.get('sec-purpose') ?? request.headers.get('purpose')
  const destination = request.headers.get('sec-fetch-dest')
  if (
    request.method !== 'GET' ||
    !env.AUTH_REGISTRATION_KEY ||
    purpose?.includes('prefetch') ||
    (destination && destination !== 'document')
  )
    return redirect()

  const response = await callIdentity(
    `${env.CORE_ORIGIN}/auth/referrals/visit`,
    { code, firstVisitId: readReferral(request)?.first },
    undefined,
    {
      key: env.AUTH_REGISTRATION_KEY,
      clientIp: request.headers.get('CF-Connecting-IP'),
    },
    'POST',
    undefined,
    AbortSignal.timeout(2500),
  )
  if (response?.status === 200) {
    const data = await upstreamData(response)
    if (data && typeof data === 'object' && 'first' in data && 'last' in data) {
      const first = registrationReferral(data.first)
      const last = registrationReferral(data.last)
      if (first && last)
        headers.append('Set-Cookie', referralCookie(url, { first, last }))
    }
  }
  // A disabled link, a missing code or an unavailable tracker never blocks sign-up.
  return redirect()
}
