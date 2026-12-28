import assert from 'node:assert/strict'
import { retryRouteCheck } from './check-production-routes.mjs'

const web = 'https://rozbirka.pro'
const metadata = web + '/.well-known/oauth-protected-resource/mcp'
await retryRouteCheck(async () => {
  const response = await fetch(web + '/mcp', {
    method: 'POST',
    redirect: 'error',
  })
  assert.equal(response.status, 401)
  assert.ok(
    response.headers
      .get('www-authenticate')
      ?.includes('resource_metadata="' + metadata + '"'),
  )
  assert.ok(response.headers.get('mcp-catalog-revision'))
  const discovery = await fetch(metadata, { redirect: 'error' })
  assert.equal(discovery.status, 200)
  const record = await discovery.json()
  assert.equal(record.resource, web + '/mcp')
  assert.deepEqual(record.authorization_servers, ['https://api.rozbirka.pro'])
})
