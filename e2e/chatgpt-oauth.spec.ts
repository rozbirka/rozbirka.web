import { appOrigin, expect, test, upstreamOrigin } from './fixtures'

const requestId = 'r'.repeat(43)
const consent = '/connect/chatgpt?request=' + requestId
const callback = 'https://chatgpt.com/connector_platform_oauth_redirect'
const businesses = ['Київ', 'Львів'].map((name, index) => ({
  id: `e3922bb1-60fc-42b7-bcfe-ed42526d728${index}`,
  name,
  slug: `company-${index}`,
  isActive: true,
  plan: 'active',
  planTier: 'pro',
  city: name,
  logoUrl: null,
  createdAt: '2026-08-01T00:00:00Z',
  roleName: 'Власник',
}))

for (const approve of [true, false]) {
  test(`ChatGPT resumes consent after Rozbirka OTP login and sends ${approve ? 'read only access' : 'a refusal'}`, async ({
    page,
    request,
  }) => {
    const reset = await request.post(upstreamOrigin() + '/_test/reset', {
      data: {},
    })
    expect(reset.ok()).toBe(true)
    const redirectUri =
      callback +
      (approve ? '?code=test-code' : '?error=access_denied') +
      '&state=test-state'
    const decisions: { body: unknown; tenant: string | undefined }[] = []
    // Use the real local Worker session flow. Intercept Core and the redirect
    // destination in the browser so no credentials leave the test stack.
    await page.route('**/*', async (route) => {
      const req = route.request()
      const url = new URL(req.url())
      if (url.href === redirectUri) {
        expect(req.headers().authorization).toBeUndefined()
        expect(req.headers().referer).toBeUndefined()
        return route.fulfill({
          contentType: 'text/plain',
          body: 'Mock ChatGPT callback',
        })
      }
      const headers = {
        'Access-Control-Allow-Origin': appOrigin(),
        'Access-Control-Allow-Credentials': 'true',
      }
      if (url.pathname === '/auth/me') {
        return route.fulfill({
          headers,
          json: {
            data: {
              id: 'user-1',
              phone: '+380501112233',
              displayName: 'Олена Коваль',
              effectiveLanguage: 'uk',
            },
          },
        })
      }
      if (url.pathname === '/api/v1/tenants') {
        return route.fulfill({ headers, json: { data: businesses } })
      }
      if (url.pathname === '/api/v1/me/mcp/oauth/request') {
        expect(req.headers().authorization).toBe('Bearer access-1')
        expect(url.searchParams.get('request')).toBe(requestId)
        return route.fulfill({
          headers,
          json: {
            clientName: 'ChatGPT',
            scopes: ['mcp:read', 'mcp:write', 'offline_access'],
            expiresAt: new Date(Date.now() + 300_000).toISOString(),
          },
        })
      }
      if (url.pathname === '/api/v1/me/mcp/oauth/decision') {
        expect(req.method()).toBe('POST')
        expect(req.headers().authorization).toBe('Bearer access-1')
        decisions.push({
          body: req.postDataJSON(),
          tenant: req.headers()['x-tenant-id'],
        })
        return route.fulfill({ headers, json: { redirectUri } })
      }
      if (url.origin !== appOrigin()) return route.abort()
      return route.continue()
    })
    const navigation = await page.goto(consent)
    expect(navigation?.headers()['cache-control']).toContain('no-store')
    await expect(page).toHaveURL(appOrigin() + '/login')
    await page.getByLabel('Номер телефону').fill('501112233')
    await page.getByRole('button', { name: 'Отримати код' }).click()
    for (const [index, digit] of [...'123456'].entries()) {
      await page.getByLabel(`Цифра ${index + 1}`).fill(digit)
    }
    await page.getByRole('button', { name: 'Підтвердити' }).click()
    await expect(page).toHaveURL(appOrigin() + consent)
    await expect(
      page.getByRole('radio', { name: /Лише перегляд/ }),
    ).toBeChecked()
    const allow = page.getByRole('button', { name: 'Надати доступ' })
    await expect(allow).toBeDisabled()
    expect(decisions).toHaveLength(0)
    if (approve) {
      await page
        .getByRole('combobox')
        .selectOption({ label: 'Львів · company-1' })
      await allow.click()
    } else {
      await page.getByRole('button', { name: 'Відхилити' }).click()
    }
    await expect(page).toHaveURL(redirectUri)
    await expect(page.getByText('Mock ChatGPT callback')).toBeVisible()
    expect(decisions).toEqual([
      {
        body: { request: requestId, approve, allowWrites: false },
        tenant: approve ? businesses[1]?.id : undefined,
      },
    ])
  })
}
