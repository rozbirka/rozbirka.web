import { expect, type Page } from './fixtures'

// A deploy changes the URL of both the entry and its lazy dependencies.
// Never serve two different bundles at one immutable URL.
export async function serveStaleBundle(
  page: Page,
  pathname: string,
  asset: RegExp,
  times: number,
) {
  await page.route(
    (url) => url.pathname === pathname,
    async (route) => {
      const source = await (await route.fetch()).text()
      const body = source.replaceAll(
        /\/assets\/index-([\w-]+\.js)/g,
        '/assets/previous-index-$1',
      )
      expect(body).not.toBe(source)
      await route.fulfill({ contentType: 'text/html', body })
    },
    { times },
  )
  await page.route('**/assets/previous-index-*.js', async (route) => {
    const url = route.request().url().replace('/previous-index-', '/index-')
    const source = await (await route.fetch({ url })).text()
    const body = source.replaceAll(asset, (name) => 'stale-' + name)
    expect(body).not.toBe(source)
    await route.fulfill({ contentType: 'text/javascript', body })
  })
}
