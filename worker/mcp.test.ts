// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { handleRequest } from './router'

const env = {
  CORE_ORIGIN: 'https://api.rozbirka.pro',
  MCP_ORIGIN: 'https://rozbirka.pro',
  ASSETS: {
    fetch: vi.fn(() => Promise.resolve(new Response(null, { status: 404 }))),
  },
}
const web = env.MCP_ORIGIN
const discovery = '/.well-known/oauth-protected-resource'
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

it('streams MCP and forwards only protocol and authentication headers', async () => {
  const output = new Response('data: response\n\n', {
    headers: {
      'Content-Type': 'text/event-stream',
      'Mcp-Session-Id': 'next',
      'Set-Cookie': 'ignore=1',
      'Cache-Control': 'public',
    },
  })
  const upstream = vi.fn((_url: URL, _init: RequestInit) =>
    Promise.resolve(output),
  )
  vi.stubGlobal('fetch', upstream)
  const request = new Request(web + '/mcp?unused=foo', {
    method: 'POST',
    body: '{}',
    headers: {
      Authorization: 'Bearer fixture',
      Cookie: 'ignore=1',
      'X-Forwarded-Host': 'other.test',
      Origin: web,
      'Content-Type': 'application/json',
      'Mcp-Protocol-Version': '2025-06-18',
      'Mcp-Session-Id': 'previous',
      'X-Tenant-Id': 'mismatch',
      Accept: 'application/json, text/event-stream',
    },
  })
  const result = await handleRequest(request, env)
  const [url, init] = upstream.mock.calls[0]
  expect(url.href).toBe(env.CORE_ORIGIN + '/api/v1/mcp/transport')
  expect(init).toMatchObject({
    method: 'POST',
    cache: 'no-store',
    redirect: 'manual',
  })
  expect(init.body).toBe(request.body)
  const headers = new Headers(init.headers)
  for (const name of [
    'Origin',
    'Authorization',
    'Mcp-Protocol-Version',
    'Mcp-Session-Id',
    'X-Tenant-Id',
    'Accept',
    'Content-Type',
  ]) {
    expect(headers.get(name)).toBe(request.headers.get(name))
  }
  expect(headers.has('cookie')).toBe(false)
  expect(headers.has('x-forwarded-host')).toBe(false)
  expect(result.body).toBe(output.body)
  expect(result.headers.get('mcp-session-id')).toBe('next')
  expect(result.headers.has('set-cookie')).toBe(false)
  expect(result.headers.get('cache-control')).toBe('no-store')
  expect(env.ASSETS.fetch).not.toHaveBeenCalled()
})

it('keeps the resource challenge and catalog revision on 401', async () => {
  const challenge = 'Bearer resource_metadata="' + web + discovery + '/mcp"'
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(null, {
        status: 401,
        headers: {
          'WWW-Authenticate': challenge,
          'Mcp-Catalog-Revision': 'fixture',
        },
      }),
    ),
  )
  const result = await handleRequest(
    new Request(web + '/mcp', { method: 'POST' }),
    env,
  )
  expect(result.status).toBe(401)
  expect(result.headers.get('www-authenticate')).toBe(challenge)
  expect(result.headers.get('mcp-catalog-revision')).toBe('fixture')
})

it.each([discovery, discovery + '/mcp'])(
  'serves %s from the web resource without an access token',
  async (path) => {
    const upstream = vi.fn((_url: URL, _init: RequestInit) =>
      Promise.resolve(Response.json({ resource: web + '/mcp' })),
    )
    vi.stubGlobal('fetch', upstream)
    const result = await handleRequest(
      new Request(web + path, { headers: { Authorization: 'Bearer fixture' } }),
      env,
    )
    expect(await result.json()).toEqual({ resource: web + '/mcp' })
    const [url, init] = upstream.mock.calls[0]
    expect(url.href).toBe(env.CORE_ORIGIN + discovery + '/web/mcp')
    expect(new Headers(init.headers).has('authorization')).toBe(false)
  },
)

it('does not proxy arbitrary paths, domains, metadata writes or redirects', async () => {
  const upstream = vi
    .fn()
    .mockResolvedValue(Response.redirect('https://other.test', 307))
  vi.stubGlobal('fetch', upstream)
  for (const path of [
    '/mcp/',
    '/mcp/other',
    '/mcp-extra',
    discovery + '/elsewhere',
  ]) {
    expect((await handleRequest(new Request(web + path), env)).status).toBe(404)
  }
  expect(
    (await handleRequest(new Request('https://other.test/mcp'), env)).status,
  ).toBe(404)
  expect(
    (await handleRequest(new Request(web + discovery, { method: 'POST' }), env))
      .status,
  ).toBe(405)
  expect(upstream).not.toHaveBeenCalled()
  const result = await handleRequest(
    new Request(web + '/mcp', { method: 'POST' }),
    env,
  )
  expect(result.status).toBe(502)
  expect(result.headers.has('location')).toBe(false)
})
