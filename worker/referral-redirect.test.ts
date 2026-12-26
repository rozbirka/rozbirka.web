// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { handleRequest } from './router'
import { createRegistrationSession } from './registration-session'

const origin = 'https://rozbirka.pro'
const first = '7f29b35b-cc1a-44dc-802e-a6c111111111'
const last = '62e13992-d04e-46ca-87a9-b9d111111111'
const env = {
  CORE_ORIGIN: 'https://api.example',
  AUTH_REGISTRATION_KEY: 'synthetic-test-value',
  ASSETS: { fetch: vi.fn() },
}
afterEach(() => vi.unstubAllGlobals())

it.each(['registration/verify'])(
  'tracks short links and credits a later %s sign-up',
  async (path) => {
    const upstream = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ data: { first, last: first } }))
      .mockResolvedValueOnce(Response.json({ data: { first, last } }))
      .mockResolvedValueOnce(
        Response.json({
          data: {
            accessToken: 'access',
            refreshToken: 'refresh',
            isNewUser: true,
            user: { id: 'user', phone: '+380501112233', displayName: '' },
          },
        }),
      )
    vi.stubGlobal('fetch', upstream)
    const visit = await handleRequest(
      new Request(origin + '/r/andriy?next=https://example.com'),
      env,
    )
    expect(visit.status).toBe(302)
    expect(visit.headers.get('location')).toBe('/login?purpose=registration')
    expect(visit.headers.get('cache-control')).toContain('no-store')
    const cookie = visit.headers.get('set-cookie')!
    expect(cookie).toContain(
      'Max-Age=2592000; HttpOnly; Secure; SameSite=Lax; Path=/',
    )
    expect(upstream.mock.calls[0][0]).toBe(
      env.CORE_ORIGIN + '/auth/referrals/visit',
    )
    expect(upstream.mock.calls[0][1]?.body).toBe(
      JSON.stringify({ code: 'andriy' }),
    )
    const repeat = await handleRequest(
      new Request(
        origin +
          '/login?purpose=registration&ref=' +
          last +
          '&plan=pro_monthly',
        { headers: { cookie: cookie.split(';')[0] } },
      ),
      env,
    )
    expect(repeat.headers.get('location')).toBe(
      '/login?purpose=registration&plan=pro_monthly',
    )
    expect(upstream.mock.calls[1][1]?.body).toBe(
      JSON.stringify({ code: last, firstVisitId: first }),
    )
    const session = await createRegistrationSession(
      new URL(origin),
      env.AUTH_REGISTRATION_KEY,
    )
    const response = await handleRequest(
      new Request(origin + '/session/' + path, {
        method: 'POST',
        headers: {
          origin,
          'content-type': 'application/json',
          cookie:
            repeat.headers.get('set-cookie')!.split(';')[0] +
            '; rozbirka_registration=' +
            session.token,
        },
        body: JSON.stringify({
          phone: '+380501112233',
          challengeId: 'test',
          code: '123456',
        }),
      }),
      env,
    )
    expect(JSON.parse(upstream.mock.calls[2][1]?.body as string)).toMatchObject(
      {
        referral: { first, last },
      },
    )
    expect(response.headers.get('set-cookie')).toContain(
      'rozbirka_referral=; Max-Age=0',
    )
  },
)
it('ignores previews and leaves registration available when links are disabled or tracking fails', async () => {
  const upstream = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockRejectedValueOnce(new Error('offline'))
  vi.stubGlobal('fetch', upstream)
  for (const init of [
    { method: 'HEAD' },
    { headers: { 'sec-purpose': 'prefetch' } },
    {},
    {},
  ]) {
    const response = await handleRequest(
      new Request(origin + '/r/test', init),
      env,
    )
    expect(response.headers.get('location')).toBe('/login?purpose=registration')
    expect(response.headers.has('set-cookie')).toBe(false)
  }
  expect(upstream).toHaveBeenCalledTimes(2)
})
