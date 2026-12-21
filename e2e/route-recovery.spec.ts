import { expect, test, type Page } from './fixtures'
import { serveStaleBundle } from './stale-assets'

async function staleDocument(
  page: Page,
  path: string,
  extension: string,
  times: number,
) {
  await page.route(
    path,
    async (route) => {
      const source = await (await route.fetch()).text()
      const body = source.replaceAll(
        new RegExp('/assets/index-[\\w-]+\\.' + extension, 'g'),
        '/assets/old.' + extension,
      )
      expect(body).not.toBe(source)
      await route.fulfill({ contentType: 'text/html', body })
    },
    { times },
  )
}

test.describe('asset recovery', () => {
  test('retries the login module on the same registration URL', async ({
    page,
  }) => {
    await serveStaleBundle(page, '/login', /(?<=\/)login-[\w-]+\.js/g, 1)
    const url = '/login?purpose=registration&plan=pro_monthly'
    await page.goto(url)
    await expect(
      page.getByRole('heading', { name: 'Створіть обліковий запис' }),
    ).toBeVisible()
    await expect(page).toHaveURL(url)
  })

  test('handles a stale route stylesheet before opening the cabinet', async ({
    page,
  }) => {
    await serveStaleBundle(
      page,
      '/app/demo/orders',
      /OrdersScreen-[\w-]+\.css/g,
      2,
    )
    await page.goto('/app/demo/orders')
    await expect(page.getByRole('alert')).toContainText(
      'Не вдалося відкрити сторінку',
    )
    await expect(page.locator('body')).not.toContainText('OrdersScreen-')
  })

  test('restores interactivity on a prerendered landing with an old entry', async ({
    page,
  }) => {
    await staleDocument(page, '/en', 'js', 1)
    await page.goto('/en')
    await expect(page.locator('#root')).toHaveAttribute(
      'data-app-hydrated',
      'true',
    )
    await expect(page).toHaveURL('/en')
  })

  for (const extension of ['js', 'css']) {
    test(
      'offers retry if the initial ' + extension + ' file is missing twice',
      async ({ page }) => {
        await staleDocument(page, '/login', extension, 2)
        await page.goto('/login')
        await page
          .getByRole('button', { name: 'Спробувати ще раз' })
          .click({ timeout: 5000 })
        await expect(
          page.getByRole('heading', { name: 'Вхід за номером телефону' }),
        ).toBeVisible()
      },
    )
  }

  test('does not reload or reveal details for module execution errors', async ({
    page,
  }) => {
    await page.route(
      '**/assets/privacy-*.js',
      (route) =>
        route.fulfill({
          contentType: 'text/javascript',
          body: 'throw new Error("internal module details")',
        }),
      { times: 1 },
    )
    await page.goto('/privacy')
    await expect(page.getByRole('alert')).toContainText(
      'Не вдалося відкрити сторінку',
    )
    await expect(page.locator('body')).not.toContainText(
      'internal module details',
    )
  })
})
