import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders, CanceledError } from 'axios'
import { MemoryRouter } from 'react-router'
import type { ReactNode } from 'react'
import type * as BillingModule from '@/api/billing'
import { beforeEach, expect, it, vi } from 'vitest'
import { billingApi, type ProviderAwareSubscriptionDto } from '@/api/billing'
import type { PublicPlanDto } from '@/api/types'
import { ToastProvider } from '@/components/app'
import { LocaleProvider } from '@/i18n'
import { useCabinet, type CabinetContextValue } from '../CabinetContext'
import { tenantRequestScope } from '../tenant-request-scope'
import { PaymentsScreen } from './payments-screen'
import { PlansScreen } from './plans-screen'
import { SubscriptionScreen } from './subscription-screen'

/* eslint-disable @typescript-eslint/unbound-method -- Vitest resolves object methods into typed mocks. */

vi.mock('@/api/billing', async (importOriginal) => ({
  ...(await importOriginal<typeof BillingModule>()),
  billingApi: {
    getSubscription: vi.fn(),
    getPlans: vi.fn(),
    subscribe: vi.fn(),
    cancel: vi.fn(),
    getPayments: vi.fn(),
    cancelPayment: vi.fn(),
  },
}))
vi.mock('../CabinetContext', () => ({ useCabinet: vi.fn() }))

const subscription: ProviderAwareSubscriptionDto = {
  state: 'trial',
  planCode: 'pro_monthly',
  planName: 'Pro',
  trialEndsAt: '2026-08-21T00:00:00Z',
  trialDaysRemaining: 7,
  currentPeriodEnd: '2026-08-21T00:00:00Z',
  nextChargeAt: null,
  amount: 0,
  currency: 'USD',
  cardLast4: null,
  cardBrand: null,
  canSubscribe: true,
  canCancel: false,
  canReactivate: false,
  canActivateTrial: false,
  usage: {
    cars: { used: 0, max: 100 },
    intakes: { used: 0, max: 100 },
    parts: { used: 0, max: 1000 },
    users: { used: 1, max: 10 },
    cashRegisters: { used: 0, max: 5 },
  },
  features: [],
  source: 'mono',
  manageVia: 'web',
}

const cancellableSubscription: ProviderAwareSubscriptionDto = {
  ...subscription,
  state: 'active',
  amount: 29,
  canSubscribe: false,
  canCancel: true,
}

const proPlan: PublicPlanDto = {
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
  features: [],
}

const pendingPayment = {
  id: 'payment-1',
  type: 'checkout' as const,
  status: 'pending' as const,
  amount: 29,
  currency: 'USD',
  providerInvoiceId: 'invoice-1',
  checkoutUrl: 'https://pay.example/checkout',
  checkoutExpiresAt: '2099-08-15T12:00:00Z',
  createdAt: '2026-08-15T10:00:00Z',
}

const paymentPage = (items = [pendingPayment]) => ({
  items,
  page: 1,
  pageSize: 10,
  total: items.length,
  totalPages: items.length > 0 ? 1 : 0,
})

function axiosFailure(status: number, message: string) {
  return new AxiosError(
    'request failed',
    'ERR_BAD_RESPONSE',
    { headers: new AxiosHeaders(), method: 'post', url: '/billing' },
    undefined,
    {
      status,
      statusText: 'Error',
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() },
      data: { error: { code: 'BILLING_FAILURE', message } },
    },
  )
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

const cabinet = (
  permissions = ['billing.view', 'billing.manage'],
  currentSubscription: ProviderAwareSubscriptionDto = subscription,
  generation = 4,
) =>
  ({
    status: 'ready',
    targetTenant: {
      id: 'tenant-1',
      name: 'Koval Auto',
      slug: 'koval',
      plan: 'trial',
      planTier: 'pro',
      city: null,
      logoUrl: null,
      isActive: true,
      createdAt: '2026-08-01T10:00:00Z',
      roleName: 'manager',
      requireDeliveryDeposit: true,
    },
    snapshot: {
      userId: 'user-1',
      tenantId: 'tenant-1',
      generation,
      role: 'custom-role',
      permissions: new Set(permissions),
      features: new Set<string>(),
      entitlement: {
        state: currentSubscription.state,
        usage: currentSubscription.usage,
      },
      subscription: currentSubscription,
    },
    error: null,
    retry: vi.fn(),
    switchTenant: vi.fn(),
  }) satisfies CabinetContextValue

// Billing mutations run through `useOperation`, which confirms success through
// the cabinet toaster — the screens need its provider the way the shell gives
// it to them.
const inShell = (screenToRender: ReactNode) => (
  <MemoryRouter>
    <ToastProvider>{screenToRender}</ToastProvider>
  </MemoryRouter>
)

const renderScreen = (screenToRender: ReactNode) =>
  render(inShell(screenToRender))

beforeEach(() => {
  vi.clearAllMocks()
  tenantRequestScope.rotate()
  vi.mocked(useCabinet).mockReturnValue(cabinet())
  vi.mocked(billingApi.getPlans).mockResolvedValue([])
  vi.mocked(billingApi.getPayments).mockResolvedValue({
    items: [],
    page: 1,
    pageSize: 10,
    total: 0,
    totalPages: 0,
  })
})

it('uses the cabinet subscription snapshot without loading it again', () => {
  renderScreen(<SubscriptionScreen />)

  expect(screen.getByText('Pro')).toBeVisible()
  expect(screen.getByText(/7 днів/)).toBeInTheDocument()
  expect(billingApi.getSubscription).not.toHaveBeenCalled()
})

it.each(['active', 'trial'] as const)(
  'hides limits and upgrade actions for unlimited %s access',
  (state) => {
    const unlimited = { used: 40, max: null }
    vi.mocked(useCabinet).mockReturnValue(
      cabinet(undefined, {
        ...subscription,
        state,
        usage: {
          cars: unlimited,
          intakes: unlimited,
          parts: unlimited,
          users: unlimited,
          cashRegisters: unlimited,
        },
      }),
    )
    renderScreen(<SubscriptionScreen />)
    expect(screen.queryByText('Ліміти тарифу')).toBeNull()
    expect(screen.queryByText('Підвищити тариф')).toBeNull()
  },
)

it('keeps subscription usage text at WCAG AA contrast', () => {
  const view = renderScreen(<SubscriptionScreen />)

  expect(screen.getByRole('heading', { name: 'Ліміти тарифу' })).toBeVisible()
  expect(view.container.querySelector('.text-neutral-600')).toBeNull()
})

it('routes native subscriptions to their provider without Mono controls', () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      canReactivate: true,
      source: 'apple_iap',
      manageVia: 'apple',
    }),
  )

  renderScreen(<SubscriptionScreen />)

  expect(
    screen.getByRole('link', { name: 'Керувати в App Store' }),
  ).toHaveAttribute('href', 'https://apps.apple.com/account/subscriptions')
  expect(
    screen.queryByRole('button', { name: 'Скасувати підписку' }),
  ).toBeNull()
  expect(screen.queryByRole('button', { name: 'Поновити підписку' })).toBeNull()
})

it('never offers Mono checkout for native subscriptions in the plans screen', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...subscription,
      source: 'google_play',
      manageVia: 'google',
    }),
  )
  vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])

  renderScreen(<PlansScreen />)

  expect(
    await screen.findByRole('heading', { name: 'Pro' }),
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Обрати' })).toBeNull()
  expect(screen.getByText(/Google Play/)).toBeInTheDocument()
})

it.each([
  ['apple_iap', 'web'],
  ['mono', 'apple'],
  ['apple_iap', null],
  [null, 'apple'],
] as const)(
  'fails closed for mismatched provider metadata (%s, %s)',
  (source, manageVia) => {
    vi.mocked(useCabinet).mockReturnValue(
      cabinet(undefined, {
        ...cancellableSubscription,
        canReactivate: true,
        source,
        manageVia,
      }),
    )

    renderScreen(<SubscriptionScreen />)

    expect(
      screen.queryByRole('button', { name: 'Скасувати підписку' }),
    ).toBeNull()
    expect(
      screen.queryByRole('button', { name: 'Поновити підписку' }),
    ).toBeNull()
    expect(screen.queryByRole('link', { name: /Керувати в/ })).toBeNull()
    expect(
      screen.getByText(/Керування підпискою недоступне/),
    ).toBeInTheDocument()
  },
)

it.each(['pro_monthly', 'enterprise_monthly'])(
  'shows the access end date without contract or charge copy for manual %s',
  async (planCode) => {
    vi.mocked(useCabinet).mockReturnValue(
      cabinet(undefined, {
        ...cancellableSubscription,
        planCode,
        planName: planCode === 'pro_monthly' ? 'Pro' : 'Enterprise',
        currentPeriodEnd: '2099-10-14T10:00:00Z',
        source: null,
        manageVia: 'web',
      }),
    )

    renderScreen(<SubscriptionScreen />)

    expect(screen.queryByText('Enterprise')).toBeNull()
    expect(await screen.findByText('Доступ до')).toBeVisible()
    expect(screen.getByText('14.10.2099')).toBeVisible()
    expect(screen.queryByText(/Доступ надано за договором/)).toBeNull()
    expect(screen.queryByText(/Наступне списання|до списання/)).toBeNull()
    expect(
      screen.queryByText(/Керування підпискою недоступне/),
    ).not.toBeInTheDocument()
  },
)

it('omits contract and provider warnings on plans for manual access', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, { ...cancellableSubscription, source: null }),
  )
  vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])
  renderScreen(<PlansScreen />)

  expect(await screen.findByRole('heading', { name: 'Pro' })).toBeVisible()
  expect(screen.queryByText(/Доступ надано за договором/)).toBeNull()
  expect(screen.queryByText(/Керування підпискою недоступне/)).toBeNull()
})

it('keeps the scheduled charge and countdown for an active Mono subscription', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      nextChargeAt: '2099-11-15T10:00:00Z',
    }),
  )
  renderScreen(<SubscriptionScreen />)

  expect(await screen.findByText('Наступне списання')).toBeVisible()
  expect(screen.getByText('15.11.2099')).toBeVisible()
  expect(screen.getByText(/до списання/)).toBeVisible()
  expect(screen.queryByText('Доступ до')).toBeNull()
})

it('revalidates the latest provider before dispatching Mono reactivation', async () => {
  const currentCabinet = cabinet(undefined, {
    ...cancellableSubscription,
    canReactivate: true,
  })
  vi.mocked(useCabinet).mockReturnValue(currentCabinet)
  const user = userEvent.setup()
  renderScreen(<SubscriptionScreen />)
  // The overview loads its payment strip; let it land before interacting, or
  // the re-render replaces the button mid-click.
  await waitFor(() => expect(billingApi.getPayments).toHaveBeenCalled())

  const currentSnapshot = currentCabinet.snapshot
  if (!currentSnapshot) throw new Error('Expected ready cabinet snapshot')
  currentSnapshot.subscription = {
    ...cancellableSubscription,
    source: 'apple_iap',
    manageVia: 'apple',
  }
  await user.click(screen.getByRole('button', { name: 'Поновити підписку' }))

  expect(billingApi.subscribe).not.toHaveBeenCalled()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Керування підпискою недоступне.',
  )
})

it('revalidates the latest provider before dispatching Mono cancellation', async () => {
  const currentCabinet = cabinet(undefined, cancellableSubscription)
  vi.mocked(useCabinet).mockReturnValue(currentCabinet)
  const user = userEvent.setup()
  renderScreen(<SubscriptionScreen />)
  // The overview loads its payment strip; let it land before interacting, or
  // the re-render replaces the button mid-click.
  await waitFor(() => expect(billingApi.getPayments).toHaveBeenCalled())

  const currentSnapshot = currentCabinet.snapshot
  if (!currentSnapshot) throw new Error('Expected ready cabinet snapshot')
  currentSnapshot.subscription = {
    ...cancellableSubscription,
    source: 'google_play',
    manageVia: 'google',
  }
  await user.click(screen.getByRole('button', { name: 'Скасувати підписку' }))
  await user.click(
    await screen.findByRole('button', { name: 'Так, скасувати підписку' }),
  )

  expect(billingApi.cancel).not.toHaveBeenCalled()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Керування підпискою недоступне.',
  )
})

it('states the consequence before cancelling and does nothing until confirmed', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, cancellableSubscription),
  )
  const user = userEvent.setup()
  renderScreen(<SubscriptionScreen />)

  await user.click(screen.getByRole('button', { name: 'Скасувати підписку' }))

  expect(
    screen.getByRole('dialog', { name: 'Скасувати підписку?' }),
  ).toHaveAccessibleDescription(/до кінця сплаченого періоду/)

  await user.click(screen.getByRole('button', { name: 'Залишити підписку' }))

  expect(billingApi.cancel).not.toHaveBeenCalled()
})

it('confirms a completed cancellation with the refreshed subscription state', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, cancellableSubscription),
  )
  vi.mocked(billingApi.cancel).mockResolvedValue(undefined)
  vi.mocked(billingApi.getSubscription).mockResolvedValue({
    ...cancellableSubscription,
    state: 'cancelled',
    canCancel: false,
    canReactivate: true,
  })
  const user = userEvent.setup()
  renderScreen(<SubscriptionScreen />)

  await user.click(screen.getByRole('button', { name: 'Скасувати підписку' }))
  await user.click(
    screen.getByRole('button', { name: 'Так, скасувати підписку' }),
  )

  expect(await screen.findByRole('status')).toHaveTextContent(
    'Підписку скасовано.',
  )
  expect(
    screen.getAllByText('Скасована').every((element) => element.isConnected),
  ).toBe(true)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('uses source-appropriate payment copy for native subscriptions', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      source: 'apple_iap',
      manageVia: 'apple',
    }),
  )
  renderScreen(<PaymentsScreen />)

  // Let the ledger land: the card moves into its column once it does.
  await waitFor(() => expect(billingApi.getPayments).toHaveBeenCalled())
  expect(
    screen.getByText(/Спосіб оплати керується App Store/),
  ).toBeInTheDocument()
  expect(screen.queryByText(/Monobank/)).toBeNull()
})

it('orders the payment page heading before the billing history section', async () => {
  const view = renderScreen(<PaymentsScreen />)

  await waitFor(() => expect(billingApi.getPayments).toHaveBeenCalled())
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(
    screen.getByRole('heading', { level: 1, name: 'Платежі' }),
  ).toBeVisible()
  expect(
    screen.getByRole('heading', { level: 2, name: 'Історія платежів' }),
  ).toBeVisible()
  expect(view.container.querySelector('.text-neutral-500')).toBeNull()
})

it('loads plans with a signal that aborts on tenant transition', async () => {
  renderScreen(<PlansScreen />)

  await waitFor(() => expect(billingApi.getPlans).toHaveBeenCalledOnce())
  const options = vi.mocked(billingApi.getPlans).mock.calls[0]?.[0]
  expect(options?.signal?.aborted).toBe(false)

  tenantRequestScope.rotate()

  expect(options?.signal?.aborted).toBe(true)
})

it('hides checkout controls without billing.manage regardless of role name', async () => {
  vi.mocked(useCabinet).mockReturnValue(cabinet(['billing.view']))
  vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])

  renderScreen(<PlansScreen />)

  expect(
    await screen.findByRole('heading', { name: 'Pro' }),
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Обрати' })).toBeNull()
})

it('checks billing.manage immediately before checkout dispatch', async () => {
  vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])
  vi.mocked(billingApi.subscribe).mockReturnValue(new Promise(() => undefined))
  const user = userEvent.setup()
  renderScreen(<PlansScreen />)

  await user.click(await screen.findByRole('button', { name: 'Обрати' }))

  expect(billingApi.subscribe).toHaveBeenCalledWith(
    { planCode: 'pro_monthly' },
    { signal: tenantRequestScope.signal },
  )
})

it('rechecks the latest permission instead of trusting the rendered control', async () => {
  vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])
  const currentCabinet = cabinet()
  vi.mocked(useCabinet).mockReturnValue(currentCabinet)
  const user = userEvent.setup()
  renderScreen(<PlansScreen />)
  const button = await screen.findByRole('button', { name: 'Обрати' })
  currentCabinet.snapshot?.permissions.delete('billing.manage')

  await user.click(button)

  expect(billingApi.subscribe).not.toHaveBeenCalled()
})

it('loads payments with tenant scope and exposes cancel only with billing.manage', async () => {
  vi.mocked(billingApi.getPayments).mockResolvedValue(paymentPage())
  vi.mocked(useCabinet).mockReturnValue(cabinet(['billing.view']))

  renderScreen(<PaymentsScreen />)

  expect(await screen.findByText('Очікує')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Скасувати' })).toBeNull()
  expect(billingApi.getPayments).toHaveBeenCalledWith(1, 10, {
    signal: tenantRequestScope.signal,
  })
  const options = vi.mocked(billingApi.getPayments).mock.calls[0]?.[2]
  tenantRequestScope.rotate()
  expect(options?.signal?.aborted).toBe(true)
})

it('keeps pending checkout as a secured new-tab link', async () => {
  vi.mocked(billingApi.getPayments).mockResolvedValue(paymentPage())
  renderScreen(<PaymentsScreen />)

  const checkout = await screen.findByRole('link', {
    name: 'Продовжити оплату',
  })
  expect(checkout).toHaveAttribute('href', 'https://pay.example/checkout')
  expect(checkout).toHaveAttribute('target', '_blank')
  expect(checkout).toHaveAttribute('rel', 'noopener noreferrer')
})

it('prevents stale-authorized pending checkout navigation', async () => {
  vi.mocked(billingApi.getPayments).mockResolvedValue(paymentPage())
  const currentCabinet = cabinet()
  vi.mocked(useCabinet).mockReturnValue(currentCabinet)
  renderScreen(<PaymentsScreen />)
  const checkout = await screen.findByRole('link', {
    name: 'Продовжити оплату',
  })
  currentCabinet.snapshot?.permissions.delete('billing.manage')
  const event = new MouseEvent('click', { bubbles: true, cancelable: true })

  checkout.dispatchEvent(event)

  expect(event.defaultPrevented).toBe(true)
})

it('prevents pending Mono checkout navigation after provider management changes', async () => {
  vi.mocked(billingApi.getPayments).mockResolvedValue(paymentPage())
  const currentCabinet = cabinet()
  vi.mocked(useCabinet).mockReturnValue(currentCabinet)
  renderScreen(<PaymentsScreen />)
  const checkout = await screen.findByRole('link', {
    name: 'Продовжити оплату',
  })
  const currentSnapshot = currentCabinet.snapshot
  if (!currentSnapshot) throw new Error('Expected ready cabinet snapshot')
  currentSnapshot.subscription = {
    ...cancellableSubscription,
    source: 'apple_iap',
    manageVia: 'apple',
  }

  const event = new MouseEvent('click', { bubbles: true, cancelable: true })
  checkout.dispatchEvent(event)

  expect(event.defaultPrevented).toBe(true)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Керування підпискою недоступне.',
  )
})

it('prevents pending Mono payment cancellation after provider management changes', async () => {
  vi.mocked(billingApi.getPayments).mockResolvedValue(paymentPage())
  const currentCabinet = cabinet()
  vi.mocked(useCabinet).mockReturnValue(currentCabinet)
  const user = userEvent.setup()
  renderScreen(<PaymentsScreen />)
  const cancel = await screen.findByRole('button', { name: 'Скасувати' })
  const currentSnapshot = currentCabinet.snapshot
  if (!currentSnapshot) throw new Error('Expected ready cabinet snapshot')
  currentSnapshot.subscription = {
    ...cancellableSubscription,
    source: 'google_play',
    manageVia: 'google',
  }

  await user.click(cancel)

  expect(billingApi.cancelPayment).not.toHaveBeenCalled()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Керування підпискою недоступне.',
  )
})

it('shows a retryable plans error instead of treating a network failure as empty', async () => {
  vi.mocked(billingApi.getPlans)
    .mockRejectedValueOnce(new AxiosError('offline', 'ERR_NETWORK'))
    .mockResolvedValueOnce([proPlan])
  const user = userEvent.setup()
  renderScreen(<PlansScreen />)

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Не вдалося завантажити тарифи: немає з’єднання з мережею.',
  )
  expect(screen.queryByText(/Дані недоступні/)).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Спробувати ще раз' }))

  expect(
    await screen.findByRole('heading', { name: 'Pro' }),
  ).toBeInTheDocument()
  expect(billingApi.getPlans).toHaveBeenCalledTimes(2)
})

it('shows a retryable payments error instead of treating a network failure as empty', async () => {
  vi.mocked(billingApi.getPayments)
    .mockRejectedValueOnce(new AxiosError('offline', 'ERR_NETWORK'))
    .mockResolvedValueOnce(paymentPage([]))
  const user = userEvent.setup()
  renderScreen(<PaymentsScreen />)

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Не вдалося завантажити платежі: немає з’єднання з мережею.',
  )
  expect(screen.queryByText('Платежів ще не було.')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Спробувати ще раз' }))

  expect(await screen.findByText('Платежів ще не було.')).toBeInTheDocument()
  expect(billingApi.getPayments).toHaveBeenCalledTimes(2)
})

it('surfaces a backend checkout denial without leaking an unhandled rejection', async () => {
  vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])
  vi.mocked(billingApi.subscribe).mockRejectedValue(
    axiosFailure(403, 'raw backend permission detail'),
  )
  const unhandledRejection = vi.fn()
  window.addEventListener('unhandledrejection', unhandledRejection)

  try {
    const user = userEvent.setup()
    renderScreen(<PlansScreen />)
    await user.click(await screen.findByRole('button', { name: 'Обрати' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      'У вас більше немає права змінювати підписку.',
    )
    expect(alert).not.toHaveTextContent('raw backend permission detail')
    await Promise.resolve()
    expect(unhandledRejection).not.toHaveBeenCalled()
  } finally {
    window.removeEventListener('unhandledrejection', unhandledRejection)
  }
})

it('surfaces a conflicting payment cancellation without leaking an unhandled rejection', async () => {
  vi.mocked(billingApi.getPayments).mockResolvedValue(paymentPage())
  vi.mocked(billingApi.cancelPayment).mockRejectedValue(
    axiosFailure(409, 'raw provider status detail'),
  )
  const unhandledRejection = vi.fn()
  window.addEventListener('unhandledrejection', unhandledRejection)

  try {
    const user = userEvent.setup()
    renderScreen(<PaymentsScreen />)
    await user.click(await screen.findByRole('button', { name: 'Скасувати' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      'Статус платежу вже змінився. Оновіть список платежів.',
    )
    expect(alert).not.toHaveTextContent('raw provider status detail')
    await Promise.resolve()
    expect(unhandledRejection).not.toHaveBeenCalled()
  } finally {
    window.removeEventListener('unhandledrejection', unhandledRejection)
  }
})

it.each(['pastDue', 'blocked'] as const)(
  'recovers an expired %s renewal by cancelling Mono before opening Pro checkout',
  async (state) => {
    const overdue = {
      ...cancellableSubscription,
      state,
      planCode: 'enterprise_monthly',
      currentPeriodEnd: '2020-01-01T00:00:00Z',
      nextChargeAt: '2020-01-01T00:00:00Z',
    }
    vi.mocked(useCabinet).mockReturnValue(cabinet(undefined, overdue))
    vi.mocked(billingApi.getSubscription)
      .mockResolvedValueOnce(overdue)
      .mockResolvedValueOnce({
        ...overdue,
        state: 'blocked',
        canCancel: false,
        canSubscribe: true,
        nextChargeAt: null,
      })
    const cancelled = deferred<void>()
    vi.mocked(billingApi.cancel).mockReturnValue(cancelled.promise)
    vi.mocked(billingApi.subscribe).mockReturnValue(
      new Promise(() => undefined),
    )
    const user = userEvent.setup()
    renderScreen(<SubscriptionScreen />)

    await user.click(
      screen.getAllByRole('button', { name: 'Оплатити іншою карткою' })[0]!,
    )
    await waitFor(() =>
      expect(billingApi.cancel).toHaveBeenCalledWith(
        {
          recovery: {
            planCode: 'enterprise_monthly',
            currentPeriodEnd: '2020-01-01T00:00:00Z',
          },
        },
        { signal: tenantRequestScope.signal },
      ),
    )
    expect(billingApi.subscribe).not.toHaveBeenCalled()
    cancelled.resolve()

    await waitFor(() =>
      expect(billingApi.subscribe).toHaveBeenCalledWith(
        { planCode: 'pro_monthly' },
        { signal: tenantRequestScope.signal },
      ),
    )
  },
)

it('does not create a replacement checkout when Mono cancellation is unconfirmed', async () => {
  const overdue = {
    ...cancellableSubscription,
    state: 'pastDue' as const,
    currentPeriodEnd: '2020-01-01T00:00:00Z',
  }
  vi.mocked(useCabinet).mockReturnValue(cabinet(undefined, overdue))
  vi.mocked(billingApi.getSubscription).mockResolvedValue(overdue)
  const error = axiosFailure(409, 'private provider detail')
  error.response!.data = {
    error: {
      code: 'billing.cancellation_unconfirmed',
      message: 'private provider detail',
    },
  }
  vi.mocked(billingApi.cancel).mockRejectedValue(error)
  renderScreen(<SubscriptionScreen />)
  await userEvent
    .setup()
    .click(
      screen.getAllByRole('button', { name: 'Оплатити іншою карткою' })[0]!,
    )

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'monobank ще не підтвердив скасування.',
  )
  expect(billingApi.subscribe).not.toHaveBeenCalled()
  expect(
    screen.getAllByRole('button', { name: 'Оплатити іншою карткою' })[0]!,
  ).toBeEnabled()
})

it('retries a failed replacement checkout on Pro without cancelling Mono twice', async () => {
  const overdue = {
    ...cancellableSubscription,
    state: 'pastDue' as const,
    planCode: 'enterprise_monthly',
    currentPeriodEnd: '2020-01-01T00:00:00Z',
  }
  vi.mocked(useCabinet).mockReturnValue(cabinet(undefined, overdue))
  vi.mocked(billingApi.getSubscription)
    .mockResolvedValueOnce(overdue)
    .mockResolvedValueOnce({
      ...overdue,
      state: 'blocked',
      canCancel: false,
      canSubscribe: true,
      canReactivate: true,
    })
  vi.mocked(billingApi.cancel).mockResolvedValue()
  vi.mocked(billingApi.subscribe).mockRejectedValue(
    new AxiosError('offline', 'ERR_NETWORK'),
  )
  renderScreen(<SubscriptionScreen />)
  const user = userEvent.setup()
  await user.click(
    screen.getAllByRole('button', { name: 'Оплатити іншою карткою' })[0]!,
  )
  await screen.findByRole('alert')
  await user.click(
    screen.getAllByRole('button', { name: 'Оформити підписку' })[0]!,
  )

  await waitFor(() => expect(billingApi.subscribe).toHaveBeenCalledTimes(2))
  expect(billingApi.cancel).toHaveBeenCalledOnce()
  expect(billingApi.subscribe).toHaveBeenLastCalledWith(
    { planCode: 'pro_monthly' },
    { signal: tenantRequestScope.signal },
  )
})

it('does not offer card replacement while the paid period is still active', () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      state: 'pastDue',
      currentPeriodEnd: '2099-11-20T00:00:00Z',
    }),
  )
  renderScreen(<SubscriptionScreen />)
  expect(
    screen.queryByRole('button', { name: 'Оплатити іншою карткою' }),
  ).not.toBeInTheDocument()
})

it('does not create a replacement payment after leaving the tenant during cancellation', async () => {
  const overdue = {
    ...cancellableSubscription,
    state: 'pastDue' as const,
    currentPeriodEnd: '2020-01-01T00:00:00Z',
  }
  vi.mocked(useCabinet).mockReturnValue(cabinet(undefined, overdue))
  vi.mocked(billingApi.getSubscription).mockResolvedValue(overdue)
  const cancelled = deferred<void>()
  vi.mocked(billingApi.cancel).mockReturnValue(cancelled.promise)
  const view = renderScreen(<SubscriptionScreen />)
  await userEvent
    .setup()
    .click(
      screen.getAllByRole('button', { name: 'Оплатити іншою карткою' })[0]!,
    )
  await waitFor(() => expect(billingApi.cancel).toHaveBeenCalledOnce())
  tenantRequestScope.rotate()
  vi.mocked(useCabinet).mockReturnValue(cabinet(undefined, subscription, 5))
  view.rerender(inShell(<SubscriptionScreen />))
  cancelled.resolve()
  await Promise.resolve()

  expect(billingApi.subscribe).not.toHaveBeenCalled()
  expect(billingApi.getSubscription).toHaveBeenCalledOnce()
})

it('does not start another payment if the failed renewal has already succeeded', async () => {
  const overdue = {
    ...cancellableSubscription,
    state: 'pastDue' as const,
    currentPeriodEnd: '2020-01-01T00:00:00Z',
  }
  vi.mocked(useCabinet).mockReturnValue(cabinet(undefined, overdue))
  vi.mocked(billingApi.getSubscription).mockResolvedValue({
    ...overdue,
    state: 'active',
    currentPeriodEnd: '2099-11-20T00:00:00Z',
  })
  renderScreen(<SubscriptionScreen />)
  await userEvent
    .setup()
    .click(
      screen.getAllByRole('button', { name: 'Оплатити іншою карткою' })[0]!,
    )
  await waitFor(() => expect(billingApi.getSubscription).toHaveBeenCalledOnce())
  expect(billingApi.cancel).not.toHaveBeenCalled()
  expect(billingApi.subscribe).not.toHaveBeenCalled()
})

it('shows paid access expiry instead of a future charge after cancellation', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      state: 'cancelled',
      canCancel: false,
      currentPeriodEnd: '2099-11-20T00:00:00Z',
      nextChargeAt: null,
    }),
  )
  renderScreen(<SubscriptionScreen />)

  expect(await screen.findByText('Доступ до')).toBeInTheDocument()
  expect(screen.getByText('Автопродовження вимкнено')).toBeInTheDocument()
  expect(screen.queryByText('Наступне списання')).not.toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Скасувати підписку' }),
  ).not.toBeInTheDocument()
})

it('keeps cancellation retryable when monobank has not confirmed stopping renewal', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, cancellableSubscription),
  )
  const error = axiosFailure(409, 'private provider detail')
  error.response!.data = {
    error: {
      code: 'billing.cancellation_unconfirmed',
      message: 'private provider detail',
    },
  }
  vi.mocked(billingApi.cancel).mockRejectedValue(error)
  const user = userEvent.setup()
  renderScreen(<SubscriptionScreen />)
  await user.click(screen.getByRole('button', { name: 'Скасувати підписку' }))
  await user.click(
    screen.getByRole('button', { name: 'Так, скасувати підписку' }),
  )

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'monobank ще не підтвердив скасування. Спробуйте ще раз, щоб перевірити стан підписки.',
  )
  expect(screen.getByRole('alert')).not.toHaveTextContent(
    'private provider detail',
  )
  expect(
    screen.getByRole('button', { name: 'Так, скасувати підписку' }),
  ).toBeEnabled()
  expect(
    screen.queryByText(
      'Підписку скасовано. Доступ діє до кінця сплаченого періоду.',
    ),
  ).not.toBeInTheDocument()
})

it('settles a rejected subscription cancellation with truthful feedback', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, cancellableSubscription),
  )
  vi.mocked(billingApi.cancel).mockRejectedValue(
    new AxiosError('offline', 'ERR_NETWORK'),
  )
  const unhandledRejection = vi.fn()
  window.addEventListener('unhandledrejection', unhandledRejection)

  try {
    const user = userEvent.setup()
    renderScreen(<SubscriptionScreen />)
    await user.click(screen.getByRole('button', { name: 'Скасувати підписку' }))
    await user.click(
      screen.getByRole('button', { name: 'Так, скасувати підписку' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Не вдалося скасувати підписку: немає з’єднання з мережею.',
    )
    expect(
      screen.getByRole('button', { name: 'Так, скасувати підписку' }),
    ).toBeEnabled()
    await Promise.resolve()
    expect(unhandledRejection).not.toHaveBeenCalled()
  } finally {
    window.removeEventListener('unhandledrejection', unhandledRejection)
  }
})

it('ignores a recognized tenant-scope cancellation while a new plans generation loads', async () => {
  const oldLoad = deferred<PublicPlanDto[]>()
  vi.mocked(billingApi.getPlans)
    .mockReturnValueOnce(oldLoad.promise)
    .mockResolvedValueOnce([proPlan])
  let currentCabinet = cabinet(undefined, subscription, 4)
  vi.mocked(useCabinet).mockImplementation(() => currentCabinet)
  const view = renderScreen(<PlansScreen />)
  await waitFor(() => expect(billingApi.getPlans).toHaveBeenCalledOnce())

  tenantRequestScope.rotate()
  currentCabinet = cabinet(undefined, subscription, 5)
  view.rerender(inShell(<PlansScreen />))
  oldLoad.reject(new CanceledError())

  expect(
    await screen.findByRole('heading', { name: 'Pro' }),
  ).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('surfaces a cancellation that was not caused by tenant-scope rotation', async () => {
  vi.mocked(billingApi.getPlans).mockRejectedValue(new CanceledError())

  renderScreen(<PlansScreen />)

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Не вдалося завантажити тарифи. Спробуйте ще раз.',
  )
})

it('does not surface a late mutation failure from a stale cabinet generation', async () => {
  vi.mocked(billingApi.getPayments).mockResolvedValue(paymentPage())
  const staleCancellation = deferred<void>()
  vi.mocked(billingApi.cancelPayment).mockReturnValue(staleCancellation.promise)
  let currentCabinet = cabinet(undefined, subscription, 4)
  vi.mocked(useCabinet).mockImplementation(() => currentCabinet)
  const user = userEvent.setup()
  const view = renderScreen(<PaymentsScreen />)
  await user.click(await screen.findByRole('button', { name: 'Скасувати' }))

  tenantRequestScope.rotate()
  currentCabinet = cabinet(undefined, subscription, 5)
  view.rerender(inShell(<PaymentsScreen />))
  staleCancellation.reject(axiosFailure(409, 'stale backend response'))

  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Скасувати' })).toBeEnabled(),
  )
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('omits unsupported payment controls', async () => {
  renderScreen(<PaymentsScreen />)

  await waitFor(() => expect(billingApi.getPayments).toHaveBeenCalled())
  for (const label of [
    'Додати спосіб оплати',
    'Експорт CSV',
    'Змінити реквізити',
  ])
    expect(screen.queryByRole('button', { name: label })).toBeNull()
})

it('omits the unsupported card-change control from the subscription overview', async () => {
  renderScreen(<SubscriptionScreen />)

  await waitFor(() => expect(billingApi.getPayments).toHaveBeenCalled())
  expect(screen.queryByRole('button', { name: 'Змінити карту' })).toBeNull()
})

it.each([
  { source: null, manageVia: null, state: 'blocked', planCode: null },
  { source: 'mono', manageVia: 'web', state: 'trial', planCode: 'trial' },
] as const)(
  'offers selected-plan checkout for initial billing state %j',
  async (initial) => {
    vi.mocked(useCabinet).mockReturnValue(
      cabinet(undefined, {
        ...subscription,
        ...initial,
        canSubscribe: true,
      }),
    )
    vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])
    vi.mocked(billingApi.subscribe).mockRejectedValue(new Error('offline'))
    renderScreen(<PlansScreen />)
    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Обрати' }))
    await waitFor(() =>
      expect(billingApi.subscribe).toHaveBeenCalledWith(
        { planCode: 'pro_monthly' },
        { signal: tenantRequestScope.signal },
      ),
    )
    expect(await screen.findByRole('alert')).toBeVisible()
  },
)

it('offers checkout without billing history from the subscription overview', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...subscription,
      source: null,
      manageVia: null,
      state: 'blocked',
      planCode: null,
    }),
  )
  vi.mocked(billingApi.subscribe).mockRejectedValue(new Error('offline'))
  renderScreen(<SubscriptionScreen />)
  await waitFor(() => expect(billingApi.getPayments).toHaveBeenCalled())
  await userEvent
    .setup()
    .click(screen.getByRole('button', { name: 'Оформити підписку' }))
  await waitFor(() => expect(billingApi.subscribe).toHaveBeenCalled())
})

it.each(['apple_iap', 'google_play'] as const)(
  'blocks checkout for cancelled unexpired %s access',
  async (source) => {
    vi.mocked(useCabinet).mockReturnValue(
      cabinet(undefined, {
        ...subscription,
        source,
        manageVia: source === 'apple_iap' ? 'apple' : 'google',
        state: 'cancelled',
        currentPeriodEnd: '2099-01-01T00:00:00Z',
        canSubscribe: true,
      }),
    )
    vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])
    renderScreen(<PlansScreen />)
    await screen.findByRole('heading', { name: 'Pro' })
    expect(screen.queryByRole('button', { name: 'Обрати' })).toBeNull()
    expect(billingApi.subscribe).not.toHaveBeenCalled()
  },
)

it.each([
  ['mono', null, false],
  ['apple_iap', null, false],
  ['google_play', null, false],
  ['apple_iap', 'apple', true],
  ['google_play', 'google', true],
] as const)(
  'offers checkout after confirmed expired access (%s, %s)',
  async (source, manageVia, canSubscribe) => {
    vi.mocked(useCabinet).mockReturnValue(
      cabinet(undefined, {
        ...subscription,
        source,
        manageVia,
        state: 'blocked',
        planCode: 'pro_monthly',
        currentPeriodEnd: '2020-01-01T00:00:00Z',
        canSubscribe,
        canReactivate: true,
      }),
    )
    vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])
    renderScreen(<PlansScreen />)
    expect(await screen.findByRole('button', { name: 'Обрати' })).toBeEnabled()
  },
)

it.each([
  {
    source: null,
    manageVia: null,
    state: 'blocked',
    canSubscribe: false,
    canReactivate: true,
    currentPeriodEnd: null,
  },
  {
    source: 'apple_iap',
    manageVia: 'apple',
    state: 'blocked',
    canSubscribe: false,
    canReactivate: true,
    currentPeriodEnd: '2020-01-01T00:00:00Z',
  },
  {
    source: 'google_play',
    manageVia: null,
    state: 'blocked',
    canSubscribe: false,
    canReactivate: true,
    currentPeriodEnd: '2099-01-01T00:00:00Z',
  },
  {
    source: 'apple_iap',
    manageVia: null,
    state: 'blocked',
    canSubscribe: false,
    canReactivate: true,
    currentPeriodEnd: null,
  },
] as const)(
  'fails closed for ambiguous or ineligible checkout %j',
  async (billingState) => {
    vi.mocked(useCabinet).mockReturnValue(
      cabinet(undefined, {
        ...subscription,
        ...billingState,
        planCode: null,
      }),
    )
    vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])
    renderScreen(<PlansScreen />)
    await screen.findByRole('heading', { name: 'Pro' })
    expect(screen.queryByRole('button', { name: 'Обрати' })).toBeNull()
  },
)

it.each([
  { source: null, manageVia: null, currentPeriodEnd: null },
  {
    source: 'apple_iap',
    manageVia: null,
    currentPeriodEnd: '2020-01-01T00:00:00Z',
  },
] as const)(
  'resumes and cancels an abandoned new checkout before Mono activation %j',
  async (provider) => {
    vi.mocked(useCabinet).mockReturnValue(
      cabinet(undefined, {
        ...subscription,
        ...provider,
        state: 'blocked',
        planCode: null,
        canSubscribe: true,
        canReactivate: true,
      }),
    )
    vi.mocked(billingApi.getPayments).mockResolvedValue(paymentPage())
    vi.mocked(billingApi.cancelPayment).mockResolvedValue()
    renderScreen(<PaymentsScreen />)
    expect(
      await screen.findByRole('link', { name: 'Продовжити оплату' }),
    ).toHaveAttribute('href', pendingPayment.checkoutUrl)
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Скасувати' }))
    await waitFor(() =>
      expect(billingApi.cancelPayment).toHaveBeenCalledWith('payment-1', {
        signal: tenantRequestScope.signal,
      }),
    )
  },
)

it('does not resume an expired checkout but still allows cancelling it', async () => {
  vi.mocked(billingApi.getPayments).mockResolvedValue(
    paymentPage([
      { ...pendingPayment, checkoutExpiresAt: '2020-01-01T00:00:00Z' },
    ]),
  )
  renderScreen(<PaymentsScreen />)
  await screen.findByRole('button', { name: 'Скасувати' })
  expect(screen.queryByRole('link', { name: 'Продовжити оплату' })).toBeNull()
})

it('rechecks checkout expiry when following an already rendered payment link', async () => {
  vi.mocked(billingApi.getPayments).mockResolvedValue(paymentPage())
  renderScreen(<PaymentsScreen />)
  const checkout = await screen.findByRole('link', {
    name: 'Продовжити оплату',
  })
  const now = vi
    .spyOn(Date, 'now')
    .mockReturnValue(Date.parse('2100-01-01T00:00:00Z'))
  try {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    checkout.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Строк оплати рахунку минув',
    )
  } finally {
    now.mockRestore()
  }
})

it('does not offer duplicate default checkout for a blocked but still active Mono subscription', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      state: 'blocked',
      canReactivate: true,
    }),
  )
  renderScreen(<SubscriptionScreen />)
  await waitFor(() => expect(billingApi.getPayments).toHaveBeenCalled())
  expect(screen.queryByRole('button', { name: 'Оформити підписку' })).toBeNull()
})

it('keeps the active Mono plan current even when access is blocked', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      state: 'blocked',
      planCode: proPlan.code,
      canReactivate: true,
    }),
  )
  vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])
  renderScreen(<PlansScreen />)
  await screen.findByRole('heading', { name: 'Pro' })
  expect(screen.queryByRole('button', { name: 'Обрати' })).toBeNull()
})

it.each(['apple_iap', 'google_play'] as const)(
  'allows web checkout after a confirmed expired %s trial',
  async (source) => {
    vi.mocked(useCabinet).mockReturnValue(
      cabinet(undefined, {
        ...subscription,
        source,
        manageVia: source === 'apple_iap' ? 'apple' : 'google',
        state: 'blocked',
        planCode: 'trial',
        currentPeriodEnd: null,
        trialEndsAt: '2020-01-01T00:00:00Z',
        canSubscribe: true,
        canReactivate: true,
      }),
    )
    vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])
    renderScreen(<PlansScreen />)
    expect(await screen.findByRole('button', { name: 'Обрати' })).toBeEnabled()
  },
)

it('does not substitute trial dates for an unknown paid-store period end', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...subscription,
      source: 'apple_iap',
      manageVia: 'apple',
      state: 'blocked',
      planCode: 'pro_monthly',
      currentPeriodEnd: null,
      trialEndsAt: '2020-01-01T00:00:00Z',
      canSubscribe: true,
      canReactivate: true,
    }),
  )
  vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])
  renderScreen(<PlansScreen />)
  await screen.findByRole('heading', { name: 'Pro' })
  expect(screen.queryByRole('button', { name: 'Обрати' })).toBeNull()
})

it('renders the subscription in English (UK) with UK dates', () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      nextChargeAt: '2026-08-21T00:00:00Z',
      planName: 'Pro',
    }),
  )
  vi.mocked(billingApi.getPayments).mockResolvedValue(paymentPage())

  renderScreen(
    <LocaleProvider locale="en-GB" syncDocumentLang={false}>
      <SubscriptionScreen />
    </LocaleProvider>,
  )

  expect(
    screen.getByRole('heading', { name: 'Subscription' }),
  ).toBeInTheDocument()
  // Server plan names stay as received.
  expect(screen.getByText('Pro')).toBeVisible()
  expect(screen.getByText('Active')).toBeInTheDocument()
  expect(screen.getByText(/^Next charge/).closest('.rz-kpi')).toHaveTextContent(
    '21/08/2026',
  )
  expect(screen.getByRole('heading', { name: 'Plan limits' })).toBeVisible()
  expect(
    screen.getByRole('button', { name: 'Cancel subscription' }),
  ).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Available now' })).toBeVisible()
  expect(screen.queryByText(/Підписка|Наступне списання/)).toBeNull()
})

it('renders plans in English (UK) and Polish', async () => {
  vi.mocked(billingApi.getPlans).mockResolvedValue([proPlan])

  const { unmount } = renderScreen(
    <LocaleProvider locale="en-GB" syncDocumentLang={false}>
      <PlansScreen />
    </LocaleProvider>,
  )
  expect(await screen.findByText('per month')).toBeInTheDocument()
  expect(screen.getByText('14 days free')).toBeInTheDocument()
  expect(screen.getByRole('columnheader', { name: 'Users' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Choose' })).toBeVisible()
  unmount()

  renderScreen(
    <LocaleProvider locale="pl" syncDocumentLang={false}>
      <PlansScreen />
    </LocaleProvider>,
  )
  expect(await screen.findByText('za miesiąc')).toBeInTheDocument()
  expect(screen.getByText('14 dni za darmo')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Wybierz' })).toBeVisible()
})

it('archive overview keeps the actual plan and replaces an expired countdown with renewal context', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      state: 'blocked',
      currentPeriodEnd: '2026-10-27T10:00:00Z',
      nextChargeAt: '2026-10-27T10:00:00Z',
      canCancel: false,
      canSubscribe: true,
    }),
  )
  renderScreen(<SubscriptionScreen />)
  expect(screen.getByText('Pro')).toBeVisible()
  expect(
    await screen.findByRole('heading', { name: 'Останні списання' }),
  ).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Дані збережено' })).toBeVisible()
  expect(
    screen.getByRole('heading', { name: 'Що доступно зараз' }),
  ).toBeVisible()
  expect(
    screen.queryByText(/до списання|Прострочено на/),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByText(/не списалась|Чому могло не списатись/),
  ).not.toBeInTheDocument()
})

it('archive overview describes an evidenced failed renewal and keeps its amount and currency', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      state: 'blocked',
      currentPeriodEnd: '2026-10-27T10:00:00Z',
      nextChargeAt: null,
      cardBrand: 'MASTERCARD',
      cardLast4: '0044',
      amount: 59,
      canCancel: true,
      canReactivate: true,
    }),
  )
  vi.mocked(billingApi.getPayments).mockResolvedValue({
    items: [
      {
        ...pendingPayment,
        type: 'recurring',
        status: 'failed',
        amount: 59,
        currency: 'USD',
        createdAt: '2026-10-27T10:00:01Z',
        checkoutUrl: null,
      },
    ],
    page: 1,
    pageSize: 4,
    total: 1,
    totalPages: 1,
  })
  renderScreen(<SubscriptionScreen />)
  expect(
    await screen.findByRole('heading', { name: 'Чому могло не списатись' }),
  ).toBeVisible()
  expect(
    screen.getByText(/не списалась — доступ до кабінету закрито/),
  ).toBeVisible()
  expect(
    screen.getByText('Не списано', { selector: '.rz-kpi__label' }),
  ).toBeVisible()
  expect(billingApi.cancel).not.toHaveBeenCalled()
  expect(billingApi.subscribe).not.toHaveBeenCalled()
})

it('archive overview does not blame an old failed payment after a newer successful one', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      state: 'blocked',
      canCancel: false,
      canSubscribe: true,
      currentPeriodEnd: '2026-10-27T10:00:00Z',
      nextChargeAt: null,
    }),
  )
  vi.mocked(billingApi.getPayments).mockResolvedValue({
    items: [
      {
        ...pendingPayment,
        id: 'paid',
        type: 'recurring',
        status: 'success',
        createdAt: '2026-10-27T10:00:02Z',
      },
      {
        ...pendingPayment,
        id: 'failed',
        type: 'recurring',
        status: 'failed',
        createdAt: '2026-10-27T10:00:01Z',
      },
    ],
    page: 1,
    pageSize: 4,
    total: 2,
    totalPages: 1,
  })
  renderScreen(<SubscriptionScreen />)
  await screen.findByRole('heading', { name: 'Останні списання' })
  expect(
    screen.queryByRole('heading', { name: 'Чому могло не списатись' }),
  ).not.toBeInTheDocument()
})

it('archive plans show the catalogue as a table with real API limits and checkout actions', async () => {
  vi.mocked(billingApi.getPlans).mockResolvedValue([
    { ...proPlan, code: 'enterprise_monthly', name: 'Enterprise', amount: 299 },
    proPlan,
  ])
  renderScreen(<PlansScreen />)
  const table = await screen.findByRole('table', { name: 'Тарифи' })
  expect(table).toHaveTextContent('Pro')
  expect(table).toHaveTextContent('∞')
  expect(table).toHaveTextContent('59')
  expect(table).not.toHaveTextContent('Enterprise')
  expect(screen.getAllByRole('button', { name: 'Обрати' })).toHaveLength(1)
  expect(screen.getByRole('button', { name: 'Обрати' })).toBeEnabled()
  expect(
    screen.queryByRole('heading', { name: 'Що входить у кожен тариф' }),
  ).not.toBeInTheDocument()
})

it('archive history failure remains retryable instead of claiming there were no payments', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      state: 'blocked',
      canCancel: false,
      canSubscribe: true,
    }),
  )
  vi.mocked(billingApi.getPayments)
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValueOnce(paymentPage([]))
  const user = userEvent.setup()
  renderScreen(<SubscriptionScreen />)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Не вдалося завантажити списання.',
  )
  expect(screen.queryByText('Платежів ще не було.')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Спробувати ще раз' }))
  expect(await screen.findByText('Платежів ще не було.')).toBeVisible()
  expect(billingApi.getPayments).toHaveBeenCalledTimes(2)
})

it('archive history clears the former tenant rows as soon as the tenant generation changes', async () => {
  const first = cabinet(
    undefined,
    { ...cancellableSubscription, state: 'blocked' },
    4,
  )
  vi.mocked(useCabinet).mockReturnValue(first)
  vi.mocked(billingApi.getPayments).mockResolvedValueOnce(
    paymentPage([{ ...pendingPayment, amount: 143 }]),
  )
  const pending = deferred<ReturnType<typeof paymentPage>>()
  vi.mocked(billingApi.getPayments).mockReturnValueOnce(pending.promise)
  const { rerender } = renderScreen(<SubscriptionScreen />)
  expect(
    await screen.findByRole('table', { name: 'Останні списання' }),
  ).toHaveTextContent('143')
  const second = cabinet(
    undefined,
    { ...cancellableSubscription, state: 'blocked' },
    5,
  )
  if (second.snapshot) second.snapshot.tenantId = 'tenant-2'
  vi.mocked(useCabinet).mockReturnValue(second)
  tenantRequestScope.rotate()
  rerender(inShell(<SubscriptionScreen />))
  expect(
    screen.queryByRole('table', { name: 'Останні списання' }),
  ).not.toBeInTheDocument()
  pending.resolve(paymentPage([]))
  expect(await screen.findByText('Платежів ще не було.')).toBeVisible()
})

it('archive blocked Mono subscription can still stop an existing recurring agreement without checkout', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      state: 'blocked',
      canCancel: true,
      canReactivate: true,
      currentPeriodEnd: '2026-10-27T10:00:00Z',
    }),
  )
  const user = userEvent.setup()
  renderScreen(<SubscriptionScreen />)
  await user.click(screen.getByRole('button', { name: 'Скасувати підписку' }))
  expect(
    screen.getByRole('dialog', { name: 'Скасувати підписку?' }),
  ).toBeVisible()
  expect(billingApi.subscribe).not.toHaveBeenCalled()
  expect(billingApi.cancel).not.toHaveBeenCalled()
})

it('archive expired access retains a link to plans after removing billing tabs', () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(undefined, {
      ...cancellableSubscription,
      state: 'blocked',
      canCancel: false,
      canSubscribe: true,
    }),
  )
  renderScreen(<SubscriptionScreen />)
  expect(screen.getByRole('link', { name: 'Усі тарифи' })).toHaveAttribute(
    'href',
    '/app/koval/settings/billing/plans',
  )
})
