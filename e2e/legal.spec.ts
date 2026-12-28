import { expect, test } from './fixtures'

for (const path of ['/privacy', '/terms']) {
  test(`${path} serves content without scripts`, async ({ request }) => {
    const response = await request.get(path)
    expect(response.status()).toBe(200)
    const html = await response.text()
    expect(html).toMatch(/<main\b[^>]*>[\s\S]*ChatGPT[\s\S]*<\/main>/)
    expect(html).toContain(`rel="canonical" href="https://rozbirka.pro${path}"`)
    expect(html).not.toContain('googletagmanager.com')
  })

  test(`${path} hydrates with a remembered language`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (/hydration|did not match|#418/i.test(message.text()))
        errors.push(message.text())
    })
    await page.addInitScript(() =>
      localStorage.setItem('rozbirka.site-locale', 'en-GB'),
    )
    await page.goto(path)
    await expect(page.getByRole('main')).toHaveAttribute('lang', 'en-GB')
    await page.getByRole('button', { name: 'Polski' }).click()
    await expect(page.getByRole('main')).toHaveAttribute('lang', 'pl')
    await expect(page.locator('main')).toContainText('ChatGPT')
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
    expect(errors).toEqual([])
  })
}
