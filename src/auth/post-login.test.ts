import { describe, expect, it } from 'vitest'
import { isSafeCabinetPath, resolvePostLoginDestination } from './post-login'

describe('safe post-login destinations', () => {
  it.each([
    'https://evil.example/x',
    '//evil.example/x',
    '/\\evil',
    '/%0aevil',
    '/account?next=%7F',
    '/connect/chatgpt?request=invalid',
    '/connect/chatgpt?request=' + 'a'.repeat(43) + '&next=https://bad.example',
    '/connect/chatgpt/access/other',
    '/connect/chatgpt/approval?tenant=abc&id=wrong',
    '/privacy',
    '/unknown',
  ])('rejects %s', (value) => expect(isSafeCabinetPath(value)).toBe(false))

  it.each([
    '/account',
    '/account?section=plans&plan=pro_monthly',
    '/invite/ABCD1234',
    '/scan/QR-123',
  ])('accepts %s', (value) => expect(isSafeCabinetPath(value)).toBe(true))

  it.each([
    '/connect/chatgpt?request=' + '_x-'.repeat(14) + '1',
    '/connect/chatgpt/access',
    '/connect/chatgpt/approval?tenant=55554444-3333-2222-1111-eeeeeeeeeeee&id=' +
      'b'.repeat(64) +
      '.' +
      'f'.repeat(32),
  ])('resumes %s after login without changing to the dashboard', (path) => {
    expect(resolvePostLoginDestination('', path, { slug: 'yard' })).toBe(path)
  })

  it('prefers invite, then scan, then plan, then fallback', () => {
    expect(
      resolvePostLoginDestination(
        '?plan=pro_monthly&scan=QR-1&invite=ABCD1234',
        '/account',
      ),
    ).toBe('/invite/ABCD1234')
    expect(
      resolvePostLoginDestination('?plan=pro_monthly&scan=QR-1', '/account'),
    ).toBe('/scan/QR-1')
    expect(resolvePostLoginDestination('?plan=pro_monthly', '/account')).toBe(
      '/account?section=plans&plan=pro_monthly',
    )
  })

  it('replaces an unsafe fallback with the account destination', () => {
    expect(resolvePostLoginDestination('', 'https://evil.example/x')).toBe(
      '/account',
    )
  })

  it('maps authenticated account and plan destinations into the selected cabinet', () => {
    expect(resolvePostLoginDestination('', '/account', { slug: 'koval' })).toBe(
      '/app/koval/dashboard',
    )
    expect(
      resolvePostLoginDestination('?plan=pro_monthly', '/account', {
        slug: 'koval',
      }),
    ).toBe('/app/koval/settings/billing/plans?plan=pro_monthly')
  })

  it('keeps a safe scan resume ahead of cabinet fallback routing', () => {
    expect(
      resolvePostLoginDestination('?scan=QR-123~part', '/account', {
        slug: 'koval',
      }),
    ).toBe('/scan/QR-123~part')
  })
})
