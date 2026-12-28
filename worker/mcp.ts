// The OAuth issuer and browser consent cookies stay on the API origin.
const metadata = '/.well-known/oauth-protected-resource'
const transportHeaders = [
  'Accept',
  'Authorization',
  'Content-Type',
  'Origin',
  'Last-Event-ID',
  'Mcp-Protocol-Version',
  'Mcp-Session-Id',
  'X-Tenant-Id',
]
const responseHeaders = [
  'Content-Type',
  'WWW-Authenticate',
  'Mcp-Session-Id',
  'Mcp-Protocol-Version',
  'Mcp-Catalog-Version',
  'Mcp-Catalog-Revision',
  'Allow',
  'Retry-After',
]

function selectHeaders(source: Headers, names: string[]) {
  const headers = new Headers()
  for (const name of names) {
    const value = source.get(name)
    if (value !== null) headers.set(name, value)
  }
  return headers
}

export async function handleMcp(
  request: Request,
  url: URL,
  env: { CORE_ORIGIN: string; MCP_ORIGIN?: string },
): Promise<Response | null> {
  const transport = url.pathname === '/mcp'
  if (
    !transport &&
    url.pathname !== metadata &&
    url.pathname !== metadata + '/mcp'
  )
    return null
  if (url.origin !== env.MCP_ORIGIN) return new Response(null, { status: 404 })
  const methods = transport ? ['GET', 'POST', 'DELETE'] : ['GET', 'HEAD']
  if (!methods.includes(request.method)) {
    return new Response(null, {
      status: 405,
      headers: { Allow: methods.join(', '), 'Cache-Control': 'no-store' },
    })
  }
  const path = transport ? '/api/v1/mcp/transport' : metadata + '/web/mcp'
  // Never forward web session cookies, proxy identity headers or URL parameters.
  const upstream = await fetch(new URL(path, env.CORE_ORIGIN), {
    method: request.method,
    headers: selectHeaders(
      request.headers,
      transport ? transportHeaders : ['Accept'],
    ),
    body: request.body,
    redirect: 'manual',
    cache: 'no-store',
    signal: request.signal,
  })
  if (upstream.status >= 300 && upstream.status < 400) {
    await upstream.body?.cancel()
    return new Response(null, {
      status: 502,
      headers: { 'Cache-Control': 'no-store' },
    })
  }
  const headers = selectHeaders(upstream.headers, responseHeaders)
  headers.set('Cache-Control', 'no-store')
  headers.set('X-Content-Type-Options', 'nosniff')
  headers.set('X-Robots-Tag', 'noindex')
  return new Response(upstream.body, { status: upstream.status, headers })
}
