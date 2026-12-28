import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

it.each([
  ['production', 'https://rozbirka.pro', 'https://api.rozbirka.pro'],
  ['qa', 'https://qaapi.rozbirka.pro', 'https://qaapi.rozbirka.pro'],
  ['private', '', ''],
])('routes %s account, public and tenant requests', async (mode, api, auth) => {
  const settings = parseEnv(
    readFileSync(mode === 'qa' ? '.env.qa' : '.env.production', 'utf8'),
  )
  vi.stubEnv('VITE_API_URL', mode === 'private' ? '' : settings['VITE_API_URL'])
  vi.stubEnv('VITE_AUTH_URL', settings['VITE_AUTH_URL'])
  const { apiClient, identityClient, publicApiClient } =
    await import('./client')

  expect(apiClient.getUri({ url: '/tenants' })).toBe(api + '/api/v1/tenants')
  expect(publicApiClient.getUri({ url: '/billing/plans' })).toBe(
    api + '/api/v1/billing/plans',
  )
  for (const [url, origin] of [
    ['/api/v1/me/mcp/oauth/connections', api],
    ['/auth/me', auth],
  ] as const) {
    const response = await identityClient.get(url, {
      adapter: (config) =>
        Promise.resolve({
          config,
          data: {},
          headers: {},
          status: 200,
          statusText: 'OK',
        }),
    })
    expect(identityClient.getUri(response.config)).toBe(origin + url)
    expect(response.config.headers.has('X-Tenant-Id')).toBe(false)
  }
})
