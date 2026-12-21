import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import { chatGptConsent } from '@/api/chatgpt-consent'
import type { Tenant } from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { RequireAuth, RedirectIfAuth } from '@/auth/guards'
import ChatGptConsent from './ChatGptConsent'

vi.mock('@/auth/AuthContext', () => ({ useAuth: vi.fn() }))
vi.mock('@/api/chatgpt-consent', () => ({
  chatGptConsent: { load: vi.fn(), decide: vi.fn() },
}))

const request = 'b'.repeat(43)
const url = '/connect/chatgpt?request=' + request
const details = {
  clientName: 'ChatGPT',
  scopes: ['mcp:read', 'mcp:write', 'offline_access'],
  expiresAt: new Date(Date.now() + 300000).toISOString(),
}
const active: Tenant = {
  id: 'one',
  name: 'Розбірка',
  slug: 'first',
  plan: 'active',
  planTier: 'pro',
  city: null,
  logoUrl: null,
  isActive: true,
  createdAt: '2026-06-01T00:00:00Z',
  roleName: 'Owner',
  requireDeliveryDeposit: true,
}
const signedIn = {
  status: 'authenticated' as const,
  user: {
    id: 'user',
    displayName: 'Олена',
    phone: '+380501234567',
    effectiveLanguage: 'uk',
  },
  tenant: active,
  tenants: [active],
  hydrate: vi.fn(),
  commitTenant: vi.fn(),
  updateName: vi.fn(),
  signOut: vi.fn(),
}

function view(initial = url) {
  return (
    <MemoryRouter initialEntries={[initial]}>
      <Routes>
        <Route
          path="/connect/chatgpt"
          element={
            <RequireAuth>
              <ChatGptConsent />
            </RequireAuth>
          }
        />
        <Route
          path="/login"
          element={
            <RedirectIfAuth>
              <div>Увійти</div>
            </RedirectIfAuth>
          }
        />
      </Routes>
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(useAuth).mockReturnValue(signedIn)
  vi.mocked(chatGptConsent.load).mockResolvedValue(details)
  vi.mocked(chatGptConsent.decide).mockImplementation(
    () => new Promise(() => undefined),
  )
})

it('returns a guest to the same authorization request after normal login without approving', async () => {
  vi.mocked(useAuth).mockReturnValue({
    ...signedIn,
    status: 'guest',
    user: null,
  })
  const { rerender } = render(view())
  expect(await screen.findByText('Увійти')).toBeVisible()
  expect(chatGptConsent.load).not.toHaveBeenCalled()
  vi.mocked(useAuth).mockReturnValue(signedIn)
  rerender(view())
  expect(await screen.findByText('Надати доступ')).toBeEnabled()
  expect(chatGptConsent.load).toHaveBeenCalledWith(
    request,
    expect.any(AbortSignal),
  )
  expect(chatGptConsent.decide).not.toHaveBeenCalled()
  expect(screen.getByText(/Олена/)).toBeVisible()
  expect(screen.getByRole('radio', { name: /Лише перегляд/ })).toBeChecked()
  expect(screen.getByRole('link')).toHaveAttribute(
    'href',
    '/connect/chatgpt/access',
  )
})

it('requires a deliberate business selection and makes changes opt-in', async () => {
  const user = userEvent.setup()
  vi.mocked(useAuth).mockReturnValue({
    ...signedIn,
    tenants: [
      active,
      { ...active, id: 'two', slug: 'second' },
      { ...active, id: 'three', isActive: false },
    ],
  })
  render(view())
  const allow = await screen.findByRole('button', { name: 'Надати доступ' })
  expect(allow).toBeDisabled()
  const select = screen.getByRole('combobox')
  expect(screen.getAllByRole('option')).toHaveLength(3)
  await user.selectOptions(select, 'one')
  const write = screen.getByRole('radio', { name: /Перегляд і зміни/ })
  await user.click(write)
  await user.selectOptions(select, 'two')
  expect(write).not.toBeChecked()
  await user.click(write)
  await user.dblClick(allow)
  expect(chatGptConsent.decide).toHaveBeenCalledOnce()
  expect(chatGptConsent.decide).toHaveBeenCalledWith(
    request,
    { approve: true, tenantId: 'two', allowWrites: true },
    expect.any(AbortSignal),
  )
  expect(signedIn.commitTenant).not.toHaveBeenCalled()
})

it('offers immediate writes only on explicit selection and resets them when switching businesses', async () => {
  const user = userEvent.setup()
  vi.mocked(useAuth).mockReturnValue({
    ...signedIn,
    tenants: [active, { ...active, id: 'two', slug: 'second' }],
  })
  vi.mocked(chatGptConsent.load).mockResolvedValue({
    ...details,
    supportsDirectWrites: true,
  })
  render(view())
  const direct = await screen.findByRole('radio', {
    name: /Зміни без підтверджень/,
  })
  const select = screen.getByRole('combobox')
  expect(direct).not.toBeChecked()
  await user.selectOptions(select, 'one')
  await user.click(direct)
  await user.selectOptions(select, 'two')
  expect(screen.getByRole('radio', { name: /Лише перегляд/ })).toBeChecked()
  await user.click(direct)
  await user.click(screen.getByRole('button', { name: 'Надати доступ' }))
  expect(chatGptConsent.decide).toHaveBeenCalledWith(
    request,
    { approve: true, tenantId: 'two', allowWrites: true, directWrites: true },
    expect.any(AbortSignal),
  )
})

it('cannot request more access than the server offered', async () => {
  vi.mocked(chatGptConsent.load).mockResolvedValue({
    ...details,
    scopes: ['mcp:read'],
    supportsDirectWrites: true,
  })
  render(view())
  const allow = await screen.findByRole('button', { name: 'Надати доступ' })
  expect(screen.queryByText('Перегляд і зміни')).not.toBeInTheDocument()
  expect(screen.queryByText('Зміни без підтверджень')).not.toBeInTheDocument()
  expect(screen.queryByText(/коли Rozbirka закрита/)).not.toBeInTheDocument()
  await userEvent.click(allow)
  expect(chatGptConsent.decide).toHaveBeenCalledWith(
    request,
    { approve: true, tenantId: 'one', allowWrites: false },
    expect.any(AbortSignal),
  )
})

it('can deny when the account has no businesses', async () => {
  vi.mocked(useAuth).mockReturnValue({ ...signedIn, tenant: null, tenants: [] })
  render(view())
  const decline = await screen.findByRole('button', { name: 'Відхилити' })
  expect(screen.queryByText('Надати доступ')).not.toBeInTheDocument()
  await userEvent.click(decline)
  expect(chatGptConsent.decide).toHaveBeenCalledWith(
    request,
    { approve: false },
    expect.any(AbortSignal),
  )
})

it('keeps untrusted errors out of the consent page', async () => {
  vi.mocked(chatGptConsent.decide).mockRejectedValue(
    new Error('private-test-value'),
  )
  render(view())
  await userEvent.click(
    await screen.findByRole('button', { name: 'Надати доступ' }),
  )
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Не вдалося завершити підключення',
  )
  expect(document.body).not.toHaveTextContent('private-test-value')
  await waitFor(() =>
    expect(screen.queryByRole('button')).not.toBeInTheDocument(),
  )
})

it.each([
  '/connect/chatgpt',
  '/connect/chatgpt?request=x',
  url + '&request=' + request,
  url + '&redirect=https://bad.invalid',
])('rejects malformed requests before loading %s', async (path) => {
  render(view(path))
  expect(await screen.findByRole('alert')).toHaveTextContent('Запит недійсний')
  expect(chatGptConsent.load).not.toHaveBeenCalled()
})
