import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

it.each([
  ['production', 'https://rozbirka.pro'],
  ['qa', 'https://qaapi.rozbirka.pro'],
  ['private', ''],
])('routes %s account, public and tenant requests', async (mode, api) => {
  const settings = parseEnv(
    readFileSync(mode === 'qa' ? '.env.qa' : '.env.production', 'utf8'),
  )
  vi.stubEnv('VITE_API_URL', mode === 'private' ? '' : settings['VITE_API_URL'])
  const { apiClient, identityClient, publicApiClient } =
    await import('./client')

  expect(apiClient.getUri({ url: '/tenants' })).toBe(api + '/api/v1/tenants')
  expect(publicApiClient.getUri({ url: '/billing/plans' })).toBe(
    api + '/api/v1/billing/plans',
  )
  for (const url of [
    '/api/v1/me/mcp/oauth/connections',
    '/auth/me',
    '/auth/me/name',
    '/auth/me/language',
  ]) {
    expect(identityClient.getUri({ url })).toBe(api + url)
  }
})
