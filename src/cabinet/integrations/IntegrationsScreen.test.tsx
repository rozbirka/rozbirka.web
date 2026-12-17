/* eslint-disable @typescript-eslint/unbound-method -- Vitest mock methods are asserted directly. */
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import { integrationsApi, type Integration } from '@/api/integrations'
import { olxApi } from '@/api/olx'
import type { Tenant } from '@/api/types'
import { tenantSettings } from '@/api/tenant-settings'
import novaPoshtaLogo from '@/assets/integrations/nova-poshta.png'
import olxLogo from '@/assets/integrations/olx.svg?no-inline'
import { useTenantSettings } from '@/auth/useTenantSettings'
import { LocaleProvider } from '@/i18n'
import { useCabinet, type CabinetContextValue } from '../CabinetContext'
import { IntegrationsScreen } from './IntegrationsScreen'

vi.mock('@/api/integrations', () => ({
  integrationsApi: {
    list: vi.fn(),
    definitions: vi.fn(),
    create: vi.fn(),
  },
}))
vi.mock('@/api/olx', () => ({ olxApi: { connection: vi.fn() } }))
vi.mock('../CabinetContext', () => ({ useCabinet: vi.fn() }))
vi.mock('@/auth/useTenantSettings', () => ({ useTenantSettings: vi.fn() }))

const tenant: Tenant = {
  id: 'tenant-1',
  name: 'Koval Auto',
  slug: 'koval',
  plan: 'active',
  planTier: 'pro',
  city: 'Львів',
  logoUrl: null,
  isActive: true,
  createdAt: '2026-08-01T10:00:00Z',
  roleName: 'owner',
  requireDeliveryDeposit: true,
}

const cabinet = () =>
  ({
    status: 'ready',
    targetTenant: tenant,
    snapshot: {
      userId: 'user-1',
      tenantId: tenant.id,
      generation: 4,
      role: 'owner',
      permissions: new Set(['team.manage']),
      features: new Set(),
      entitlement: {
        state: 'active',
        usage: {
          cars: { used: 1, max: 10 },
          intakes: { used: 1, max: 10 },
          parts: { used: 1, max: 10 },
          users: { used: 1, max: 10 },
          cashRegisters: { used: 1, max: 10 },
        },
      },
      subscription: null,
    },
    error: null,
    retry: vi.fn(),
    switchTenant: vi.fn(),
  }) as unknown as CabinetContextValue

const novaPoshta: Integration = {
  id: 'integration-1',
  definitionId: 'definition-np',
  code: 'nova_poshta',
  displayName: 'Нова пошта',
  status: 'active',
  configured: true,
  verifiedAt: '2026-09-21T09:31:00Z',
  lastErrorCode: null,
  settings: { configured: true, activeDispatchPoints: 3 },
  deactivatedAt: null,
  deactivatedBy: null,
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useCabinet).mockReturnValue(cabinet())
  vi.mocked(useTenantSettings).mockReturnValue(tenantSettings(null))
  vi.mocked(integrationsApi.list).mockResolvedValue([novaPoshta])
  vi.mocked(integrationsApi.definitions).mockResolvedValue([
    { id: 'definition-np', code: 'nova_poshta', displayName: 'Нова пошта' },
  ])
  vi.mocked(olxApi.connection).mockResolvedValue({
    available: true,
    connected: true,
    accountId: 'synthetic-seller',
    mode: 'oauth',
    verifiedAt: '2026-11-18T09:12:00Z',
    scope: 'v2 read',
    reconnectRequired: false,
    writesAvailable: false,
  })
})

const renderScreen = () =>
  render(
    <MemoryRouter initialEntries={['/app/koval/settings/integrations']}>
      <IntegrationsScreen />
    </MemoryRouter>,
  )

function allowOlx() {
  const context = cabinet()
  vi.mocked(useCabinet).mockReturnValue({
    ...context,
    snapshot: {
      ...context.snapshot!,
      permissions: new Set(['team.manage', 'olx.integration.manage']),
    },
  })
}

it('shows the saved OLX connection alongside Nova Poshta with its settings link', async () => {
  allowOlx()
  renderScreen()
  const link = await screen.findByRole('link', { name: /OLX/ })
  expect(link).toHaveAttribute('href', '/app/koval/settings/integrations/olx')
  expect(within(link).getByText('Підключено')).toBeVisible()
  const delivery = screen.getByRole('link', { name: /Нова пошта/ })
  expect(delivery).toBeVisible()
  expect(within(link).getByAltText('')).toHaveAttribute('src', olxLogo)
  expect(within(delivery).getByAltText('')).toHaveAttribute(
    'src',
    novaPoshtaLogo,
  )
  expect(within(link).getAllByText('OLX')).toHaveLength(1)
  expect(within(delivery).queryByText('НП')).toBeNull()
  expect(screen.getByText(/Підключено 2 із 2/)).toBeVisible()
  expect(screen.queryByText('synthetic-seller')).toBeNull()
})

it('shows the same connect action for available OLX and Nova Poshta', async () => {
  allowOlx()
  vi.mocked(integrationsApi.list).mockResolvedValue([])
  vi.mocked(olxApi.connection).mockResolvedValue({
    available: true,
    connected: false,
    mode: 'oauth',
    reconnectRequired: false,
    writesAvailable: false,
  })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/koval/settings/integrations']}>
      <Routes>
        <Route
          element={<IntegrationsScreen />}
          path="/app/:slug/settings/integrations"
        />
        <Route
          element={<h1>Налаштування OLX</h1>}
          path="/app/:slug/settings/integrations/olx"
        />
      </Routes>
    </MemoryRouter>,
  )
  const available = await screen.findByRole('region', {
    name: 'Доступні до підключення',
  })
  const olx = within(available).getByRole('link', { name: 'Підключити OLX' })
  const novaPoshta = within(available).getByRole('button', {
    name: 'Підключити',
  })
  expect(
    within(available)
      .getAllByAltText('')
      .map((img) => img.getAttribute('src')),
  ).toEqual([olxLogo, novaPoshtaLogo])
  expect(olx).toHaveTextContent(/^Підключити$/)
  expect(novaPoshta).toBeVisible()
  expect(within(available).queryByText('Ще не перевірено')).toBeNull()
  expect(screen.getByText(/Підключено 0 із 2/)).toBeVisible()

  await user.click(olx)
  expect(
    screen.getByRole('heading', { name: 'Налаштування OLX' }),
  ).toBeVisible()
  expect(integrationsApi.create).not.toHaveBeenCalled()
})

it('shows OLX only when Core enables it in a production build', async () => {
  vi.stubEnv('DEV', false)
  try {
    allowOlx()
    const candidate = {
      connected: false,
      mode: 'oauth',
      reconnectRequired: false,
      writesAvailable: false,
    } as const
    vi.mocked(olxApi.connection)
      .mockResolvedValueOnce({ ...candidate, available: false })
      .mockResolvedValueOnce({ ...candidate, available: true })
    const off = renderScreen()
    await screen.findByRole('link', { name: /Нова пошта/ })
    expect(olxApi.connection).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('link', { name: /OLX/ })).toBeNull()
    off.unmount()
    renderScreen()
    expect(await screen.findByRole('link', { name: /OLX/ })).toBeVisible()
  } finally {
    vi.unstubAllEnvs()
  }
})

it('keeps Nova Poshta visible when saved OLX status cannot be loaded', async () => {
  allowOlx()
  vi.mocked(olxApi.connection).mockRejectedValue(new Error('offline'))
  renderScreen()
  expect(await screen.findByRole('link', { name: /Нова пошта/ })).toBeVisible()
  expect(
    await screen.findByText(/Не вдалося завантажити стан OLX/),
  ).toBeVisible()
})

it('does not request OLX data without an OLX permission', async () => {
  renderScreen()
  await screen.findByRole('link', { name: /Нова пошта/ })
  expect(olxApi.connection).not.toHaveBeenCalled()
})

it('opens a connected service by its own link', async () => {
  renderScreen()

  const connected = await screen.findByRole('region', {
    name: 'Підключені сервіси',
  })
  expect(
    within(connected).getByRole('link', { name: /Нова пошта/ }),
  ).toHaveAttribute('href', '/app/koval/settings/integrations/integration-1')
  expect(within(connected).getByText('Підключена')).toBeVisible()
  expect(
    screen.queryByRole('region', { name: 'Доступні до підключення' }),
  ).not.toBeInTheDocument()
})

it('explains a failing connection instead of showing its code', async () => {
  vi.mocked(integrationsApi.list).mockResolvedValue([
    {
      ...novaPoshta,
      status: 'error',
      lastErrorCode: 'integration_account_unverified',
    },
  ])

  renderScreen()

  expect(await screen.findByText('Помилка')).toBeVisible()
  expect(screen.getByText(/Сервіс відхилив ключ: він недійсний/)).toBeVisible()
  expect(screen.queryByText('integration_account_unverified')).toBeNull()
})

it('connects a catalog service that is not in use yet', async () => {
  vi.mocked(integrationsApi.list).mockResolvedValue([])
  vi.mocked(integrationsApi.create).mockResolvedValue(novaPoshta)
  const user = userEvent.setup()

  render(
    <MemoryRouter initialEntries={['/app/koval/settings/integrations']}>
      <Routes>
        <Route
          element={<IntegrationsScreen />}
          path="/app/:slug/settings/integrations"
        />
        <Route
          element={<p>wizard</p>}
          path="/app/:slug/settings/integrations/:integrationId/connect"
        />
      </Routes>
    </MemoryRouter>,
  )

  const available = await screen.findByRole('region', {
    name: 'Доступні до підключення',
  })
  await user.click(
    within(available).getByRole('button', { name: 'Підключити' }),
  )

  expect(integrationsApi.create).toHaveBeenCalledWith('definition-np')
  // Nova Poshta continues in its connection wizard.
  expect(await screen.findByText('wizard')).toBeVisible()
})

it('omits the unsupported exchange log action', async () => {
  renderScreen()

  await screen.findByRole('region', { name: 'Підключені сервіси' })
  expect(screen.queryByRole('button', { name: 'Журнал обміну' })).toBeNull()
})

const asCountry = (countryCode: 'UA' | 'GB' | 'PL') =>
  vi.mocked(useTenantSettings).mockReturnValue({
    ...tenantSettings(null),
    countryCode,
  })

it('speaks British English inside an en-GB locale', async () => {
  vi.mocked(integrationsApi.list).mockResolvedValue([
    { ...novaPoshta, status: 'error', lastErrorCode: 'nova_poshta_disabled' },
  ])
  vi.mocked(integrationsApi.definitions).mockResolvedValue([
    { id: 'definition-np', code: 'nova_poshta', displayName: 'Nova Poshta' },
    { id: 'definition-x', code: 'courier_x', displayName: 'Courier X' },
  ])
  asCountry('UA')

  render(
    <LocaleProvider locale="en-GB" syncDocumentLang={false}>
      <MemoryRouter initialEntries={['/app/koval/settings/integrations']}>
        <IntegrationsScreen />
      </MemoryRouter>
    </LocaleProvider>,
  )

  const connected = await screen.findByRole('region', {
    name: 'Connected services',
  })
  expect(within(connected).getByText('Error')).toBeVisible()
  expect(within(connected).getByText('Delivery')).toBeVisible()
  expect(
    within(connected).getByText(
      'The Nova Poshta integration is turned off or not set up.',
    ),
  ).toBeVisible()
  expect(screen.getByText(/1 of 2 available services connected/)).toBeVisible()
  const available = screen.getByRole('region', {
    name: 'Available to connect',
  })
  expect(
    within(available).getByRole('button', { name: 'Connect' }),
  ).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Exchange log' })).toBeNull()
  expect(screen.queryByText(/Нова пошта доступна лише/)).toBeNull()
})

it.each(['GB', 'PL'] as const)(
  'shows Nova Poshta as unavailable for a %s business, keeping its history readable',
  async (country) => {
    asCountry(country)

    render(
      <LocaleProvider locale="en-GB" syncDocumentLang={false}>
        <MemoryRouter initialEntries={['/app/koval/settings/integrations']}>
          <IntegrationsScreen />
        </MemoryRouter>
      </LocaleProvider>,
    )

    expect(
      await screen.findByText(
        'Nova Poshta is only available for businesses in Ukraine. Integrations for your country will come later.',
      ),
    ).toBeVisible()
    const connected = screen.getByRole('region', { name: 'Connected services' })
    // The old connection is still listed, but there is nothing to open.
    expect(within(connected).getByText('Нова пошта')).toBeVisible()
    expect(within(connected).queryByRole('link')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Connect' })).toBeNull()
  },
)

it('never offers to connect Nova Poshta outside Ukraine, whatever the language', async () => {
  vi.mocked(integrationsApi.list).mockResolvedValue([])
  asCountry('PL')

  render(
    <MemoryRouter initialEntries={['/app/koval/settings/integrations']}>
      <IntegrationsScreen />
    </MemoryRouter>,
  )

  expect(
    await screen.findByText(/Нова пошта доступна лише для бізнесів в Україні/),
  ).toBeVisible()
  expect(
    screen.queryByRole('region', { name: 'Доступні до підключення' }),
  ).toBeNull()
  expect(screen.queryByRole('button', { name: 'Підключити' })).toBeNull()
})

it('explains a country refusal from Core instead of its raw message', async () => {
  vi.mocked(integrationsApi.list).mockResolvedValue([])
  vi.mocked(integrationsApi.create).mockRejectedValue({
    kind: 'conflict',
    status: 409,
    code: 'integration_country_unavailable',
    message: 'Integration is not available for tenant country.',
  })
  const user = userEvent.setup()

  render(
    <LocaleProvider locale="pl" syncDocumentLang={false}>
      <MemoryRouter initialEntries={['/app/koval/settings/integrations']}>
        <IntegrationsScreen />
      </MemoryRouter>
    </LocaleProvider>,
  )

  await user.click(await screen.findByRole('button', { name: 'Połącz' }))

  expect(
    await screen.findByText(
      'Nova Poshta jest dostępna tylko dla firm na Ukrainie. Integracje dla Twojego kraju pojawią się później.',
    ),
  ).toBeVisible()
  expect(screen.queryByText(/not available for tenant country/)).toBeNull()
})
