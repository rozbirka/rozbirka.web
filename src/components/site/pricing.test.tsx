import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { billingApi } from '@/api/billing'
import { useAuth } from '@/auth/AuthContext'
import { Pricing } from './pricing'

vi.mock('@/auth/AuthContext', () => ({ useAuth: vi.fn() }))
vi.mock('@/api/billing', () => ({
  billingApi: { getPlans: vi.fn() },
}))

const mockedUseAuth = vi.mocked(useAuth)
// eslint-disable-next-line @typescript-eslint/unbound-method
const getPlans = vi.mocked(billingApi.getPlans)
const fullFeatures = [
  'intake_management',
  'reports.advanced',
  'team_collaboration',
  'multi_cash_registers',
  'qr_codes',
]
const apiPlans = [
  {
    code: 'lite_monthly',
    name: 'Lite',
    amount: 19,
    currency: 'USD',
    interval: '1m',
    trialDays: 14,
    limits: {
      cars: 3,
      intakes: 0,
      parts: 100,
      users: 1,
      cashRegisters: 1,
      photosPerPart: null,
    },
    features: [],
  },
  {
    code: 'pro_monthly',
    name: 'Pro',
    amount: 59,
    currency: 'USD',
    interval: '1m',
    trialDays: 14,
    limits: {
      cars: null,
      intakes: null,
      parts: null,
      users: null,
      cashRegisters: null,
      photosPerPart: null,
    },
    features: fullFeatures,
  },
  {
    code: 'enterprise_monthly',
    name: 'Enterprise',
    amount: 299,
    currency: 'USD',
    interval: '1m',
    trialDays: 14,
    limits: {
      cars: null,
      intakes: null,
      parts: null,
      users: null,
      cashRegisters: null,
      photosPerPart: null,
    },
    features: fullFeatures,
  },
]

describe('Pricing destinations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getPlans.mockResolvedValue(apiPlans)
    mockedUseAuth.mockReturnValue({
      status: 'guest',
      user: null,
      tenant: null,
      tenants: [],
      hydrate: vi.fn(),
      commitTenant: vi.fn(),
      updateName: vi.fn(),
      signOut: vi.fn(),
    })
  })

  it('renders the validated API catalog with canonical trial copy', async () => {
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>,
    )
    expect(
      await screen.findByRole('link', {
        name: 'Почати 14 днів безкоштовно',
      }),
    ).toHaveAttribute('href', '/login?purpose=registration&plan=pro_monthly')
    expect(screen.getByText('Інвентаризація')).toBeInTheDocument()
    expect(screen.queryByText(/API і мульти-локація/i)).toBeNull()
  })

  it('sends authenticated users directly to the selected account plan', async () => {
    mockedUseAuth.mockReturnValue({
      status: 'authenticated',
      user: null,
      tenant: null,
      tenants: [],
      hydrate: vi.fn(),
      commitTenant: vi.fn(),
      updateName: vi.fn(),
      signOut: vi.fn(),
    })
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>,
    )
    expect(
      await screen.findByRole('link', {
        name: 'Почати 14 днів безкоштовно',
      }),
    ).toHaveAttribute('href', '/account?section=plans&plan=pro_monthly')
  })

  it('renders every guest plan destination with a 56px touch target', async () => {
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>,
    )

    const links = await screen.findAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/login?purpose=registration&plan=pro_monthly',
    ])
    links.forEach((link) => expect(link).toHaveClass('h-14'))
  })

  it('renders the complete fallback when the public API fails', async () => {
    getPlans.mockRejectedValue(new Error('offline'))
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>,
    )
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Pro' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })

  it('renders the monthly period label beside the price', async () => {
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>,
    )

    const periods = await screen.findAllByText('/ місяць')
    expect(periods).toHaveLength(1)
    periods.forEach((period) => {
      expect(period.previousElementSibling?.textContent).toMatch(/^\$\d+$/)
    })
  })

  it('offers only the Pro plan, without Enterprise', async () => {
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Pro')).toBeInTheDocument()
    expect(screen.queryByText('Enterprise')).toBeNull()
    expect(screen.queryByText('$299')).toBeNull()
    expect(screen.getByText(/користувачі й каси без обмежень/)).toBeVisible()
    expect(screen.queryByText('Популярний')).toBeNull()
    const included = screen.getByRole('heading', { name: 'Включено' })
      .nextElementSibling as HTMLElement
    expect(within(included).getAllByRole('listitem')).toHaveLength(13)
    expect(within(included).getByText('Нова Пошта')).toBeInTheDocument()
  })
})
