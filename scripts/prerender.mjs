import { marketingTags } from './marketing-tags.mjs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { minifySync } from 'vite'
import {
  assertProductDocument,
  documentPathForRoute,
  injectProductDocument,
} from './prerender-helpers.mjs'

const indexPath = resolve('dist/index.html')
const serverEntry = resolve('dist-ssr/entry-server.js')
const {
  expectedH1ForRoute,
  prerenderManifest,
  renderRoute,
  serializeStructuredData,
  structuredDataForRoute,
} = await import(pathToFileURL(serverEntry).href)
const appShell = await readFile(indexPath, 'utf8')
const rootMarker = '<div id="root"></div>'
const stylesheetPattern =
  /<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">/

const productHeadMarkers = [
  /<title data-product-seo>[\s\S]*?<\/title>/,
  /<meta\s+data-product-seo\s+name="description"\s+content="[^"]*"\s*\/?>/,
  /<link\s+data-product-seo\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
  /<meta\s+data-product-seo\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
  /<meta\s+data-product-seo\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
  /<meta\s+data-product-seo\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
  /<meta\s+data-product-seo\s+property="og:image"\s+content="[^"]*"\s*\/?>/,
  /<meta\s+data-product-seo\s+name="twitter:card"\s+content="[^"]*"\s*\/?>/,
  /<meta\s+data-product-seo\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
  /<meta\s+data-product-seo\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
  /<meta\s+data-product-seo\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/,
  /<script\s+data-product-seo\s+data-product-json-ld\s+type="application\/ld\+json">[\s\S]*?<\/script>/,
]

if (!appShell.includes(rootMarker)) {
  throw new Error('Prerender marker was not found in dist/index.html')
}
for (const marker of productHeadMarkers) {
  if (!marker.test(appShell)) {
    throw new Error(`Product SEO marker was not found: ${marker}`)
  }
}

if (!stylesheetPattern.test(appShell)) {
  throw new Error('Production stylesheet was not found in dist/index.html')
}
// Render the prerendered page before starting hydration downloads.
const entryScript = appShell.match(
  /<script type="module"[^>]*>[\s\S]*?<\/script>/,
)?.[0]
const entryUrl = entryScript?.match(/src="([^"]+)"/)?.[1]
if (!entryScript || !entryUrl) {
  throw new Error('Production entry script was not found')
}
// Inline this loader so the initial bundle, its static imports and the
// stylesheet can fail before React or the router is available.
function loadEntry(url) {
  function unavailable() {
    // Share the single retry with RouteError, even across startup failures.
    if (navigator.onLine && !history.state?.assetReloaded) {
      try {
        history.replaceState({ ...history.state, assetReloaded: true }, '')
        location.reload()
        return
      } catch {
        // If the retry marker cannot be saved, only offer a manual reload.
      }
    }
    const root = document.getElementById('root')
    const locale = root.hasChildNodes()
      ? document.documentElement.lang
      : navigator.language
    const [title, retry] = locale.startsWith('uk')
      ? ['Не вдалося відкрити сторінку', 'Спробувати ще раз']
      : locale.startsWith('pl')
        ? ['Nie udało się otworzyć strony', 'Spróbuj ponownie']
        : ['Couldn’t open the page', 'Try again']
    const notice = document.createElement('div')
    notice.setAttribute('role', 'alert')
    notice.lang = locale
    notice.style.cssText =
      'padding:24px;text-align:center;background:#181818;color:white;font:16px system-ui'
    const button = document.createElement('button')
    button.style.cssText =
      'display:block;margin:12px auto 0;padding:12px;background:white;color:#181818;border-radius:8px;cursor:pointer'
    button.textContent = retry
    button.onclick = () => location.reload()
    notice.append(title, button)
    // Leave the prerendered landing content and its links available.
    document.body.prepend(notice)
  }

  // A failed stylesheet may still expose an empty CSSStyleSheet. The
  // parser-blocking script below runs after the same-origin CSS has settled.
  const styles = document.querySelector(
    'link[rel="stylesheet"][href^="/assets/"]',
  )
  if (!styles?.sheet?.cssRules.length) {
    unavailable()
    return
  }
  import(url).catch(unavailable)
}

// These classic scripts are added after Vite has minified the bundles.
function inlineScript(source) {
  const { code, errors } = minifySync('bootstrap.js', source, { module: false })
  if (errors.length) throw new Error(errors[0].message)
  return `<script>${code}</script>`
}

const load = `(${loadEntry.toString()})(${JSON.stringify(entryUrl)})`
const hydrationScript = inlineScript(`
const hydrate = () => ${load};
if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes.includes('paint')) {
  const observer = new PerformanceObserver((list) => {
    if (list.getEntries().some((entry) => entry.name === 'first-contentful-paint')) {
      observer.disconnect();
      hydrate();
    }
  });
  observer.observe({ type: 'paint', buffered: true });
} else {
  requestAnimationFrame(() => requestAnimationFrame(hydrate));
}
`)
// Google Tag Manager and Google Analytics, only on the prerendered landing
// pages: the app shell (login, account, cabinet) stays without them.
const googleTagManager = marketingTags()
const charsetMeta = '<meta charset="UTF-8" />'
if (!appShell.includes(charsetMeta)) {
  throw new Error('Charset meta was not found in dist/index.html')
}
const template = appShell
  .replace(charsetMeta, `${charsetMeta}\n${googleTagManager}`)
  .replace(entryScript, '')
  .replace(/<link rel="modulepreload"[^>]*>/g, '')
  .replace('</body>', `${hydrationScript}</body>`)

const application = appShell
  .replace(
    entryScript,
    `<link rel="modulepreload" crossorigin href="${entryUrl}">`,
  )
  .replace('</body>', `${inlineScript(load)}</body>`)
await writeFile(resolve('dist/app.html'), application)

const generatedDocuments = []
for (const seo of prerenderManifest) {
  const renderedBody = renderRoute(seo.path)
  if (!renderedBody) {
    throw new Error(`Missing React render for ${seo.path}`)
  }

  const html = injectProductDocument({
    template,
    renderedBody,
    seo,
    structuredDataJson: serializeStructuredData(
      structuredDataForRoute(seo.path),
    ),
  })
  assertProductDocument({
    html,
    seo,
    expectedH1: expectedH1ForRoute(seo.path),
  })

  const targetPath = resolve(documentPathForRoute(seo.path))
  await mkdir(dirname(targetPath), { recursive: true })
  await writeFile(targetPath, html)
  generatedDocuments.push({ seo, html })
}

function readMetadata(html) {
  return {
    title: html.match(/<title data-product-seo>([\s\S]*?)<\/title>/)?.[1],
    description: html.match(
      /<meta data-product-seo name="description" content="([^"]*)"\s*\/?>/,
    )?.[1],
    canonical: html.match(
      /<link data-product-seo rel="canonical" href="([^"]*)"\s*\/?>/,
    )?.[1],
  }
}

for (const field of ['title', 'description', 'canonical']) {
  const values = generatedDocuments.map(({ html }) => readMetadata(html)[field])
  if (new Set(values).size !== generatedDocuments.length) {
    throw new Error(`Product ${field} metadata must differ between routes`)
  }
}

// Each language version lists all of them (hreflang incl. x-default), so
// search engines tie /, /en and /pl together as one page in three languages.
const sitemapEntries = [
  ...prerenderManifest
    .filter((seo) => seo.includeInSitemap)
    .map((seo) => ({ loc: seo.canonical, alternates: seo.alternates })),
  { loc: 'https://rozbirka.pro/privacy', alternates: [] },
]
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${sitemapEntries
  .map(({ loc, alternates }) =>
    [
      `  <url>`,
      `    <loc>${loc}</loc>`,
      ...alternates.map(
        ({ hreflang, href }) =>
          `    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"/>`,
      ),
      `  </url>`,
    ].join('\n'),
  )
  .join('\n')}\n</urlset>\n`
await writeFile(resolve('dist/sitemap.xml'), sitemap)
