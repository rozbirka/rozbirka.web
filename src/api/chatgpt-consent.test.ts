import { afterEach, beforeEach, expect, it } from 'vitest'
import type { InternalAxiosRequestConfig } from 'axios'
import { credentials } from './credentials'
import { identityClient } from './client'
import { tenantPreference } from './tenant-preference'
import { chatGptConsent } from './chatgpt-consent'

const adapter = identityClient.defaults.adapter!
const request = 'a'.repeat(43)
const signal = new AbortController().signal
const callback = 'https://chatgpt.com/connector_platform_oauth_redirect'
const details = {
  clientName: 'ChatGPT',
  scopes: ['mcp:read', 'mcp:write', 'offline_access'],
  expiresAt: new Date(Date.now() + 300000).toISOString(),
}
const choice = { approve: true, tenantId: 'second', allowWrites: true } as const

function respond(data: unknown) {
  const calls: InternalAxiosRequestConfig[] = []
  identityClient.defaults.adapter = (config) => {
    calls.push(config)
    return Promise.resolve({
      config,
      data,
      status: 200,
      statusText: 'OK',
      headers: {},
    })
  }
  return calls
}

beforeEach(() => {
  credentials.setAccess('account-token')
  tenantPreference.set('current')
})

afterEach(() => {
  credentials.clear()
  tenantPreference.clear()
  identityClient.defaults.adapter = adapter
})

it('uses the account session and authorization cookie without inheriting the cabinet business', async () => {
  const calls = respond(details)
  await expect(chatGptConsent.load(request, signal)).resolves.toEqual(details)
  expect(calls[0]).toMatchObject({
    method: 'get',
    url: '/api/v1/me/mcp/oauth/request',
    params: { request },
    withCredentials: true,
  })
  expect(calls[0]!.headers.get('Authorization')).toBe('Bearer account-token')
  expect(calls[0]!.headers.has('X-Tenant-Id')).toBe(false)
})

it('sends only the chosen business on approval and preserves the cabinet preference', async () => {
  const redirectUri =
    callback + '?code=example&state=opaque&iss=https%3A%2F%2Fapi.example'
  const calls = respond({ redirectUri })
  await expect(chatGptConsent.decide(request, choice, signal)).resolves.toBe(
    redirectUri,
  )
  expect(calls[0]).toMatchObject({
    method: 'post',
    url: '/api/v1/me/mcp/oauth/decision',
    withCredentials: true,
  })
  expect(calls[0]!.headers.get('Authorization')).toBe('Bearer account-token')
  expect(calls[0]!.headers.get('X-Tenant-Id')).toBe('second')
  expect(JSON.parse(calls[0]!.data as string)).toEqual({
    request,
    approve: true,
    allowWrites: true,
  })
  expect(tenantPreference.get()).toBe('current')
})

it('submits direct writes only for a write-enabled decision', async () => {
  const calls = respond({ redirectUri: callback + '?code=example' })
  const direct = { ...choice, directWrites: true }
  await chatGptConsent.decide(request, direct, signal)
  await chatGptConsent.decide(
    request,
    { ...direct, allowWrites: false },
    signal,
  )
  expect(JSON.parse(calls[0]!.data as string)).toEqual({
    request,
    approve: true,
    allowWrites: true,
    directWrites: true,
  })
  expect(JSON.parse(calls[1]!.data as string)).not.toHaveProperty(
    'directWrites',
  )
})

it('can refuse without any business and supports the ChatGPT callback-ID redirect', async () => {
  const redirectUri =
    'https://chatgpt.com/connector/oauth/abc-xyz_01?error=access_denied&state=opaque'
  const calls = respond({ redirectUri })
  await expect(
    chatGptConsent.decide(request, { approve: false }, signal),
  ).resolves.toBe(redirectUri)
  expect(calls[0]!.headers.has('X-Tenant-Id')).toBe(false)
  expect(JSON.parse(calls[0]!.data as string)).toEqual({
    request,
    approve: false,
    allowWrites: false,
  })
})

it.each([
  'https://chatgpt.com.invalid/connector_platform_oauth_redirect?code=example',
  'https://bad@chatgpt.com/connector_platform_oauth_redirect?code=example',
  'https://chatgpt.com/connector/oauth/any/path?code=example',
  'https://chatgpt.com/other?code=example',
  'http://chatgpt.com/connector_platform_oauth_redirect?code=example',
  callback + '?code=example#fragment',
  callback + '?error=unrecognised',
  callback + '?error=access_denied&code=example',
  callback + '?code=example&code=another',
  callback + '?state=opaque',
  'javascript:alert(1)',
])('rejects an invalid callback %s', async (redirectUri) => {
  respond({ redirectUri })
  await expect(chatGptConsent.decide(request, choice, signal)).rejects.toThrow()
})

it.each([
  { clientName: 'Other client' },
  { scopes: ['mcp:read', 'unexpected'] },
  { expiresAt: new Date(0).toISOString() },
])(
  'rejects an expired or unrecognised authorization request',
  async (overrides) => {
    respond({ ...details, ...overrides })
    await expect(chatGptConsent.load(request, signal)).rejects.toThrow()
  },
)

it('returns Core denials even when the user attempted to approve', async () => {
  const redirectUri = callback + '?error=access_denied'
  respond({ redirectUri })
  await expect(chatGptConsent.decide(request, choice, signal)).resolves.toBe(
    redirectUri,
  )
})

it('never passes a code to ChatGPT after declining', async () => {
  respond({ redirectUri: callback + '?code=unexpected' })
  await expect(
    chatGptConsent.decide(request, { approve: false }, signal),
  ).rejects.toThrow()
})
