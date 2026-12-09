import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/app'
import type { OrderDetail } from '@/api/orders'
import { useCabinet } from '../CabinetContext'
import { tenantRequestScope } from '../tenant-request-scope'
import { OrdersScreen } from './OrdersScreen'
import type { ShipmentDraft } from '@/api/shipping'
import { saveCurrencyDraft } from '../currency/form-draft'

const orderMocks = vi.hoisted(() => ({
  create: vi.fn(),
  list: vi.fn(),
  getById: vi.fn(),
  confirm: vi.fn(),
  cancel: vi.fn(),
  refund: vi.fn(),
  updateItems: vi.fn(),
  updateNotes: vi.fn(),
  updatePayments: vi.fn(),
  setCustomer: vi.fn(),
}))
const partMocks = vi.hoisted(() => ({
  facets: vi.fn(),
  get: vi.fn(),
  list: vi.fn(),
  search: vi.fn(),
}))
const cashMocks = vi.hoisted(() => ({ list: vi.fn() }))
const integrationMocks = vi.hoisted(() => ({
  list: vi.fn(),
  dispatchPoints: vi.fn(),
  preferences: vi.fn(),
  settlements: vi.fn(),
  divisions: vi.fn(),
}))
const shippingMocks = vi.hoisted(() => ({ get: vi.fn(), saveDraft: vi.fn() }))
const deliveryMocks = vi.hoisted(() => ({
  get: vi.fn(),
  setCustomer: vi.fn(),
  configure: vi.fn(),
}))
const customerMocks = vi.hoisted(() => ({
  list: vi.fn(),
  search: vi.fn(),
  getById: vi.fn(),
  create: vi.fn(),
  activate: vi.fn(),
}))
vi.mock('@/api/integrations', () => ({
  integrationsApi: integrationMocks,
}))
vi.mock('@/api/shipping', () => ({ shippingApi: shippingMocks }))
/**
 * Whether an order ships is Core's answer, asked for every order now. An
 * ordinary one is refused with `order_invalid_status`, which the delivery
 * section reads as "not a delivery order" rather than as a failure.
 */
vi.mock('@/api/delivery', () => ({
  deliveryApi: {
    get: deliveryMocks.get,
    configure: deliveryMocks.configure,
    setCustomer: deliveryMocks.setCustomer,
  },
}))
vi.mock('@/api/orders', () => ({ ordersApi: orderMocks }))
vi.mock('@/api/parts', () => ({ partsApi: partMocks }))
vi.mock('@/api/cash', () => ({ cashApi: cashMocks }))
vi.mock('@/api/customers', async (importOriginal) => ({
  ...(await importOriginal()),
  customersApi: customerMocks,
}))
vi.mock('../CabinetContext', () => ({ useCabinet: vi.fn() }))

const definition = {
  key: 'orders',
  routeSegment: '/orders',
  viewPermission: 'orders.view',
  mutationPermission: 'orders.manage',
  allowedSubscriptionStates: ['active'],
} as never
const cabinet = (
  permissions: string[] = [
    'orders.view',
    'orders.manage',
    'finance.manage',
    'parts.view',
    'customers.view',
    'customers.manage',
  ],
  entitlementState: 'active' | 'cancelled' = 'active',
) =>
  ({
    status: 'ready',
    targetTenant: {
      id: 'tenant-1',
      slug: 'garage',
      accountingCurrency: 'USD',
      currencyLocked: true,
    },
    snapshot: {
      userId: 'user-1',
      tenantId: 'tenant-1',
      generation: 1,
      permissions: new Set(permissions),
      features: new Set(),
      entitlement: { state: entitlementState, usage: {} },
    },
    error: null,
  }) as unknown as ReturnType<typeof useCabinet>

const pickerPart = (id: string) => ({
  id,
  name: `Тестова запчастина ${id}`,
  externalCode: null,
  photos: [],
  quantityTotal: 3,
  quantity: 3,
  quantityReserved: 0,
  quantityAvailable: 3,
  quantitySoldTotal: 0,
  status: 'available',
  car: null,
  order: null,
  oemCode: null,
  unit: 'pcs',
  condition: 'used',
  sourceType: 'car',
  createdAt: '2026-10-06T10:00:00Z',
  isInventoryLocked: false,
  hasDiscrepancy: false,
  thumbnailUrl: null,
})

async function selectPickerPart(
  user: ReturnType<typeof userEvent.setup>,
  id: string,
  available = 3,
) {
  const part = { ...pickerPart(id), quantityAvailable: available }
  partMocks.search.mockResolvedValue({
    items: [part],
    page: 1,
    pageSize: 6,
    total: 1,
    totalPages: 1,
  })
  const search = screen.getByLabelText('Пошук запчастини')
  await user.clear(search)
  await user.type(search, part.name)
  await user.click(
    await screen.findByRole('option', {
      name: `Обрати запчастину ${part.name}`,
    }),
  )
}

/**
 * Picks a part with the same search component used by the new-order form.
 */
async function pickDrawerPart(ids: string[]) {
  partMocks.search.mockResolvedValue({
    items: ids.map(pickerPart),
    page: 1,
    pageSize: 6,
    total: ids.length,
    totalPages: 1,
  })
  const drawer = await screen.findByRole('dialog', { name: 'Додати позицію' })
  await userEvent
    .setup()
    .type(
      within(drawer).getByRole('searchbox', { name: 'Пошук запчастини' }),
      'Тестова',
    )
  const rows = await within(drawer).findAllByRole('option', {
    name: /Тестова запчастина/,
  })
  return { drawer, rows }
}

async function confirmCurrentOrder(user: ReturnType<typeof userEvent.setup>) {
  if (!screen.queryByRole('dialog', { name: /Підтвердити замовлення #/ })) {
    await user.click(
      screen.getByRole('button', { name: 'Підтвердити замовлення' }),
    )
  }
  const dialog = await screen.findByRole('dialog', {
    name: /Підтвердити замовлення #/,
  })
  await user.click(
    within(dialog).getByRole('button', { name: 'Підтвердити замовлення' }),
  )
}

async function openInlineCustomerForm(
  user: ReturnType<typeof userEvent.setup>,
) {
  expect(
    screen.queryByRole('group', { name: 'Новий клієнт' }),
  ).not.toBeInTheDocument()
  await user.click(
    screen.getByRole('button', { name: 'Створити нового клієнта' }),
  )
}

afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.useRealTimers()
})
beforeEach(() => {
  vi.mocked(useCabinet).mockReturnValue(cabinet())
  integrationMocks.list.mockResolvedValue([])
  integrationMocks.dispatchPoints.mockResolvedValue([])
  integrationMocks.preferences.mockResolvedValue({ codCashRegisterId: null })
  shippingMocks.get.mockResolvedValue(null)
  customerMocks.list.mockResolvedValue({
    items: [],
    page: 1,
    pageSize: 6,
    total: 0,
  })
  deliveryMocks.get.mockRejectedValue({
    kind: 'conflict',
    // Core's own casing: the constant in `ErrorCodes` is UPPER_SNAKE.
    code: 'ORDER_INVALID_STATUS',
    message: 'Order is not a delivery order.',
  })
  partMocks.facets.mockResolvedValue({
    statuses: [],
    warehouses: [],
    zones: [],
    conditions: [],
    equipmentTypes: [],
    makes: [],
    models: [],
    generations: [],
    origins: [],
    qualityFlags: [],
    inventoryLocks: [],
    discrepancies: [],
  })
  partMocks.get.mockResolvedValue({ effectiveSalePrice: null })
  customerMocks.getById.mockResolvedValue({
    id: 'customer-1',
    name: 'Ірина',
    phone: null,
    isActive: true,
  })
  cashMocks.list.mockResolvedValue([
    {
      id: 'cash-1',
      name: 'Сейф',
      type: 'safe',
      isActive: true,
      balances: { USD: 0, UAH: 0 },
    },
    {
      id: 'bank-1',
      name: 'ФОП Mono',
      type: 'bank',
      isActive: true,
      balances: { UAH: 0 },
    },
  ])
  orderMocks.getById.mockResolvedValue({
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [],
    totalAmount: 0,
    totalPaid: 0,
    paymentCurrency: 'USD',
    createdAt: '2026-09-21T10:00:00Z',
    createdByName: 'Олена',
  })
  orderMocks.updatePayments.mockImplementation(
    (
      id: string,
      payments: { accountId: string; amount: number; currency: string }[],
    ) =>
      Promise.resolve({
        id,
        number: id === 'order-2' ? 2 : 1,
        status: 'pending',
        customerId: null,
        customerName: null,
        notes: null,
        items: [],
        payments: payments.map((payment, index) => ({
          ...payment,
          id: `payment-${index + 1}`,
          accountName: payment.accountId === 'cash-1' ? 'Сейф' : 'ФОП Mono',
        })),
        history: [],
        totalAmount: 250,
        totalPaid: payments.length === 1 ? (payments[0]?.amount ?? 0) : null,
        paymentCurrency:
          payments.length === 1 ? (payments[0]?.currency ?? null) : null,
        createdAt: '2026-08-28T00:00:00Z',
        createdByName: 'Олена',
      }),
  )
  orderMocks.list.mockResolvedValue({
    items: [],
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 0,
  })
})

it('does not offer delivery after an ordinary order is confirmed', async () => {
  orderMocks.getById.mockResolvedValue({
    id: 'order-1',
    number: 1,
    status: 'confirmed',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [],
    totalAmount: 250,
    totalPaid: 250,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  })

  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  await waitFor(() => expect(deliveryMocks.get).toHaveBeenCalled())
  await waitFor(() => expect(integrationMocks.list).toHaveBeenCalled())
  await act(async () => {
    await Promise.resolve()
  })

  expect(
    screen.queryByRole('button', { name: 'Оформити доставку' }),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole('heading', { name: 'Доставка' }),
  ).not.toBeInTheDocument()
})

it('keeps an ordinary order out of delivery mode until Nova Poshta is connected', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(['orders.view', 'orders.manage', 'team.manage', 'finance.manage']),
  )
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  const entry = await screen.findByRole('region', {
    name: 'Доставка Новою поштою',
  })
  expect(
    within(entry).getByRole('link', { name: 'Підключити' }),
  ).toHaveAttribute('href', '/app/garage/settings/integrations')
  expect(screen.queryByRole('button', { name: 'Оформити доставку' })).toBeNull()
  expect(screen.queryByRole('tablist')).toBeNull()
  expect(
    screen.queryByRole('region', { name: 'Стан оплати та доставки' }),
  ).toBeNull()
  expect(screen.getByRole('region', { name: 'Клієнт' })).toBeVisible()
  expect(screen.getByRole('region', { name: 'Нотатки' })).toBeVisible()
})

it('prevents a duplicate canonical create while the first request is pending', async () => {
  let resolve!: (value: { id: string }) => void
  orderMocks.create.mockReturnValue(
    new Promise((done) => {
      resolve = done
    }),
  )
  const user = userEvent.setup()
  render(
    <MemoryRouter
      initialEntries={['/app/garage/orders/new?customerId=customer-1']}
    >
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await selectPickerPart(user, 'part-1')
  fireEvent.change(screen.getByLabelText(/^Кількість /), {
    target: { value: '1' },
  })
  await user.type(screen.getByLabelText(/^Ціна за одиницю /), '250')
  await user.click(screen.getByRole('button', { name: /^Підтвердити ціну:/ }))
  const submit = screen.getByRole('button', { name: 'Створити замовлення' })
  await user.click(submit)
  await user.click(submit)

  expect(orderMocks.create).toHaveBeenCalledOnce()
  expect(submit).toBeDisabled()
  resolve({ id: 'order-1' })
})

it('opens canonical creation in a side drawer and preselects the linked customer', async () => {
  customerMocks.getById.mockResolvedValue({
    id: 'customer-1',
    name: 'Ірина Коваль',
    phone: '+380501112233',
    isActive: true,
  })

  render(
    <MemoryRouter
      initialEntries={['/app/garage/orders/new?customerId=customer-1']}
    >
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  const drawer = await screen.findByRole('dialog', {
    name: 'Нове замовлення',
  })
  expect(screen.getByText('Замовлення', { selector: 'h1' })).toBeVisible()
  expect(drawer).toHaveClass('rz-sheet')
  expect(drawer).toHaveClass('rz-sheet')
  expect(
    within(drawer).getByRole('button', { name: 'Створити замовлення' }),
  ).toHaveAttribute('form', 'order-create-form')
  expect(
    await screen.findByRole('button', { name: 'Змінити клієнта' }),
  ).toHaveTextContent('Ірина Коваль')
  expect(screen.queryByText('Клієнта обрано')).toBeNull()
  expect(screen.queryByRole('searchbox', { name: 'Пошук клієнта' })).toBeNull()
  expect(
    screen.queryByRole('group', { name: 'Новий клієнт' }),
  ).not.toBeInTheDocument()
  expect(customerMocks.getById).toHaveBeenCalledWith(
    'customer-1',
    expect.objectContaining({ signal: expect.any(AbortSignal) as AbortSignal }),
  )
})

it('opens the created order inside the orders route', async () => {
  orderMocks.create.mockResolvedValue({ id: 'order-1' })
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant/orders/new',
        element: <OrdersScreen definition={definition} />,
      },
      {
        path: '/app/:tenant/orders/:orderId',
        element: <p>Картка замовлення</p>,
      },
    ],
    { initialEntries: ['/app/garage/orders/new'] },
  )
  const user = userEvent.setup()
  render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
  )

  await selectPickerPart(user, 'part-1')
  fireEvent.change(screen.getByLabelText(/^Кількість /), {
    target: { value: '1' },
  })
  await user.type(screen.getByLabelText(/^Ціна за одиницю /), '250')
  await user.click(screen.getByRole('button', { name: /^Підтвердити ціну:/ }))
  await user.click(screen.getByRole('button', { name: 'Створити замовлення' }))

  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/app/garage/orders/order-1'),
  )
  expect(screen.getByText('Замовлення створено.')).toBeVisible()
})

it.each(['parts.view', 'customers.view'])(
  'blocks canonical creation when %s is revoked after render',
  async (permission) => {
    const access = cabinet()
    vi.mocked(useCabinet).mockReturnValue(access)
    orderMocks.create.mockResolvedValue({ id: 'order-1' })
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/app/garage/orders/new']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )

    await selectPickerPart(user, 'part-1')
    fireEvent.change(screen.getByLabelText(/^Кількість /), {
      target: { value: '1' },
    })
    await user.type(screen.getByLabelText(/^Ціна за одиницю /), '250')
    await user.click(screen.getByRole('button', { name: /^Підтвердити ціну:/ }))
    ;(access.snapshot!.permissions as Set<string>).delete(permission)
    await user.click(
      screen.getByRole('button', { name: 'Створити замовлення' }),
    )

    expect(orderMocks.create).not.toHaveBeenCalled()
  },
)

it('blocks add-item replacement when parts.view is revoked after render', async () => {
  const access = cabinet()
  vi.mocked(useCabinet).mockReturnValue(access)
  orderMocks.getById.mockResolvedValue({
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [
      {
        id: 'item-1',
        partId: 'part-1',
        partName: 'Ліхтар',
        quantity: 1,
        unitPrice: 100,
        totalPrice: 100,
      },
    ],
    payments: [],
    history: [],
    totalAmount: 100,
    totalPaid: 0,
    paymentCurrency: null,
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  })
  orderMocks.updateItems.mockResolvedValue({ id: 'order-1' })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1/items/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  const { drawer, rows } = await pickDrawerPart(['part-2'])
  await user.click(rows[0]!)
  await user.type(within(drawer).getByLabelText('Ціна за шт'), '75')
  const submit = within(drawer).getByRole('button', {
    name: 'Додати в замовлення',
  })
  await waitFor(() => expect(submit).toBeEnabled())
  ;(access.snapshot!.permissions as Set<string>).delete('parts.view')
  await user.click(submit)

  expect(orderMocks.updateItems).not.toHaveBeenCalled()
})

it.each([
  ['parts.view', ['orders.view', 'orders.manage', 'customers.view']],
  ['customers.view', ['orders.view', 'orders.manage', 'parts.view']],
])('blocks canonical creation without %s', (_, permissions) => {
  vi.mocked(useCabinet).mockReturnValue(cabinet(permissions))

  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  expect(screen.getByRole('alert')).toHaveTextContent(
    'Потрібен доступ до запчастин і клієнтів.',
  )
  expect(
    screen.queryByRole('button', { name: 'Створити замовлення' }),
  ).not.toBeInTheDocument()
})

it('creates a customer inline before canonical order creation', async () => {
  customerMocks.create.mockResolvedValue({
    customer: { id: 'customer-new', name: 'Нова Ірина' },
  })
  orderMocks.create.mockResolvedValue({ id: 'order-1' })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await openInlineCustomerForm(user)
  await user.type(screen.getByLabelText('Ім’я нового клієнта'), 'Нова Ірина')
  const phone = screen.getByLabelText('Телефон нового клієнта')
  expect(phone).toHaveValue('+380')
  await user.type(phone, '501112233555')
  expect(phone).toHaveValue('+380501112233')
  await user.click(screen.getByRole('button', { name: 'Створити клієнта' }))
  await selectPickerPart(user, 'part-1')
  fireEvent.change(screen.getByLabelText(/^Кількість /), {
    target: { value: '1' },
  })
  await user.type(screen.getByLabelText(/^Ціна за одиницю /), '250')
  await user.click(screen.getByRole('button', { name: /^Підтвердити ціну:/ }))
  await user.click(screen.getByRole('button', { name: 'Створити замовлення' }))

  expect(customerMocks.create).toHaveBeenCalledWith(
    {
      name: 'Нова Ірина',
      phone: '+380501112233',
      notes: null,
    },
    { signal: tenantRequestScope.signal },
  )
  expect(orderMocks.create).toHaveBeenCalledWith(
    expect.objectContaining({ customerId: 'customer-new' }),
  )
})

it('clears the inline customer draft when creation is cancelled', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await openInlineCustomerForm(user)
  await user.type(screen.getByLabelText('Ім’я нового клієнта'), 'Чернетка')
  await user.type(screen.getByLabelText('Телефон нового клієнта'), '501112233')
  const form = screen.getByRole('group', { name: 'Новий клієнт' })
  await user.click(within(form).getByRole('button', { name: 'Скасувати' }))

  await openInlineCustomerForm(user)
  expect(screen.getByLabelText('Ім’я нового клієнта')).toHaveValue('')
  expect(screen.getByLabelText('Телефон нового клієнта')).toHaveValue('+380')
})

it.each([
  [
    'customers.manage',
    cabinet(['orders.view', 'orders.manage', 'parts.view', 'customers.view']),
  ],
  ['an active subscription', cabinet(undefined, 'cancelled')],
])('hides inline customer creation without %s', (_, access) => {
  vi.mocked(useCabinet).mockReturnValue(access)

  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  expect(screen.getByLabelText('Пошук клієнта')).toBeVisible()
  expect(
    screen.queryByRole('group', { name: 'Новий клієнт' }),
  ).not.toBeInTheDocument()
  expect(customerMocks.create).not.toHaveBeenCalled()
})

it('hides stale customer results as soon as the order search changes', async () => {
  customerMocks.search
    .mockResolvedValueOnce([
      {
        id: 'customer-old',
        name: 'Старий результат',
        phone: null,
        ordersCount: 1,
      },
    ])
    .mockReturnValueOnce(new Promise(() => undefined))
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  const search = screen.getByLabelText('Пошук клієнта')
  await user.type(search, 'а')
  expect(await screen.findByText('Старий результат')).toBeVisible()

  await user.type(search, 'б')
  expect(screen.queryByText('Старий результат')).not.toBeInTheDocument()
  await waitFor(() => expect(customerMocks.search).toHaveBeenCalledTimes(2))
})

it.each(['orders.manage', 'customers.view', 'customers.manage'])(
  'blocks inline customer creation when %s is revoked after render',
  async (permission) => {
    const access = cabinet()
    vi.mocked(useCabinet).mockReturnValue(access)
    customerMocks.create.mockResolvedValue({
      customer: { id: 'customer-new', name: 'Нова Ірина' },
    })
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/app/garage/orders/new']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )

    await openInlineCustomerForm(user)
    await user.type(screen.getByLabelText('Ім’я нового клієнта'), 'Нова Ірина')
    ;(access.snapshot!.permissions as Set<string>).delete(permission)
    await user.click(screen.getByRole('button', { name: 'Створити клієнта' }))

    expect(customerMocks.create).not.toHaveBeenCalled()
  },
)

it('reuses an active duplicate-phone customer in the pending order', async () => {
  customerMocks.create.mockRejectedValue({
    response: {
      status: 409,
      data: {
        error: {
          code: 'CUSTOMER_PHONE_EXISTS',
          customerId: 'customer-existing',
          customerName: 'Ірина',
          isActive: true,
          message: 'A customer with this phone already exists.',
        },
      },
    },
  })
  orderMocks.create.mockResolvedValue({ id: 'order-1' })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await openInlineCustomerForm(user)
  await user.type(screen.getByLabelText('Ім’я нового клієнта'), 'Нова Ірина')
  await user.type(
    screen.getByLabelText('Телефон нового клієнта'),
    '+380501112233',
  )
  await user.click(screen.getByRole('button', { name: 'Створити клієнта' }))
  expect(
    await screen.findByText('Клієнт із таким номером телефону вже існує.'),
  ).toBeVisible()
  expect(
    screen.queryByText('A customer with this phone already exists.'),
  ).not.toBeInTheDocument()
  await user.click(
    await screen.findByRole('button', { name: 'Використати клієнта Ірина' }),
  )
  await selectPickerPart(user, 'part-1')
  fireEvent.change(screen.getByLabelText(/^Кількість /), {
    target: { value: '1' },
  })
  await user.type(screen.getByLabelText(/^Ціна за одиницю /), '250')
  await user.click(screen.getByRole('button', { name: /^Підтвердити ціну:/ }))
  await user.click(screen.getByRole('button', { name: 'Створити замовлення' }))

  expect(orderMocks.create).toHaveBeenCalledWith(
    expect.objectContaining({ customerId: 'customer-existing' }),
  )
})

it('reactivates an inactive duplicate-phone customer before selecting it', async () => {
  customerMocks.create.mockRejectedValue({
    response: {
      status: 409,
      data: {
        error: {
          code: 'CUSTOMER_PHONE_EXISTS',
          customerId: 'customer-inactive',
          customerName: 'Олена',
          isActive: false,
          message: 'Телефон уже використовується',
        },
      },
    },
  })
  customerMocks.activate.mockResolvedValue({
    id: 'customer-inactive',
    name: 'Олена',
  })
  orderMocks.create.mockResolvedValue({ id: 'order-1' })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await openInlineCustomerForm(user)
  await user.type(screen.getByLabelText('Ім’я нового клієнта'), 'Нова Олена')
  await user.type(
    screen.getByLabelText('Телефон нового клієнта'),
    '+380501112233',
  )
  await user.click(screen.getByRole('button', { name: 'Створити клієнта' }))
  await user.click(
    await screen.findByRole('button', { name: 'Активувати Олена' }),
  )
  await selectPickerPart(user, 'part-1')
  fireEvent.change(screen.getByLabelText(/^Кількість /), {
    target: { value: '1' },
  })
  await user.type(screen.getByLabelText(/^Ціна за одиницю /), '250')
  await user.click(screen.getByRole('button', { name: /^Підтвердити ціну:/ }))
  await user.click(screen.getByRole('button', { name: 'Створити замовлення' }))

  expect(customerMocks.activate).toHaveBeenCalledWith('customer-inactive', {
    signal: tenantRequestScope.signal,
  })
  expect(orderMocks.create).toHaveBeenCalledWith(
    expect.objectContaining({ customerId: 'customer-inactive' }),
  )
})

it('blocks duplicate-customer reactivation when customers.view is revoked after render', async () => {
  const access = cabinet()
  vi.mocked(useCabinet).mockReturnValue(access)
  customerMocks.create.mockRejectedValue({
    response: {
      status: 409,
      data: {
        error: {
          code: 'CUSTOMER_PHONE_EXISTS',
          customerId: 'customer-inactive',
          customerName: 'Олена',
          isActive: false,
          message: 'Телефон уже використовується',
        },
      },
    },
  })
  customerMocks.activate.mockResolvedValue({
    id: 'customer-inactive',
    name: 'Олена',
  })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await openInlineCustomerForm(user)
  await user.type(screen.getByLabelText('Ім’я нового клієнта'), 'Нова Олена')
  await user.click(screen.getByRole('button', { name: 'Створити клієнта' }))
  const activate = await screen.findByRole('button', {
    name: 'Активувати Олена',
  })
  ;(access.snapshot!.permissions as Set<string>).delete('customers.view')
  await user.click(activate)

  expect(customerMocks.activate).not.toHaveBeenCalled()
})

it.each([
  ['parts.view', ['orders.view', 'orders.manage', 'customers.view']],
  ['customers.view', ['orders.view', 'orders.manage', 'parts.view']],
])('hides the directory create action without %s', async (_, permissions) => {
  vi.mocked(useCabinet).mockReturnValue(cabinet(permissions))

  render(
    <MemoryRouter initialEntries={['/app/garage/orders']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення' })
  expect(
    screen.queryByRole('link', { name: 'Нове замовлення' }),
  ).not.toBeInTheDocument()
})

it('uses the reusable customer and part searches to populate a canonical order', async () => {
  partMocks.search.mockResolvedValue({
    items: [
      {
        id: 'part-1',
        name: 'Ліхтар',
        photos: [],
        quantity: 3,
        quantityReserved: 0,
        quantityAvailable: 3,
        quantitySoldTotal: 0,
        status: 'available',
        car: null,
        oemCode: null,
        unit: 'pcs',
        condition: 'used',
        sourceType: 'car',
        createdAt: '2026-10-06T10:00:00Z',
        isInventoryLocked: false,
        hasDiscrepancy: false,
        thumbnailUrl: null,
      },
    ],
    page: 1,
    pageSize: 10,
    total: 1,
    totalPages: 1,
  })
  customerMocks.search.mockResolvedValue([
    {
      id: 'customer-1',
      name: 'Ірина',
      phone: null,
      ordersCount: 0,
    },
  ])
  orderMocks.create.mockResolvedValue({ id: 'order-1' })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await user.type(screen.getByLabelText('Пошук запчастини'), 'Ліхтар')
  await user.click(
    await screen.findByRole('option', { name: 'Обрати запчастину Ліхтар' }),
  )
  expect(
    screen.queryByRole('option', { name: 'Обрати запчастину Ліхтар' }),
  ).toBeNull()
  await user.type(screen.getByLabelText('Пошук клієнта'), 'Ірина')
  await user.click(
    await screen.findByRole('option', { name: 'Обрати клієнта Ірина' }),
  )
  expect(
    screen.getByRole('status', { name: 'Клієнта обрано' }),
  ).toHaveTextContent('Ірина')
  expect(screen.queryByRole('searchbox', { name: 'Пошук клієнта' })).toBeNull()
  expect(
    screen.queryByRole('option', { name: 'Обрати клієнта Ірина' }),
  ).toBeNull()
  expect(screen.getByRole('button', { name: 'Менше' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Більше' })).toBeEnabled()
  // Money keeps the mono numeric style; shared decimal controls align it left.
  expect(screen.getByLabelText(/^Ціна за одиницю /)).toHaveClass(
    'rz-input--num',
  )
  fireEvent.change(screen.getByLabelText(/^Кількість /), {
    target: { value: '1' },
  })
  await user.type(screen.getByLabelText(/^Ціна за одиницю /), '250')
  await user.click(screen.getByRole('button', { name: /^Підтвердити ціну:/ }))
  await user.click(screen.getByRole('button', { name: 'Створити замовлення' }))

  expect(partMocks.search).toHaveBeenCalledWith(
    expect.objectContaining({ query: 'Ліхтар', page: 1, pageSize: 6 }),
    expect.objectContaining({}),
  )
  expect(customerMocks.search).toHaveBeenCalledWith('Ірина', expect.any(Object))
  expect(orderMocks.create).toHaveBeenCalledWith({
    customerId: 'customer-1',
    notes: null,
    items: [{ partId: 'part-1', quantity: 1, unitPrice: 250 }],
  })
})

it.each([false, true])(
  'keeps the committed customer during replacement search and clears it only explicitly: %s',
  async (clear) => {
    customerMocks.search.mockResolvedValue([
      { id: 'customer-1', name: 'Борис', phone: null, ordersCount: 0 },
    ])
    orderMocks.create.mockResolvedValue({ id: 'order-1' })
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/app/garage/orders/new']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )
    await addDraftOrderPart(user, 'part-1', 1, 50)
    await user.type(
      screen.getByRole('searchbox', { name: 'Пошук клієнта' }),
      'Борис',
    )
    await user.click(
      await screen.findByRole('option', { name: 'Обрати клієнта Борис' }),
    )
    await user.click(screen.getByRole('button', { name: 'Змінити клієнта' }))
    await user.type(
      screen.getByRole('searchbox', { name: 'Ім’я або телефон' }),
      'Олена',
    )
    expect(
      screen.getByRole('status', { name: 'Клієнта обрано' }),
    ).toHaveTextContent('Борис')
    if (clear)
      await user.click(
        screen.getByRole('button', { name: 'Прибрати клієнта Борис' }),
      )
    await user.click(
      screen.getByRole('button', { name: 'Створити замовлення' }),
    )
    expect(orderMocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ customerId: clear ? null : 'customer-1' }),
    )
  },
)

it('shows the approved empty order layout without an empty item editor or QR caption', () => {
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  expect(
    screen.getByRole('searchbox', { name: 'Пошук запчастини' }),
  ).toBeVisible()
  expect(screen.queryByLabelText(/^Кількість /)).toBeNull()
  expect(screen.queryByLabelText(/^Ціна за одиницю /)).toBeNull()
  expect(screen.queryByRole('list', { name: 'Позиції замовлення' })).toBeNull()
  expect(screen.queryByText('Лише наявні запчастини')).toBeNull()
  expect(
    screen.getByText(
      'Позицій ще немає. Знайдіть запчастину за назвою чи артикулом.',
    ),
  ).toBeVisible()
  expect(screen.queryByText('Можна шукати за QR-кодом стікера')).toBeNull()
  expect(
    screen.getByRole('region', { name: 'Підсумок замовлення' }),
  ).toHaveTextContent('0,00 USD')
  expect(screen.queryByRole('button', { name: 'Додати ще деталь' })).toBeNull()
  expect(
    screen.queryByText(
      'Оберіть запчастину, вкажіть кількість і ціну, а потім додайте її до замовлення.',
    ),
  ).toBeNull()
  expect(
    screen.getByRole('button', { name: 'Створити замовлення' }),
  ).toBeDisabled()
})

it.each([0, 1, 3])(
  'keeps inline quantity within %s available units',
  async (available) => {
    orderMocks.create.mockResolvedValue({ id: 'order-1' })
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/app/garage/orders/new']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )
    if (!available) {
      partMocks.search.mockResolvedValue({
        items: [{ ...pickerPart('part-1'), quantityAvailable: 0 }],
        page: 1,
        pageSize: 6,
        total: 1,
        totalPages: 1,
      })
      await user.type(
        screen.getByRole('searchbox', { name: 'Пошук запчастини' }),
        'Тест',
      )
      expect(await screen.findByText('Нічого не знайдено')).toBeVisible()
      expect(screen.queryByLabelText(/^Кількість /)).toBeNull()
      expect(
        screen.getByRole('button', { name: 'Створити замовлення' }),
      ).toBeDisabled()
      return
    }
    await selectPickerPart(user, 'part-1', available)
    const quantity = screen.getByLabelText(/^Кількість /)
    expect(quantity).toHaveValue('1')
    expect(screen.getByRole('button', { name: 'Менше' })).toBeDisabled()
    fireEvent.change(quantity, { target: { value: '999' } })
    expect(quantity).toHaveValue(String(available))
    expect(screen.getByRole('button', { name: 'Більше' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/^Ціна за одиницю /), {
      target: { value: '10' },
    })
    await user.click(screen.getByRole('button', { name: /^Підтвердити ціну:/ }))
    await user.click(
      screen.getByRole('button', { name: 'Створити замовлення' }),
    )
    expect(orderMocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [{ partId: 'part-1', quantity: available, unitPrice: 10 }],
      }),
    )
  },
)

async function addDraftOrderPart(
  user: ReturnType<typeof userEvent.setup>,
  id: string,
  quantity: number,
  price: number,
) {
  await selectPickerPart(user, id)
  fireEvent.change(
    screen.getByLabelText(`Кількість Тестова запчастина ${id}`),
    { target: { value: String(quantity) } },
  )
  fireEvent.change(
    screen.getByLabelText(`Ціна за одиницю Тестова запчастина ${id}`),
    { target: { value: String(price) } },
  )
  await user.click(
    screen.getByRole('button', {
      name: `Підтвердити ціну: Тестова запчастина ${id}`,
    }),
  )
}

it('keeps search above compact cards and confirms or cancels price edits', async () => {
  orderMocks.create.mockResolvedValue({ id: 'order-1' })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  await addDraftOrderPart(user, 'part-1', 2, 50)
  const search = screen.getByRole('searchbox', { name: 'Пошук запчастини' })
  const list = screen.getByRole('list', { name: 'Позиції замовлення' })
  expect(
    search.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Додати ще деталь' })).toBeNull()
  expect(screen.queryByLabelText(/^Ціна за одиницю /)).toBeNull()
  await addDraftOrderPart(user, 'part-2', 1, 75)
  const quantity = screen.getByLabelText('Кількість Тестова запчастина part-1')
  const row = quantity.closest('li')!
  const name = within(row).getByText('Тестова запчастина part-1')
  expect(row).toContainElement(name)
  expect(within(row).queryByText('Сума')).toBeNull()
  const edit = () =>
    screen.getByRole('button', {
      name: 'Редагувати ціну: Тестова запчастина part-1',
    })
  await user.click(edit())
  let price = screen.getByLabelText('Ціна за одиницю Тестова запчастина part-1')
  expect(price).toHaveFocus()
  expect(
    within(row).queryByRole('button', {
      name: 'Прибрати Тестова запчастина part-1',
    }),
  ).toBeNull()
  const cancel = () =>
    within(row).getByRole('button', {
      name: 'Скасувати зміну ціни: Тестова запчастина part-1',
    })
  fireEvent.change(price, { target: { value: '999' } })
  await user.click(cancel())
  expect(within(row).getByText('100,00 USD')).toBeVisible()
  expect(within(row).getByText('2 × 50,00 USD')).toBeVisible()
  expect(
    within(row).getByRole('button', {
      name: 'Прибрати Тестова запчастина part-1',
    }),
  ).toBeVisible()
  await user.click(edit())
  price = screen.getByLabelText('Ціна за одиницю Тестова запчастина part-1')
  fireEvent.change(price, { target: { value: '999' } })
  expect(
    screen.getByRole('button', { name: 'Створити замовлення' }),
  ).toBeDisabled()
  fireEvent.submit(price.closest('form')!)
  expect(orderMocks.create).not.toHaveBeenCalled()
  cancel().focus()
  await user.keyboard('{Escape}')
  expect(screen.getByRole('dialog', { name: 'Нове замовлення' })).toBeVisible()
  expect(edit()).toHaveFocus()
  expect(within(row).getByText('100,00 USD')).toBeVisible()
  expect(within(row).getByText('2 × 50,00 USD')).toBeVisible()
  await user.click(edit())
  price = screen.getByLabelText('Ціна за одиницю Тестова запчастина part-1')
  fireEvent.change(quantity, { target: { value: '3' } })
  fireEvent.change(price, { target: { value: '60.5' } })
  await user.keyboard('{Enter}')
  expect(
    screen.queryByLabelText('Ціна за одиницю Тестова запчастина part-1'),
  ).toBeNull()
  expect(within(list).getAllByRole('listitem')).toHaveLength(2)
  expect(
    screen.getByRole('region', { name: 'Підсумок замовлення' }),
  ).toHaveTextContent('256,50 USD')
  expect(within(row).getByText('181,50 USD')).toBeVisible()
  expect(within(row).getByText('3 × 60,50 USD')).toBeVisible()
  expect(screen.getByText('Позиції · 4 шт')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Створити замовлення' }))
  expect(orderMocks.create).toHaveBeenCalledWith({
    customerId: null,
    notes: null,
    items: [
      { partId: 'part-1', quantity: 3, unitPrice: 60.5 },
      { partId: 'part-2', quantity: 1, unitPrice: 75 },
    ],
  })
})

it('marks an already added part unavailable in the next search instead of duplicating it', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  await addDraftOrderPart(user, 'part-1', 2, 50)
  await user.type(
    screen.getByRole('searchbox', { name: 'Пошук запчастини' }),
    'Тест',
  )
  expect(
    await screen.findByRole('option', {
      name: 'Обрати запчастину Тестова запчастина part-1',
    }),
  ).toBeDisabled()
  expect(
    within(
      screen.getByRole('list', { name: 'Позиції замовлення' }),
    ).getAllByRole('listitem'),
  ).toHaveLength(1)
  expect(
    screen.getByLabelText('Кількість Тестова запчастина part-1'),
  ).toHaveValue('2')
})

it.each(['', '-1', 'abc', '1.001'])(
  'prevents creating an order with an invalid inline price %s',
  async (price) => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/app/garage/orders/new']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )
    await selectPickerPart(user, 'part-1')
    const input = screen.getByLabelText(/^Ціна за одиницю /)
    fireEvent.change(input, { target: { value: price } })
    expect(
      screen.getByRole('button', { name: 'Створити замовлення' }),
    ).toBeDisabled()
    fireEvent.submit(input.closest('form')!)
    expect(orderMocks.create).not.toHaveBeenCalled()
  },
)

it('returns to the empty search after removing the last card', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  await addDraftOrderPart(user, 'part-1', 2, 50)
  await user.click(
    screen.getByRole('button', { name: 'Прибрати Тестова запчастина part-1' }),
  )
  expect(screen.queryByRole('list', { name: 'Позиції замовлення' })).toBeNull()
  expect(screen.queryByLabelText(/^Кількість /)).toBeNull()
  expect(
    screen.getByRole('searchbox', { name: 'Пошук запчастини' }),
  ).toHaveValue('')
  expect(
    screen.getByRole('searchbox', { name: 'Пошук запчастини' }),
  ).toHaveFocus()
  expect(
    screen.getByRole('button', { name: 'Створити замовлення' }),
  ).toBeDisabled()
})

it('restores older currency drafts into an editable card without losing unfinished changes', async () => {
  const part = { ...pickerPart('part-1'), effectiveSalePrice: 50 }
  saveCurrencyDraft('order-form:new', '/app/garage', {
    partId: part.id,
    partQuery: part.name,
    customerId: '',
    customerQuery: '',
    selectedCustomerName: '',
    quantity: '1',
    unitPrice: '60',
    notes: '',
    draftItems: [{ part, quantity: 2, unitPrice: 50 }],
    selectedPartDraft: part,
    editingPartId: part.id,
  })
  orderMocks.create.mockResolvedValue({ id: 'order-1' })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/new?draft=1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  expect(screen.getByLabelText(/^Кількість /)).toHaveValue('1')
  expect(screen.queryByLabelText(/^Ціна за одиницю /)).toBeNull()
  expect(
    screen.getByRole('button', { name: /^Редагувати ціну:/ }),
  ).toBeVisible()
  expect(
    screen.getByRole('searchbox', { name: 'Пошук запчастини' }),
  ).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Створити замовлення' }))
  expect(orderMocks.create).toHaveBeenCalledWith(
    expect.objectContaining({
      items: [{ partId: 'part-1', quantity: 1, unitPrice: 60 }],
    }),
  )
})

it('appends an item to the full Core item list when the replacement endpoint is used', async () => {
  const order = {
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    payments: [],
    history: [],
    totalAmount: 250,
    totalPaid: 0,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
    items: [
      {
        id: 'item-1',
        partId: 'part-1',
        partName: 'Ліхтар',
        quantity: 1,
        unitPrice: 100,
        totalPrice: 100,
      },
      {
        id: 'item-2',
        partId: 'part-2',
        partName: 'Двері',
        quantity: 1,
        unitPrice: 150,
        totalPrice: 150,
      },
    ],
  }
  orderMocks.getById.mockResolvedValue(order)
  orderMocks.updateItems.mockResolvedValue(order)
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1/items/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  const { drawer, rows } = await pickDrawerPart(['part-3'])
  await user.click(rows[0]!)
  await user.click(within(drawer).getByRole('button', { name: 'Більше' }))
  await user.type(within(drawer).getByLabelText('Ціна за шт'), '75')
  await user.click(
    within(drawer).getByRole('button', { name: 'Додати в замовлення' }),
  )

  expect(orderMocks.updateItems).toHaveBeenCalledWith('order-1', [
    { partId: 'part-1', quantity: 1, unitPrice: 100 },
    { partId: 'part-2', quantity: 1, unitPrice: 150 },
    { partId: 'part-3', quantity: 2, unitPrice: 75 },
  ])
})

it('offers no add-item drawer until the order it belongs to has loaded', async () => {
  let resolveOrder!: (value: unknown) => void
  orderMocks.getById.mockReturnValue(
    new Promise((resolve) => {
      resolveOrder = resolve
    }),
  )
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1/items/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  // The drawer sits on the order card, so there is nothing to submit from
  // until the card itself knows what the order already holds.
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent(
    'Завантажуємо замовлення…',
  )

  resolveOrder({
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [],
    totalAmount: 0,
    totalPaid: 0,
    paymentCurrency: null,
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  })

  expect(
    await screen.findByRole('dialog', { name: 'Додати позицію' }),
  ).toBeVisible()
})

it('shows the order error instead of an add-item drawer when loading fails', async () => {
  orderMocks.getById.mockRejectedValue(new Error('network'))
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1/items/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  expect(
    await screen.findByText('Не вдалося завантажити замовлення'),
  ).toBeVisible()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(orderMocks.updateItems).not.toHaveBeenCalled()
})

it('refuses to add a part the order already holds', async () => {
  const order = {
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [
      {
        id: 'item-1',
        partId: 'part-1',
        partName: 'Тестова запчастина part-1',
        quantity: 1,
        unitPrice: 100,
        totalPrice: 100,
      },
    ],
    payments: [],
    history: [],
    totalAmount: 100,
    totalPaid: 0,
    paymentCurrency: null,
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  }
  orderMocks.getById.mockResolvedValue(order)
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1/items/new']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  const { drawer, rows } = await pickDrawerPart(['part-1', 'part-2'])
  // A line already on the order says so and cannot be picked again; its
  // quantity is changed through «Редагувати позиції» instead.
  expect(rows[0]).toBeDisabled()
  expect(within(drawer).getByText('у замовленні')).toBeVisible()
  await user.click(rows[0]!)
  expect(within(drawer).queryByText('Вибрано')).not.toBeInTheDocument()

  await user.click(rows[1]!)
  expect(within(drawer).getByText('Вибрано')).toBeVisible()
})

it('persists a payment before confirming a pending order separately', async () => {
  const generatedId = '00000000-0000-4000-8000-000000000001'
  vi.spyOn(globalThis.crypto, 'randomUUID').mockReturnValue(generatedId)
  const order = {
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [],
    totalAmount: 250,
    totalPaid: 0,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  }
  orderMocks.getById.mockResolvedValue(order)
  orderMocks.updatePayments.mockImplementation(
    (
      _id: string,
      payments: { accountId: string; amount: number; currency: string }[],
    ) => {
      const savedOrder = {
        ...order,
        payments: payments.map((payment, index) => ({
          ...payment,
          id: `payment-${index + 1}`,
          accountName: 'Сейф',
        })),
      }
      orderMocks.getById.mockResolvedValue(savedOrder)
      return Promise.resolve(savedOrder)
    },
  )
  orderMocks.confirm.mockResolvedValue(order)
  const user = userEvent.setup()
  const view = render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>
    </ToastProvider>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  await user.click(screen.getByRole('button', { name: 'Додати платіж' }))
  const dialog = await screen.findByRole('dialog', {
    name: 'Додати платіж',
  })
  expect(cashMocks.list).toHaveBeenCalledWith(true, expect.any(Object))
  await user.click(within(dialog).getByRole('radio', { name: /Сейф.*USD/ }))
  await user.click(
    within(dialog).getByRole('button', { name: 'USD (Долар США)' }),
  )
  await user.clear(within(dialog).getByLabelText('Сума'))
  await user.type(within(dialog).getByLabelText('Сума'), '250')
  await user.click(
    within(dialog).getByRole('button', { name: 'Записати оплату' }),
  )

  expect(orderMocks.updatePayments).toHaveBeenCalledWith(
    'order-1',
    [{ accountId: 'cash-1', amount: 250, currency: 'USD' }],
    {
      idempotencyKey: expect.stringMatching(/^order-payments-/) as string,
    },
  )
  expect(orderMocks.confirm).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByText('Оплату записано.')).toBeVisible()
  const payments = screen.getByRole('list', { name: 'Платежі замовлення' })
  expect(within(payments).getByText('Сейф · USD')).toBeVisible()
  expect(within(payments).getByText('250,00 USD')).toBeVisible()

  view.unmount()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: 'Замовлення #1' })
  const persistedPayments = screen.getByRole('list', {
    name: 'Платежі замовлення',
  })
  expect(within(persistedPayments).getByText('Сейф · USD')).toBeVisible()
  expect(within(persistedPayments).getByText('250,00 USD')).toBeVisible()

  await confirmCurrentOrder(user)

  expect(orderMocks.confirm).toHaveBeenCalledWith(
    'order-1',
    { payments: [{ accountId: 'cash-1', amount: 250, currency: 'USD' }] },
    { idempotencyKey: `order-confirm-${generatedId}` },
  )
})

it('reuses a confirmation key after an ambiguous failure and rotates it when the payment changes', async () => {
  const order = {
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [],
    totalAmount: 250,
    totalPaid: 0,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  } as never
  orderMocks.getById.mockResolvedValue(order)
  orderMocks.confirm
    .mockRejectedValueOnce({
      kind: 'network',
      message: 'Немає з’єднання з мережею.',
    })
    .mockRejectedValueOnce({
      kind: 'timeout',
      message: 'Час очікування запиту минув.',
    })
    .mockResolvedValue(order)
  const randomUUID = vi
    .spyOn(globalThis.crypto, 'randomUUID')
    // A payment set takes a key too: payment, confirm, payment, confirm.
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000001')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000002')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000003')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000004')
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  // Reading the order back returns what Core last stored: its payments.
  orderMocks.getById.mockImplementation(
    () =>
      (orderMocks.updatePayments.mock.results.at(-1)?.value as
        | Promise<unknown>
        | undefined) ?? Promise.resolve(order),
  )
  await user.click(screen.getByRole('button', { name: 'Додати платіж' }))
  let dialog = await screen.findByRole('dialog', {
    name: 'Додати платіж',
  })
  await user.click(within(dialog).getByRole('radio', { name: /Сейф/ }))
  await user.click(
    within(dialog).getByRole('button', { name: 'UAH (Українська гривня)' }),
  )
  await user.clear(within(dialog).getByLabelText('Сума'))
  await user.type(within(dialog).getByLabelText('Сума'), '250')
  await user.click(
    within(dialog).getByRole('button', { name: 'Записати оплату' }),
  )

  await confirmCurrentOrder(user)
  // A lost answer is read back first: the order is still pending.
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'зміни не збереглися',
  )
  await confirmCurrentOrder(user)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'зміни не збереглися',
  )

  expect(orderMocks.confirm).toHaveBeenNthCalledWith(
    1,
    'order-1',
    expect.any(Object),
    {
      idempotencyKey: 'order-confirm-00000000-0000-4000-8000-000000000002',
    },
  )
  expect(orderMocks.confirm).toHaveBeenNthCalledWith(
    2,
    'order-1',
    expect.any(Object),
    {
      idempotencyKey: 'order-confirm-00000000-0000-4000-8000-000000000002',
    },
  )
  expect(randomUUID).toHaveBeenCalledTimes(2)

  await user.click(
    within(
      screen.getByRole('dialog', { name: /Підтвердити замовлення #/ }),
    ).getByRole('button', { name: 'Скасувати' }),
  )
  await user.click(screen.getByRole('button', { name: 'Додати платіж' }))
  dialog = await screen.findByRole('dialog', { name: 'Додати платіж' })
  await user.click(within(dialog).getByRole('radio', { name: /Сейф/ }))
  await user.click(
    within(dialog).getByRole('button', { name: 'UAH (Українська гривня)' }),
  )
  await user.clear(within(dialog).getByLabelText('Сума'))
  await user.type(within(dialog).getByLabelText('Сума'), '200')
  await user.click(
    within(dialog).getByRole('button', { name: 'Записати оплату' }),
  )
  await confirmCurrentOrder(user)

  expect(orderMocks.confirm).toHaveBeenNthCalledWith(
    3,
    'order-1',
    expect.any(Object),
    {
      idempotencyKey: 'order-confirm-00000000-0000-4000-8000-000000000004',
    },
  )
  expect(randomUUID).toHaveBeenCalledTimes(4)
})

it('rotates a confirmation key when client-side navigation changes the order resource', async () => {
  const order = (id: string) => ({
    id,
    number: id === 'order-1' ? 1 : 2,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [],
    totalAmount: 250,
    totalPaid: 0,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  })
  orderMocks.getById.mockImplementation((id: string) =>
    Promise.resolve(order(id)),
  )
  orderMocks.confirm.mockRejectedValue({
    kind: 'network',
    message: 'Немає з’єднання з мережею.',
  })
  const randomUUID = vi
    .spyOn(globalThis.crypto, 'randomUUID')
    // Payment, confirm on order 1; payment, confirm on order 2.
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000001')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000002')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000003')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000004')
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant/orders/:orderId',
        element: <OrdersScreen definition={definition} />,
      },
    ],
    { initialEntries: ['/app/garage/orders/order-1'] },
  )
  const user = userEvent.setup()
  render(<RouterProvider router={router} />)

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  await user.click(screen.getByRole('button', { name: 'Додати платіж' }))
  let dialog = await screen.findByRole('dialog', {
    name: 'Додати платіж',
  })
  await user.click(within(dialog).getByRole('radio', { name: /Сейф/ }))
  await user.click(
    within(dialog).getByRole('button', { name: 'UAH (Українська гривня)' }),
  )
  await user.clear(within(dialog).getByLabelText('Сума'))
  await user.type(within(dialog).getByLabelText('Сума'), '250')
  await user.click(
    within(dialog).getByRole('button', { name: 'Записати оплату' }),
  )
  await confirmCurrentOrder(user)
  expect(await screen.findByRole('alert')).toBeVisible()

  await act(async () => {
    await router.navigate('/app/garage/orders/order-2')
  })
  await screen.findByRole('heading', { name: 'Замовлення #2' })
  await user.click(screen.getByRole('button', { name: 'Додати платіж' }))
  dialog = await screen.findByRole('dialog', {
    name: 'Додати платіж',
  })
  await user.click(within(dialog).getByRole('radio', { name: /Сейф/ }))
  await user.click(
    within(dialog).getByRole('button', { name: 'UAH (Українська гривня)' }),
  )
  await user.clear(within(dialog).getByLabelText('Сума'))
  await user.type(within(dialog).getByLabelText('Сума'), '250')
  await user.click(
    within(dialog).getByRole('button', { name: 'Записати оплату' }),
  )
  await confirmCurrentOrder(user)

  expect(orderMocks.confirm).toHaveBeenNthCalledWith(
    1,
    'order-1',
    expect.any(Object),
    {
      idempotencyKey: 'order-confirm-00000000-0000-4000-8000-000000000002',
    },
  )
  expect(orderMocks.confirm).toHaveBeenNthCalledWith(
    2,
    'order-2',
    expect.any(Object),
    {
      idempotencyKey: 'order-confirm-00000000-0000-4000-8000-000000000004',
    },
  )
  expect(randomUUID).toHaveBeenCalledTimes(4)
})

it('preserves a refund key only for ambiguous retries and rotates after definitive outcomes', async () => {
  const order = {
    id: 'order-1',
    number: 1,
    status: 'confirmed',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [],
    totalAmount: 250,
    totalPaid: 250,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  }
  order.payments = [
    {
      id: 'payment-1',
      accountId: 'cash-1',
      accountName: 'Сейф',
      amount: 250,
      currency: 'UAH',
    },
  ] as never
  orderMocks.getById.mockResolvedValue(order)
  orderMocks.refund
    .mockRejectedValueOnce({
      kind: 'network',
      message: 'Немає з’єднання з мережею.',
    })
    .mockRejectedValueOnce({
      kind: 'validation',
      message: 'Перевірте причину повернення.',
    })
    .mockResolvedValue(order)
  const randomUUID = vi
    .spyOn(globalThis.crypto, 'randomUUID')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000001')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000002')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000003')
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  // The refund dialog keeps its reason and amounts in the body; its action
  // has a short, stable label.
  const openRefund = () =>
    user.click(screen.getByRole('button', { name: 'Оформити повернення' }))
  const submit = () =>
    user.click(screen.getByRole('button', { name: 'Повернути' }))

  await openRefund()
  expect(screen.getByRole('button', { name: 'Повернути' })).toBeDisabled()
  await user.type(screen.getByLabelText('Причина'), 'Помилка каси')
  expect(screen.getByRole('button', { name: 'Повернути' })).toBeEnabled()
  await submit()
  // A lost answer is read back first: not refunded, so the key is kept.
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'зміни не збереглися',
  )
  await submit()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Перевірте правильність введених даних.',
  )
  await submit()
  await waitFor(() =>
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
  )
  // A definitive outcome closes the question; asking again rotates the key.
  await openRefund()
  expect(screen.getByLabelText('Причина')).toHaveValue('')
  await user.type(screen.getByLabelText('Причина'), 'Інша причина')
  await submit()

  for (const [call, uuid] of [
    [1, '00000000-0000-4000-8000-000000000001'],
    [2, '00000000-0000-4000-8000-000000000001'],
    [3, '00000000-0000-4000-8000-000000000002'],
    [4, '00000000-0000-4000-8000-000000000003'],
  ] as const) {
    expect(orderMocks.refund).toHaveBeenNthCalledWith(
      call,
      'order-1',
      {
        refundReason: call === 4 ? 'Інша причина' : 'Помилка каси',
      },
      { idempotencyKey: `order-refund-${uuid}` },
    )
  }
  expect(randomUUID).toHaveBeenCalledTimes(3)
})

it('hides finance transitions when the snapshot lacks finance.manage', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(['orders.view', 'orders.manage']),
  )
  orderMocks.getById.mockResolvedValue({
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [],
    totalAmount: 250,
    totalPaid: 0,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  })
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  expect(
    screen.queryByRole('button', { name: 'Підтвердити' }),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Додати платіж' }),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Повернути кошти' }),
  ).not.toBeInTheDocument()
})

it.each([125.5, 0, null])(
  'prefills the saved part price %s and keeps it editable when creating an order',
  async (price) => {
    const user = userEvent.setup()
    partMocks.get.mockImplementation((id: string) =>
      Promise.resolve({ effectiveSalePrice: id === 'part-1' ? price : null }),
    )
    render(
      <MemoryRouter initialEntries={['/app/garage/orders/new']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )
    await selectPickerPart(user, 'part-1')
    if (price !== null) {
      expect(screen.queryByLabelText(/^Ціна за одиницю /)).toBeNull()
      await user.click(
        screen.getByRole('button', { name: /^Редагувати ціну:/ }),
      )
    }
    const input = screen.getByLabelText(/^Ціна за одиницю /)
    expect(input).toHaveValue(price === null ? '' : String(price))
    await user.clear(input)
    await user.type(input, '75')
    expect(input).toHaveValue('75')
    await selectPickerPart(user, 'part-2')
    expect(
      screen.getByLabelText('Ціна за одиницю Тестова запчастина part-2'),
    ).toHaveValue('')
    expect(input).toHaveValue('75')
  },
)

it('keeps server search, status, and pagination in the order URL', async () => {
  orderMocks.list.mockResolvedValue({
    items: [
      {
        id: 'order-12',
        number: 12,
        status: 'pending',
        customerName: 'Ірина',
        itemCount: 1,
        partNames: ['Двері'],
        paymentAccountNames: [],
        totalAmount: 250,
        createdAt: '2026-08-28T00:00:00Z',
      },
    ],
    page: 2,
    pageSize: 20,
    total: 41,
    totalPages: 3,
  })
  const user = userEvent.setup()
  render(
    <MemoryRouter
      initialEntries={['/app/garage/orders?q=door&status=pending&page=2']}
    >
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  expect(await screen.findByRole('link', { name: /#12/ })).toBeVisible()
  expect(screen.getByLabelText('Пошук замовлень')).toHaveValue('door')
  // The status is a set of chips now; the URL's one is the pressed chip.
  expect(screen.getByRole('radio', { name: 'Очікує' })).toBeChecked()
  for (const name of ['Підтверджено', 'Повернено', 'Скасовано'])
    expect(screen.getByRole('radio', { name })).toHaveTextContent(name)
  expect(screen.getByRole('radio', { name: 'Усі' })).toHaveTextContent(/^Усі$/)
  expect(orderMocks.list).toHaveBeenCalledWith(
    {
      search: 'door',
      status: 'pending',
      customerId: undefined,
      page: 2,
    },
    expect.any(Object),
  )

  await user.click(screen.getByRole('button', { name: 'Попередня сторінка' }))
  expect(orderMocks.list).toHaveBeenLastCalledWith(
    {
      search: 'door',
      status: 'pending',
      customerId: undefined,
      page: 1,
    },
    expect.any(Object),
  )
})

it('shows authoritative detail and lets orders.manage edit pending fields and cancel', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(['orders.view', 'orders.manage', 'finance.manage']),
  )
  const order = {
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: 'customer-1',
    customerName: 'Ірина',
    notes: 'Перевірити',
    items: [
      {
        id: 'item-1',
        partId: 'part-1',
        partName: 'Двері',
        quantity: 1,
        unitPrice: 250,
        totalPrice: 250,
      },
    ],
    payments: [
      {
        id: 'payment-1',
        accountId: 'cash-1',
        accountName: 'Основна каса',
        amount: 100,
        currency: 'UAH',
      },
    ],
    history: [
      {
        eventType: 'created',
        userName: 'Олена',
        createdAt: '2026-08-28T00:00:00Z',
        data: null,
      },
    ],
    totalAmount: 250,
    totalPaid: 100,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  }
  orderMocks.getById.mockResolvedValue(order)
  orderMocks.updateNotes.mockResolvedValue({ ...order, notes: 'Готово' })
  orderMocks.setCustomer.mockResolvedValue(order)
  orderMocks.cancel.mockResolvedValue({ ...order, status: 'cancelled' })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  expect(
    screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent)
      .filter((title) =>
        ['Нотатки', 'Платежі', 'Позиції'].includes(title ?? ''),
      ),
  ).toEqual(['Позиції', 'Платежі', 'Нотатки'])
  const summaryTerms = screen.getAllByRole('term').map((t) => t.textContent)
  expect(summaryTerms).toEqual(expect.arrayContaining(['Фактичні оплати']))
  const valueCard = screen
    .getByRole('heading', { name: 'Вартість замовлення' })
    .closest('section')
  expect(valueCard).toHaveTextContent(/250,00\sUSD/)
  expect(valueCard).toHaveTextContent(/100,00\sUAH/)
  const payments = screen.getByRole('list', { name: 'Платежі замовлення' })
  expect(within(payments).getByText('Основна каса · UAH')).toBeVisible()
  expect(within(payments).getByText('100,00 UAH')).toBeVisible()
  expect(within(payments).queryByText('Завдаток')).not.toBeInTheDocument()
  expect(within(payments).queryByText('Доплата')).not.toBeInTheDocument()
  expect(
    screen.queryByRole('table', { name: 'Платежі замовлення' }),
  ).not.toBeInTheDocument()
  const paymentsCard = screen
    .getByRole('heading', { name: 'Платежі' })
    .closest('section')
  const paymentSummary = screen
    .getByRole('heading', { name: 'Вартість замовлення' })
    .closest('section')
  // v2 record: recording a payment is the payments card's own head action;
  // the value card only reports.
  expect(
    within(paymentsCard!).getByRole('button', {
      name: 'Додати платіж',
    }),
  ).toBeVisible()
  expect(
    within(paymentSummary!).queryByRole('button', {
      name: 'Додати платіж',
    }),
  ).not.toBeInTheDocument()
  const audit = screen.getByRole('list', { name: 'Історія замовлення' })
  expect(within(audit).getByText('Замовлення створено')).toBeVisible()
  expect(within(audit).getByText(/Олена/)).toBeVisible()
  // Shown in the business time zone (Kyiv); the machine value stays UTC.
  const timestamp = within(audit).getByText('28.08.2026, 03:00')
  expect(timestamp.tagName).toBe('TIME')
  expect(timestamp).toHaveAttribute('datetime', '2026-08-28T00:00:00Z')
  expect(screen.getByRole('link', { name: 'Додати позицію' })).toHaveAttribute(
    'href',
    '/app/garage/orders/order-1/items/new',
  )

  // The note is edited where it is read: the card swaps to a field in place.
  await user.click(screen.getByRole('button', { name: 'Редагувати' }))
  await user.clear(screen.getByRole('textbox', { name: 'Нотатки' }))
  await user.type(screen.getByRole('textbox', { name: 'Нотатки' }), 'Готово')
  await user.click(screen.getByRole('button', { name: 'Зберегти' }))
  expect(orderMocks.updateNotes).toHaveBeenCalledWith('order-1', 'Готово', {
    signal: expect.any(AbortSignal) as AbortSignal,
  })

  expect(
    screen.queryByLabelText('ID клієнта замовлення'),
  ).not.toBeInTheDocument()

  expect(
    screen.queryByRole('button', { name: 'Підтвердити' }),
  ).not.toBeInTheDocument()
  // Cancelling is destructive, so it lives in the order's menu too.
  await user.click(
    screen.getByRole('button', { name: 'Інші дії із замовленням' }),
  )
  expect(
    screen.queryByRole('menuitem', { name: 'Дублювати' }),
  ).not.toBeInTheDocument()
  await user.click(
    screen.getByRole('menuitem', { name: 'Скасувати замовлення' }),
  )
  expect(orderMocks.cancel).toHaveBeenCalledWith('order-1')
})

it('adds one payment at a time and keeps the ones the order already holds', async () => {
  const generatedId = '00000000-0000-4000-8000-000000000002'
  vi.spyOn(globalThis.crypto, 'randomUUID').mockReturnValue(generatedId)
  const order = {
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [
      {
        id: 'payment-1',
        accountId: 'cash-1',
        accountName: 'Сейф',
        amount: 200,
        currency: 'USD',
      },
    ],
    history: [],
    totalAmount: 300,
    itemsTotalUsd: 300,
    totalPaid: 200,
    paymentCurrency: 'USD',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  }
  orderMocks.getById.mockResolvedValue(order)
  orderMocks.updatePayments.mockResolvedValue(order)
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  await user.click(screen.getByRole('button', { name: 'Додати платіж' }))
  const dialog = await screen.findByRole('dialog', { name: 'Додати платіж' })
  expect(dialog).toHaveClass('rz-sheet')

  // The order's value stands on its own, in the accounting currency; the
  // amount starts empty — nothing is derived from a remaining sum.
  const value = within(dialog)
    .getByRole('heading', { name: 'Вартість замовлення' })
    .closest('section')
  expect(value).toHaveTextContent(/300,00\sUSD/)
  expect(value).toHaveTextContent('У валюті обліку')
  expect(
    within(dialog).queryByText(/Залишиться|Переплата|До сплати/),
  ).toBeNull()
  await user.click(
    within(dialog).getByRole('button', { name: 'USD (Долар США)' }),
  )
  expect(within(dialog).getByLabelText('Сума')).toHaveValue('')
  await user.type(within(dialog).getByLabelText('Сума'), '50')
  await user.click(
    within(dialog).getByRole('button', { name: 'Записати оплату' }),
  )

  // What the order already holds is sent back with the new line: the endpoint
  // takes the whole set, so an omitted payment would be a payment withdrawn.
  expect(orderMocks.updatePayments).toHaveBeenCalledWith(
    'order-1',
    [
      { accountId: 'cash-1', amount: 200, currency: 'USD' },
      { accountId: 'cash-1', amount: 50, currency: 'USD' },
    ],
    {
      idempotencyKey: expect.stringMatching(/^order-payments-/) as string,
    },
  )
})

it('records a payment in a till currency the order total cannot be compared with', async () => {
  const order = {
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [],
    totalAmount: 300,
    itemsTotalUsd: 300,
    totalPaid: 0,
    paymentCurrency: null,
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  }
  orderMocks.getById.mockResolvedValue(order)
  orderMocks.updatePayments.mockResolvedValue(order)
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  await user.click(screen.getByRole('button', { name: 'Додати платіж' }))
  const dialog = await screen.findByRole('dialog', { name: 'Додати платіж' })

  await user.click(within(dialog).getByRole('radio', { name: /Сейф/ }))
  await user.click(
    within(dialog).getByRole('button', { name: 'UAH (Українська гривня)' }),
  )
  // No rate, no converted sum, no balance: the till gets exactly the
  // hryvnia typed, next to a dollar order value it is not compared with.
  expect(within(dialog).getByLabelText('Сума')).toHaveValue('')
  expect(
    within(dialog).queryByRole('button', { name: /Уся сума/ }),
  ).not.toBeInTheDocument()
  expect(within(dialog).queryByText(/курс|зарахувати/i)).toBeNull()

  await user.type(within(dialog).getByLabelText('Сума'), '4100')
  expect(within(dialog).getByText(/^Каса Сейф · 4\s100,00\sUAH$/)).toBeVisible()

  // A till that does not keep UAH resets the currency and says why; the
  // typed amount stays as typed.
  await user.click(within(dialog).getByRole('radio', { name: /ФОП Mono/ }))
  expect(within(dialog).getByLabelText('Сума')).toHaveValue('4100')
  // ФОП Mono keeps only UAH, so the currency stays and nothing is reset.
  expect(within(dialog).queryByText(/не приймає/)).toBeNull()
  await user.click(within(dialog).getByRole('radio', { name: /Сейф/ }))

  await user.click(
    within(dialog).getByRole('button', { name: 'Записати оплату' }),
  )
  expect(orderMocks.updatePayments).toHaveBeenCalledWith(
    'order-1',
    [{ accountId: 'cash-1', amount: 4100, currency: 'UAH' }],
    {
      idempotencyKey: expect.stringMatching(/^order-payments-/) as string,
    },
  )
})

it('does not show a stale till while reloading the payment drawer', async () => {
  cashMocks.list
    .mockResolvedValueOnce([
      {
        id: 'cash-old',
        name: 'Стара каса',
        type: 'safe',
        isActive: true,
        balances: { USD: 0 },
      },
    ])
    .mockReturnValueOnce(new Promise(() => undefined))
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  await user.click(screen.getByRole('button', { name: 'Додати платіж' }))
  let dialog = await screen.findByRole('dialog', { name: 'Додати платіж' })
  expect(
    await within(dialog).findByRole('radio', { name: /Стара каса.*USD/ }),
  ).toBeVisible()
  await user.click(within(dialog).getByRole('button', { name: 'Скасувати' }))

  await user.click(screen.getByRole('button', { name: 'Додати платіж' }))
  dialog = await screen.findByRole('dialog', { name: 'Додати платіж' })

  expect(within(dialog).getByText('Завантажуємо каси…')).toBeVisible()
  expect(within(dialog).queryByText('Стара каса')).not.toBeInTheDocument()
  expect(cashMocks.list).toHaveBeenCalledTimes(2)
})

it('replaces the full pending item set when quantity, price, or removal changes', async () => {
  const order = {
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [
      {
        id: 'item-1',
        partId: 'part-1',
        partName: 'Ліхтар',
        quantity: 1,
        unitPrice: 100,
        totalPrice: 100,
      },
      {
        id: 'item-2',
        partId: 'part-2',
        partName: 'Двері',
        quantity: 1,
        unitPrice: 150,
        totalPrice: 150,
      },
    ],
    payments: [],
    history: [],
    totalAmount: 250,
    totalPaid: 0,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  }
  const repriced = {
    ...order,
    items: [
      { ...order.items[0], quantity: 2, unitPrice: 125, totalPrice: 250 },
      order.items[1],
    ],
  }
  orderMocks.getById.mockResolvedValue(order)
  orderMocks.updateItems
    .mockResolvedValueOnce(repriced)
    .mockResolvedValueOnce({ ...repriced, items: [repriced.items[0]] })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  expect(screen.queryByLabelText('Кількість Ліхтар')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Ціна Ліхтар, USD')).not.toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: 'Редагувати позиції' }),
  ).toBeVisible()
  expect(screen.getByRole('link', { name: 'Додати позицію' })).toBeVisible()

  await user.click(screen.getByRole('button', { name: 'Редагувати позиції' }))
  await user.clear(screen.getByLabelText('Кількість Ліхтар'))
  await user.type(screen.getByLabelText('Кількість Ліхтар'), '2')
  await user.clear(screen.getByLabelText('Ціна Ліхтар, USD'))
  await user.type(screen.getByLabelText('Ціна Ліхтар, USD'), '125')
  await user.click(screen.getByRole('button', { name: 'Зберегти позиції' }))

  expect(orderMocks.updateItems).toHaveBeenNthCalledWith(1, 'order-1', [
    { partId: 'part-1', quantity: 2, unitPrice: 125 },
    { partId: 'part-2', quantity: 1, unitPrice: 150 },
  ])
  expect(screen.queryByLabelText('Кількість Ліхтар')).not.toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: 'Редагувати позиції' }),
  ).toBeVisible()

  await user.click(screen.getByRole('button', { name: 'Редагувати позиції' }))
  await user.click(
    await screen.findByRole('button', { name: 'Видалити Двері' }),
  )
  expect(orderMocks.updateItems).toHaveBeenNthCalledWith(2, 'order-1', [
    { partId: 'part-1', quantity: 2, unitPrice: 125 },
  ])
})

it('keeps invalid item quantities on the client and explains unavailable stock', async () => {
  const order = {
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [
      {
        id: 'item-1',
        partId: 'part-1',
        partName: 'Ліхтар',
        quantity: 1,
        unitPrice: 100,
        totalPrice: 100,
      },
    ],
    payments: [],
    history: [],
    totalAmount: 100,
    totalPaid: 0,
    paymentCurrency: 'USD',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  }
  orderMocks.getById.mockResolvedValue(order)
  orderMocks.updateItems.mockRejectedValue({
    kind: 'conflict',
    code: 'PARTS_NOT_AVAILABLE',
    message: 'Parts are not available.',
    status: 409,
  })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await user.click(
    await screen.findByRole('button', { name: 'Редагувати позиції' }),
  )
  const quantity = screen.getByLabelText('Кількість Ліхтар')
  const save = screen.getByRole('button', { name: 'Зберегти позиції' })

  await user.clear(quantity)
  expect(save).toBeDisabled()
  expect(orderMocks.updateItems).not.toHaveBeenCalled()

  await user.type(quantity, '2')
  await user.click(save)

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Недостатньо доступних запчастин для вказаної кількості.',
  )
  expect(screen.getByLabelText('Кількість Ліхтар')).toHaveValue('2')
  expect(screen.getByRole('button', { name: 'Скасувати' })).toBeVisible()
})

it('cancels a pending order when its final item is removed', async () => {
  const order = {
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [
      {
        id: 'item-1',
        partId: 'part-1',
        partName: 'Ліхтар',
        quantity: 1,
        unitPrice: 100,
        totalPrice: 100,
      },
    ],
    payments: [],
    history: [],
    totalAmount: 100,
    totalPaid: 0,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  }
  orderMocks.getById.mockResolvedValue(order)
  orderMocks.cancel.mockResolvedValue({ ...order, status: 'cancelled' })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await user.click(
    await screen.findByRole('button', { name: 'Редагувати позиції' }),
  )
  await user.click(
    await screen.findByRole('button', { name: 'Видалити Ліхтар' }),
  )

  expect(orderMocks.cancel).toHaveBeenCalledWith('order-1')
  expect(orderMocks.updateItems).not.toHaveBeenCalled()
})

it('renders audit timestamps without exposing technical event data', async () => {
  orderMocks.getById.mockResolvedValue({
    id: 'order-1',
    number: 1,
    status: 'confirmed',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [
      {
        eventType: 'item_updated',
        userName: 'Олена',
        createdAt: '2026-08-28T10:15:00Z',
        data: 'quantity: 2',
      },
      {
        eventType: 'item_updated',
        userName: 'Олена',
        createdAt: '2026-08-28T10:15:00Z',
        data: 'unitPrice: 125',
      },
    ],
    totalAmount: 250,
    totalPaid: 250,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  })
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  expect(
    screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent)
      .filter((title) =>
        ['Нотатки', 'Платежі', 'Позиції'].includes(title ?? ''),
      ),
  ).toEqual(['Позиції', 'Платежі', 'Нотатки'])
  const stamps = screen.getAllByText(/28\.08\.2026, 13:15/)
  expect(stamps).toHaveLength(2)
  for (const stamp of stamps) {
    expect(stamp.tagName).toBe('TIME')
    expect(stamp).toHaveAttribute('datetime', '2026-08-28T10:15:00Z')
  }
  // Event payloads are implementation detail and stay out of the order UI.
  expect(screen.queryByText('quantity: 2')).not.toBeInTheDocument()
  expect(screen.queryByText('unitPrice: 125')).not.toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Технічні дані' }),
  ).not.toBeInTheDocument()
})

it('shows the three latest order events in Ukrainian and expands the full history', async () => {
  const user = userEvent.setup()
  orderMocks.getById.mockResolvedValue({
    id: 'order-1',
    number: 1,
    status: 'confirmed',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [
      {
        eventType: 'created',
        userName: 'Олена',
        createdAt: '2026-08-28T10:00:00Z',
        data: null,
      },
      {
        eventType: 'itemsupdated',
        userName: 'Олена',
        createdAt: '2026-08-28T11:00:00Z',
        data: null,
      },
      {
        eventType: 'notesupdated',
        userName: 'Олена',
        createdAt: '2026-08-28T12:00:00Z',
        data: null,
      },
      {
        eventType: 'customerset',
        userName: 'Олена',
        createdAt: '2026-08-28T13:00:00Z',
        data: null,
      },
      {
        eventType: 'confirmed',
        userName: 'Олена',
        createdAt: '2026-08-28T14:00:00Z',
        data: null,
      },
    ],
    totalAmount: 250,
    totalPaid: 250,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T10:00:00Z',
    createdByName: 'Олена',
  })

  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  const history = await screen.findByRole('list', {
    name: 'Історія замовлення',
  })
  expect(within(history).getAllByRole('listitem')).toHaveLength(3)
  expect(within(history).getByText('Замовлення підтверджено')).toBeVisible()
  expect(within(history).getByText('Клієнта змінено')).toBeVisible()
  expect(within(history).getByText('Нотатки оновлено')).toBeVisible()
  expect(within(history).queryByText('itemsupdated')).not.toBeInTheDocument()
  expect(
    within(history).queryByText('Замовлення створено'),
  ).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Показати всю історію' }))
  expect(within(history).getAllByRole('listitem')).toHaveLength(5)
  expect(within(history).getByText('Позиції оновлено')).toBeVisible()
  expect(within(history).getByText('Замовлення створено')).toBeVisible()

  await user.click(screen.getByRole('button', { name: 'Згорнути історію' }))
  expect(within(history).getAllByRole('listitem')).toHaveLength(3)
})

it('shows a pending order with a missing paid total as awaiting payment', async () => {
  orderMocks.getById.mockResolvedValue({
    id: 'order-1',
    number: 358,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [],
    totalAmount: 150,
    totalPaid: undefined,
    paymentCurrency: 'USD',
    createdAt: '2026-09-21T10:14:00Z',
    createdByName: 'Дмитро',
  })

  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #358' })
  const paymentSummary = screen
    .getByRole('heading', { name: 'Вартість замовлення' })
    .closest('section')
  expect(
    within(paymentSummary!).getByText('Очікує підтвердження'),
  ).toBeVisible()
  expect(within(paymentSummary!).getByText('150,00 USD')).toBeVisible()
  expect(within(paymentSummary!).getByText('Оплат ще немає')).toBeVisible()
  // Confirming does not wait for a payment and says what it means (AC-12).
  expect(
    screen.getByRole('button', { name: 'Підтвердити замовлення' }),
  ).toBeEnabled()
  expect(
    screen.getByText(
      'Підтверджуючи замовлення, ви визнаєте його повністю оплаченим.',
    ),
  ).toBeVisible()
})

it('keeps order prices in USD and renders mixed-currency payments independently', async () => {
  orderMocks.getById.mockResolvedValue({
    id: 'order-358',
    number: 358,
    status: 'confirmed',
    customerId: null,
    customerName: null,
    notes: null,
    items: [
      {
        id: 'item-1',
        partId: 'part-1',
        partName: 'Цапфа FL Rivian gen1',
        quantity: 1,
        unitPrice: 150,
        totalPrice: 150,
      },
    ],
    payments: [
      {
        id: 'payment-1',
        accountId: 'bank-1',
        accountName: 'ФОП Privat24',
        amount: 1500,
        currency: 'UAH',
      },
      {
        id: 'payment-2',
        accountId: 'cash-1',
        accountName: 'Готівка',
        amount: 120,
        currency: 'USD',
      },
    ],
    history: [],
    totalAmount: 150,
    itemsTotalUsd: 150,
    totalPaid: null,
    paymentCurrency: null,
    createdAt: '2026-09-21T10:14:00Z',
    createdByName: 'Дмитро',
  })

  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-358']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #358' })
  const payments = screen.getByRole('list', { name: 'Платежі замовлення' })
  expect(within(payments).getByText('ФОП Privat24 · UAH')).toBeVisible()
  expect(within(payments).getByText('Готівка · USD')).toBeVisible()
  expect(within(payments).getByText('1 500,00 UAH')).toBeVisible()
  expect(within(payments).getByText('120,00 USD')).toBeVisible()
  expect(within(payments).queryByText('Завдаток')).not.toBeInTheDocument()
  expect(within(payments).queryByText('Доплата')).not.toBeInTheDocument()

  const positions = screen
    .getByRole('heading', { name: 'Позиції' })
    .closest('section')
  // The unit price, the line's own sum and the order total: a table row with
  // its own quantity and price columns.
  expect(within(positions!).getAllByText('150,00 USD')).toHaveLength(3)
  const line = within(positions!).getAllByRole('row')[1]!
  expect(within(line).getByRole('cell', { name: '1' })).toBeVisible()
  expect(within(positions!).queryByText(/UAH/)).not.toBeInTheDocument()

  const paymentSummary = screen
    .getByRole('heading', { name: 'Вартість замовлення' })
    .closest('section')
  expect(within(paymentSummary!).getByText('Підтверджено')).toBeVisible()
  expect(
    within(paymentSummary!).queryByText('Оплату підтверджено'),
  ).not.toBeInTheDocument()
  // The order value in the accounting currency, and each currency's actual
  // payments on its own line: never added up, never compared (AC-13).
  expect(within(paymentSummary!).getByText('150,00 USD')).toBeVisible()
  expect(within(paymentSummary!).getByText('1 500,00 UAH')).toBeVisible()
  expect(within(paymentSummary!).getByText('120,00 USD')).toBeVisible()
  expect(within(paymentSummary!).queryByText('Залишок')).not.toBeInTheDocument()
})

it('re-reads the order after an unknown payment result instead of writing twice', async () => {
  const order = {
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [],
    totalAmount: 100,
    itemsTotalUsd: 100,
    totalPaid: 0,
    paymentCurrency: null,
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  }
  orderMocks.getById.mockResolvedValue(order)
  orderMocks.updatePayments.mockRejectedValue({
    kind: 'network',
    message: 'Немає з’єднання з мережею.',
  })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  await user.click(screen.getByRole('button', { name: 'Додати платіж' }))
  const dialog = await screen.findByRole('dialog', { name: 'Додати платіж' })
  await user.click(within(dialog).getByRole('radio', { name: /ФОП Mono/ }))
  await user.type(within(dialog).getByLabelText('Сума'), '4200')
  await user.click(
    within(dialog).getByRole('button', { name: 'Записати оплату' }),
  )

  // Nothing landed: the order still has no payment, so a retry is offered.
  expect(
    await within(dialog).findByText(
      'Оплати в замовленні немає — її не записано. Можна записати ще раз.',
    ),
  ).toBeVisible()
  expect(orderMocks.getById).toHaveBeenCalledTimes(2)
  expect(orderMocks.updatePayments).toHaveBeenCalledTimes(1)

  // The second attempt landed although the reply was lost: the re-read finds
  // it, and the drawer closes without a second write.
  orderMocks.getById.mockResolvedValue({
    ...order,
    payments: [
      {
        id: 'payment-1',
        accountId: 'bank-1',
        accountName: 'ФОП Mono',
        amount: 4200,
        currency: 'UAH',
      },
    ],
  })
  await user.click(
    within(dialog).getByRole('button', { name: 'Записати оплату' }),
  )
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
  expect(orderMocks.updatePayments).toHaveBeenCalledTimes(2)
})

it('reads a confirmation back after a lost answer and does not confirm twice', async () => {
  const order = {
    id: 'order-1',
    number: 1,
    status: 'pending',
    customerId: null,
    customerName: null,
    notes: null,
    items: [],
    payments: [],
    history: [],
    totalAmount: 250,
    totalPaid: 0,
    paymentCurrency: 'UAH',
    createdAt: '2026-08-28T00:00:00Z',
    createdByName: 'Олена',
  }
  orderMocks.getById.mockResolvedValue(order)
  orderMocks.confirm.mockRejectedValue({
    kind: 'timeout',
    message: 'Час очікування запиту минув.',
  })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Замовлення #1' })
  await user.click(screen.getByRole('button', { name: 'Додати платіж' }))
  const dialog = await screen.findByRole('dialog', { name: 'Додати платіж' })
  await user.click(within(dialog).getByRole('radio', { name: /Сейф/ }))
  await user.click(
    within(dialog).getByRole('button', { name: 'UAH (Українська гривня)' }),
  )
  await user.clear(within(dialog).getByLabelText('Сума'))
  await user.type(within(dialog).getByLabelText('Сума'), '250')
  await user.click(
    within(dialog).getByRole('button', { name: 'Записати оплату' }),
  )
  // The confirmation landed although its answer was lost.
  orderMocks.getById.mockResolvedValue({
    ...order,
    status: 'confirmed',
  })
  await confirmCurrentOrder(user)

  await waitFor(() => expect(orderMocks.getById).toHaveBeenCalledTimes(2))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(orderMocks.confirm).toHaveBeenCalledOnce()
  expect(
    screen.queryByRole('button', { name: 'Підтвердити замовлення' }),
  ).not.toBeInTheDocument()
})

it('keeps an order note draft after failure, cancels locally, and saves trimmed text in place', async () => {
  const user = userEvent.setup()
  orderMocks.updateNotes
    .mockRejectedValueOnce({ kind: 'validation', message: 'Виправте нотатку' })
    .mockResolvedValueOnce({ notes: 'Готово' })
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  const card = await screen.findByRole('region', { name: 'Нотатки' })
  await user.click(within(card).getByRole('button', { name: 'Редагувати' }))
  await user.type(
    within(card).getByRole('textbox', { name: 'Нотатки' }),
    'Чернетка',
  )
  await user.click(within(card).getByRole('button', { name: 'Скасувати' }))
  expect(orderMocks.updateNotes).not.toHaveBeenCalled()
  await user.click(within(card).getByRole('button', { name: 'Редагувати' }))
  const input = within(card).getByRole('textbox', { name: 'Нотатки' })
  expect(input).toHaveValue('')
  await user.type(input, '  Готово  ')
  await user.click(within(card).getByRole('button', { name: 'Зберегти' }))
  expect(await within(card).findByRole('alert')).toBeVisible()
  expect(input).toHaveValue('  Готово  ')
  await user.click(within(card).getByRole('button', { name: 'Зберегти' }))
  expect(orderMocks.updateNotes).toHaveBeenLastCalledWith('order-1', 'Готово', {
    signal: expect.any(AbortSignal) as AbortSignal,
  })
  expect(await within(card).findByText('Готово')).toBeVisible()
  expect(within(card).queryByRole('textbox')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Замовлення #1' })).toBeVisible()
})

it('clears order notes without updating other order fields', async () => {
  const original = (await orderMocks.getById()) as OrderDetail
  orderMocks.getById.mockResolvedValue({ ...original, notes: 'Прибрати' })
  orderMocks.updateNotes.mockResolvedValue({ notes: null })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  const card = await screen.findByRole('region', { name: 'Нотатки' })
  await user.click(within(card).getByRole('button', { name: 'Редагувати' }))
  await user.clear(within(card).getByRole('textbox', { name: 'Нотатки' }))
  await user.click(within(card).getByRole('button', { name: 'Зберегти' }))
  expect(await within(card).findByText('Нотаток немає.')).toBeVisible()
  expect(orderMocks.updateNotes).toHaveBeenCalledWith('order-1', '', {
    signal: expect.any(AbortSignal) as AbortSignal,
  })
  expect(screen.getByRole('heading', { name: 'Замовлення #1' })).toBeVisible()
  expect(orderMocks.updateItems).not.toHaveBeenCalled()
})

it('does not offer an order note editor without order management permission', async () => {
  vi.mocked(useCabinet).mockReturnValue(cabinet(['orders.view']))
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  const card = await screen.findByRole('region', { name: 'Нотатки' })
  expect(within(card).queryByRole('button')).not.toBeInTheDocument()
  expect(within(card).queryByRole('textbox')).not.toBeInTheDocument()
})

it.each(['confirmed', 'cancelled', 'refunded'])(
  'lets managers edit notes on a %s order',
  async (status) => {
    const original = (await orderMocks.getById()) as OrderDetail
    orderMocks.getById.mockResolvedValue({ ...original, status })
    orderMocks.updateNotes.mockResolvedValue({
      notes: 'Уточнення після продажу',
    })
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )
    const card = await screen.findByRole('region', { name: 'Нотатки' })
    await user.click(within(card).getByRole('button', { name: 'Редагувати' }))
    await user.type(
      within(card).getByRole('textbox', { name: 'Нотатки' }),
      'Уточнення після продажу',
    )
    await user.click(within(card).getByRole('button', { name: 'Зберегти' }))
    expect(
      await within(card).findByText('Уточнення після продажу'),
    ).toBeVisible()
    expect(orderMocks.updateNotes).toHaveBeenCalledWith(
      'order-1',
      'Уточнення після продажу',
      { signal: expect.any(AbortSignal) as AbortSignal },
    )
    expect(orderMocks.updateItems).not.toHaveBeenCalled()
  },
)

it('reuses the customer drawer after booking delivery and refreshes customer and prepayment policy', async () => {
  integrationMocks.list.mockResolvedValue([
    { id: 'int-1', code: 'nova_poshta', status: 'active' },
  ])
  const contact = {
    name: 'Ірина',
    phone: '+380501234567',
    settlementRef: 'city-1',
    warehouseRef: 'branch-1',
  }
  shippingMocks.get.mockResolvedValue({
    id: 'ship-1',
    integrationId: 'int-1',
    orderId: 'order-1',
    dispatchPointId: 'point-1',
    state: 'Draft',
    number: null,
    sender: contact,
    draft: {
      recipient: contact,
      parcels: [{ lengthCm: 20, widthCm: 15, heightCm: 10, weightKg: 1 }],
      declaredValueUah: 500,
      payerType: 'Recipient',
      description: 'Тест',
    },
    quoteUah: 93,
    returnEstimateUah: 93,
    codUah: 500,
    quoteAt: null,
    trackingCode: null,
    trackingStatus: null,
    lastTrackedAt: null,
    relatedNumbers: [],
    connectionId: null,
    version: 'v1',
    dispatchedAt: null,
    receivedAt: null,
    paymentState: null,
    syncProblem: null,
    trackingEnabled: true,
    events: [],
  })
  const old = {
    ...((await orderMocks.getById()) as OrderDetail),
    customerId: 'customer-1',
    customerName: 'Ірина',
  }
  const updated = { ...old, customerId: 'customer-2', customerName: 'Олена' }
  orderMocks.getById.mockResolvedValue(old)
  const money = {
    orderId: old.id,
    agreedTotalUah: 500,
    appliedUah: 0,
    outstandingUah: 500,
    netReceivedUah: 0,
    feesUah: 0,
    requiredDepositUah: 186,
    depositShortfallUah: 0,
    depositSatisfied: true,
    depositWaived: true,
    depositRequired: true,
    customerTrusted: true,
    dispatchedAt: null,
    receivedAt: null,
    returnedAt: null,
    awaitingCodReconciliation: false,
    payments: [],
    workflowState: 'Open',
    refundDueUah: 0,
    refundAllocations: [],
  }
  deliveryMocks.get.mockResolvedValue(money)
  deliveryMocks.setCustomer.mockImplementation(() => {
    const saved = {
      ...money,
      customerTrusted: false,
      depositWaived: false,
      depositSatisfied: false,
      depositShortfallUah: 186,
    }
    deliveryMocks.get.mockResolvedValue(saved)
    orderMocks.getById.mockResolvedValue(updated)
    customerMocks.getById.mockResolvedValue({
      id: 'customer-2',
      name: 'Олена',
      phone: '+380501234567',
      isActive: true,
    })
    return Promise.resolve(saved)
  })
  customerMocks.list.mockResolvedValue({
    items: [
      {
        id: 'customer-2',
        name: 'Олена',
        phone: '+380501234567',
        ordersCount: 0,
      },
    ],
    page: 1,
    pageSize: 6,
    total: 1,
  })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  await user.click(await screen.findByRole('tab', { name: /Доставка/ }))
  await screen.findByRole('region', { name: 'Стан оплати та доставки' })
  const card = screen.getByRole('region', { name: 'Клієнт' })
  await user.click(
    within(card).getByRole('button', { name: 'Змінити клієнта' }),
  )
  const drawer = await screen.findByRole('dialog', { name: 'Змінити клієнта' })
  await user.click(await within(drawer).findByRole('option', { name: /Олена/ }))
  await user.click(
    within(drawer).getByRole('button', { name: 'Призначити клієнта' }),
  )
  await waitFor(() =>
    expect(deliveryMocks.setCustomer).toHaveBeenCalledWith(
      'order-1',
      'customer-2',
    ),
  )
  await waitFor(() =>
    expect(
      screen.queryByRole('dialog', { name: 'Змінити клієнта' }),
    ).not.toBeInTheDocument(),
  )
  expect(card).toHaveTextContent('Олена')
  expect(orderMocks.setCustomer).not.toHaveBeenCalled()
  expect(deliveryMocks.get.mock.calls.length).toBeGreaterThan(1)
  expect(
    screen.getByRole('region', { name: 'Стан оплати та доставки' }),
  ).toHaveTextContent('Очікуємо оплату')
  expect(
    screen.getByRole('region', { name: 'Стан оплати та доставки' }),
  ).not.toHaveTextContent('Без передоплати')
})

it.each([true, false])(
  'keeps the header change button blocked by a live waybill (customers.manage: %s)',
  async (canEditProfile) => {
    orderMocks.getById.mockResolvedValue({
      ...confirmationOrder(),
      customerId: 'customer-1',
      customerName: 'Ірина',
    })
    if (!canEditProfile)
      vi.mocked(useCabinet).mockReturnValue(
        cabinet([
          'orders.view',
          'orders.manage',
          'parts.view',
          'customers.view',
        ]),
      )

    deliveryMocks.get.mockResolvedValue({
      orderId: 'order-1',
      agreedTotalUah: 500,
      appliedUah: 0,
      outstandingUah: 500,
      netReceivedUah: 0,
      feesUah: 0,
      requiredDepositUah: 186,
      depositShortfallUah: 0,
      depositSatisfied: true,
      depositWaived: true,
      depositRequired: true,
      customerTrusted: true,
      dispatchedAt: null,
      receivedAt: null,
      returnedAt: null,
      awaitingCodReconciliation: false,
      payments: [],
      workflowState: 'Open',
      refundDueUah: 0,
      refundAllocations: [],
    })
    integrationMocks.list.mockResolvedValue([
      { id: 'int-1', code: 'nova_poshta', status: 'active' },
    ])
    const contact = {
      name: 'Отримувач',
      phone: '+380501234567',
      warehouseRef: 'branch-1',
      settlementRef: 'city-1',
    }
    shippingMocks.get.mockResolvedValue({
      id: 'ship-1',
      integrationId: 'int-1',
      orderId: 'order-1',
      dispatchPointId: 'point-1',
      state: 'Created',
      number: '20450000000001',
      sender: contact,
      draft: {
        recipient: contact,
        parcels: [{ lengthCm: 20, widthCm: 15, heightCm: 10, weightKg: 1 }],
        declaredValueUah: 500,
        payerType: 'Recipient',
        description: 'Тест',
      },
      quoteUah: 93,
      returnEstimateUah: 93,
      codUah: 500,
      quoteAt: '2026-11-03T08:00:00Z',
      trackingCode: '1',
      trackingStatus: null,
      lastTrackedAt: null,
      relatedNumbers: [],
      connectionId: null,
      version: 'v1',
      dispatchedAt: null,
      receivedAt: null,
      paymentState: null,
      syncProblem: null,
      trackingEnabled: true,
      events: [],
    })
    render(
      <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )
    const card = await screen.findByRole('region', { name: 'Клієнт' })
    expect(card).toHaveTextContent('спочатку скасуйте створену ТТН')
    expect(
      within(card).getByRole('button', { name: 'Змінити клієнта' }),
    ).toBeDisabled()
    const edit = within(card).queryByRole('link', {
      name: 'Редагувати дані клієнта',
    })
    expect(edit).toBeNull()
    expect(deliveryMocks.setCustomer).not.toHaveBeenCalled()
    expect(orderMocks.setCustomer).not.toHaveBeenCalled()
  },
)

it('offers the same inline note editor on delivery orders', async () => {
  deliveryMocks.get.mockResolvedValue({
    orderId: 'order-1',
    agreedTotalUah: 100,
    appliedUah: 0,
    outstandingUah: 100,
    netReceivedUah: 0,
    feesUah: 0,
    requiredDepositUah: 0,
    depositShortfallUah: 0,
    depositSatisfied: true,
    depositWaived: false,
    depositRequired: false,
    customerTrusted: false,
    dispatchedAt: null,
    receivedAt: null,
    returnedAt: null,
    awaitingCodReconciliation: false,
    payments: [],
  })
  orderMocks.updateNotes.mockResolvedValue({
    notes: 'Зателефонувати перед доставкою',
  })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  await waitFor(() => expect(deliveryMocks.get).toHaveBeenCalled())
  const card = await screen.findByRole('region', { name: 'Нотатки' })
  await user.click(within(card).getByRole('button', { name: 'Редагувати' }))
  await user.type(
    within(card).getByRole('textbox', { name: 'Нотатки' }),
    'Зателефонувати перед доставкою',
  )
  await user.click(within(card).getByRole('button', { name: 'Зберегти' }))
  expect(
    await within(card).findByText('Зателефонувати перед доставкою'),
  ).toBeVisible()
})

it('discards the previous order note editor on navigation and ignores its late save', async () => {
  const first = (await orderMocks.getById()) as OrderDetail
  const second = { ...first, id: 'order-2', number: 2, notes: 'Друга нотатка' }
  let resolveSecond!: (value: OrderDetail) => void
  let resolveSave!: (value: { notes: string }) => void
  orderMocks.getById.mockImplementation((id: string) =>
    id === first.id
      ? Promise.resolve(first)
      : new Promise<OrderDetail>((resolve) => {
          resolveSecond = resolve
        }),
  )
  orderMocks.updateNotes.mockReturnValue(
    new Promise<{ notes: string }>((resolve) => {
      resolveSave = resolve
    }),
  )
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant/orders/:orderId',
        element: <OrdersScreen definition={definition} />,
      },
    ],
    { initialEntries: ['/app/garage/orders/order-1'] },
  )
  const user = userEvent.setup()
  render(<RouterProvider router={router} />)
  const card = await screen.findByRole('region', { name: 'Нотатки' })
  await user.click(within(card).getByRole('button', { name: 'Редагувати' }))
  await user.type(
    within(card).getByRole('textbox', { name: 'Нотатки' }),
    'Збережена перша',
  )
  await user.click(within(card).getByRole('button', { name: 'Зберегти' }))
  await act(() => router.navigate('/app/garage/orders/order-2'))
  expect(
    screen.queryByRole('textbox', { name: 'Нотатки' }),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole('heading', { name: 'Замовлення #1' }),
  ).not.toBeInTheDocument()
  await act(async () => {
    resolveSecond(second)
    await Promise.resolve()
  })
  expect(await screen.findByText('Друга нотатка')).toBeVisible()
  await act(async () => {
    resolveSave({ notes: 'Збережена перша' })
    await Promise.resolve()
  })
  expect(screen.getByText('Друга нотатка')).toBeVisible()
  expect(screen.queryByText('Збережена перша')).not.toBeInTheDocument()
  expect(orderMocks.updateNotes).toHaveBeenCalledTimes(1)
})

it.each(['normal', 'lost-response'])(
  'refreshes order note history after a %s save while preserving item drafts',
  async (outcome) => {
    const original = (await orderMocks.getById()) as OrderDetail
    orderMocks.getById.mockClear()
    const order: OrderDetail = {
      ...original,
      items: [
        {
          id: 'item-1',
          partId: 'part-1',
          partName: 'Ліхтар',
          partType: null,
          coverPhotoUrl: null,
          carBrand: null,
          carModel: null,
          carCode: null,
          quantity: 1,
          unitPrice: 100,
          totalPrice: 100,
        },
      ],
    }
    const saved = {
      ...order,
      notes: 'Нова нотатка',
      history: [
        {
          eventType: 'notesupdated',
          userName: 'Олена',
          createdAt: '2026-09-21T11:00:00Z',
          data: null,
        },
      ],
    }
    orderMocks.getById.mockResolvedValueOnce(order).mockResolvedValue(saved)
    if (outcome === 'normal') orderMocks.updateNotes.mockResolvedValue(saved)
    else
      orderMocks.updateNotes.mockRejectedValue({
        kind: 'network',
        message: 'Connection lost',
      })
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )
    await user.click(
      await screen.findByRole('button', { name: 'Редагувати позиції' }),
    )
    const quantity = screen.getByLabelText('Кількість Ліхтар')
    await user.clear(quantity)
    await user.type(quantity, '2')
    const card = screen.getByRole('region', { name: 'Нотатки' })
    await user.click(within(card).getByRole('button', { name: 'Редагувати' }))
    await user.type(
      within(card).getByRole('textbox', { name: 'Нотатки' }),
      'Нова нотатка',
    )
    await user.click(within(card).getByRole('button', { name: 'Зберегти' }))
    expect(await within(card).findByText('Нова нотатка')).toBeVisible()
    const history = screen.getByRole('list', { name: 'Історія замовлення' })
    expect(within(history).getByText('Нотатки оновлено')).toBeVisible()
    expect(screen.getByLabelText('Кількість Ліхтар')).toHaveValue('2')
    expect(
      screen.getByRole('button', { name: 'Зберегти позиції' }),
    ).toBeVisible()
    expect(orderMocks.updateItems).not.toHaveBeenCalled()
    expect(orderMocks.getById).toHaveBeenCalledTimes(
      outcome === 'normal' ? 1 : 2,
    )
  },
)

it('requires an explicit confirmation and lets the user cancel without changing the order', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: 'Замовлення #1' })
  await user.click(
    screen.getByRole('button', { name: 'Підтвердити замовлення' }),
  )
  expect(orderMocks.confirm).not.toHaveBeenCalled()
  const dialog = await screen.findByRole('dialog', {
    name: 'Підтвердити замовлення #1?',
  })
  expect(
    within(dialog).getByText(
      'Підтверджуючи замовлення, ви визнаєте його повністю оплаченим.',
    ),
  ).toBeVisible()
  expect(
    within(dialog).getByRole('button', { name: 'Скасувати' }),
  ).toHaveFocus()
  await user.click(within(dialog).getByRole('button', { name: 'Скасувати' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(orderMocks.confirm).not.toHaveBeenCalled()
})

const confirmationOrder = (id = 'order-1') => ({
  id,
  number: id === 'order-1' ? 1 : 2,
  status: 'pending',
  customerId: null,
  customerName: null,
  notes: null,
  items: [],
  payments: [],
  history: [],
  totalAmount: 100,
  totalPaid: 0,
  paymentCurrency: null,
  createdAt: '2026-10-22T10:00:00Z',
  createdByName: 'Олена',
})

it('keeps confirmation open while pending, prevents duplicate submits and closes after success', async () => {
  let finish!: (value: unknown) => void
  orderMocks.confirm.mockReset().mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve
    }),
  )
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: 'Замовлення #1' })
  await confirmCurrentOrder(user)
  const dialog = screen.getByRole('dialog', {
    name: 'Підтвердити замовлення #1?',
  })
  const confirm = within(dialog).getByRole('button', {
    name: 'Підтвердити замовлення',
  })
  expect(confirm).toBeDisabled()
  expect(
    within(dialog).getByRole('button', { name: 'Скасувати' }),
  ).toBeDisabled()
  expect(within(dialog).getByRole('button', { name: 'Закрити' })).toBeDisabled()
  await user.click(confirm)
  await user.keyboard('{Escape}')
  expect(dialog).toBeVisible()
  expect(orderMocks.confirm).toHaveBeenCalledOnce()
  await act(async () => {
    finish({ ...confirmationOrder(), status: 'confirmed' })
    await Promise.resolve()
  })
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
  expect(
    screen.queryByRole('button', { name: 'Підтвердити замовлення' }),
  ).not.toBeInTheDocument()
})

it('shows a confirmation failure in the dialog and allows retrying there', async () => {
  orderMocks.confirm
    .mockReset()
    .mockRejectedValueOnce({ kind: 'validation', code: 'PART_NOT_AVAILABLE' })
    .mockResolvedValueOnce({ ...confirmationOrder(), status: 'confirmed' })
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: 'Замовлення #1' })
  await confirmCurrentOrder(user)
  const dialog = screen.getByRole('dialog', {
    name: 'Підтвердити замовлення #1?',
  })
  expect(await within(dialog).findByRole('alert')).toBeVisible()
  expect(screen.getAllByRole('alert')).toHaveLength(1)
  expect(
    within(dialog).getByRole('button', { name: 'Підтвердити замовлення' }),
  ).toBeEnabled()
  await confirmCurrentOrder(user)
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
  expect(orderMocks.confirm).toHaveBeenCalledTimes(2)
})

it('does not carry an open confirmation into another order', async () => {
  orderMocks.getById.mockImplementation((id: string) =>
    Promise.resolve(confirmationOrder(id)),
  )
  const router = createMemoryRouter(
    [
      {
        path: '/app/garage/orders/:id',
        element: <OrdersScreen definition={definition} />,
      },
    ],
    { initialEntries: ['/app/garage/orders/order-1'] },
  )
  const user = userEvent.setup()
  render(<RouterProvider router={router} />)
  await screen.findByRole('heading', { name: 'Замовлення #1' })
  await user.click(
    screen.getByRole('button', { name: 'Підтвердити замовлення' }),
  )
  expect(
    await screen.findByRole('dialog', { name: 'Підтвердити замовлення #1?' }),
  ).toBeVisible()
  await act(async () => {
    await router.navigate('/app/garage/orders/order-2')
  })
  await screen.findByRole('heading', { name: 'Замовлення #2' })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(orderMocks.confirm).not.toHaveBeenCalled()
  await user.click(
    screen.getByRole('button', { name: 'Підтвердити замовлення' }),
  )
  expect(
    await screen.findByRole('dialog', { name: 'Підтвердити замовлення #2?' }),
  ).toBeVisible()
})

const refreshedDirectory = (status: string) => ({
  items: [
    {
      id: 'order-368',
      number: 368,
      status,
      customerName: 'Тестовий клієнт',
      itemCount: 1,
      partNames: ['Запчастина'],
      paymentAccountNames: status === 'confirmed' ? ['Nova Pay'] : [],
      totalAmount: 10,
      createdAt: '2026-10-30T10:00:00Z',
    },
  ],
  page: 2,
  pageSize: 20,
  total: 21,
  totalPages: 2,
})

it('refreshes background order status and payments while preserving list filters', async () => {
  vi.useFakeTimers()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  orderMocks.list.mockResolvedValueOnce(refreshedDirectory('pending'))
  orderMocks.list.mockResolvedValue(refreshedDirectory('confirmed'))
  await act(async () => {
    render(
      <MemoryRouter initialEntries={['/app/garage/orders?q=368&page=2']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )
    await Promise.resolve()
  })
  expect(screen.getByRole('link', { name: '#368' })).toBeVisible()
  expect(
    within(screen.getByRole('row', { name: /#368/ })).getByText('Очікує'),
  ).toBeVisible()
  expect(screen.getByText('платежів ще немає')).toBeVisible()
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10_000)
  })
  expect(screen.getByText('Nova Pay')).toBeVisible()
  expect(
    within(screen.getByRole('row', { name: /#368/ })).getByText('Підтверджено'),
  ).toBeVisible()
  expect(screen.getByLabelText('Пошук замовлень')).toHaveValue('368')
  expect(orderMocks.list).toHaveBeenLastCalledWith(
    { search: '368', page: 2 },
    expect.any(Object),
  )
})

it('pauses directory refresh in hidden tabs and refreshes when returning online', async () => {
  vi.useFakeTimers()
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('visible')
  orderMocks.list.mockResolvedValue(refreshedDirectory('pending'))
  let view: ReturnType<typeof render>
  await act(async () => {
    view = render(
      <MemoryRouter initialEntries={['/app/garage/orders']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )
    await Promise.resolve()
  })
  visibility.mockReturnValue('hidden')
  await act(async () => {
    await vi.advanceTimersByTimeAsync(20_000)
  })
  expect(orderMocks.list).toHaveBeenCalledTimes(1)
  visibility.mockReturnValue('visible')
  orderMocks.list.mockResolvedValue(refreshedDirectory('confirmed'))
  await act(async () => {
    fireEvent(document, new Event('visibilitychange'))
    await Promise.resolve()
  })
  expect(screen.getByText('Nova Pay')).toBeVisible()
  await act(async () => {
    fireEvent(window, new Event('online'))
    await Promise.resolve()
  })
  expect(orderMocks.list).toHaveBeenCalledTimes(3)
  view!.unmount()
  await act(async () => {
    await vi.advanceTimersByTimeAsync(20_000)
  })
  expect(orderMocks.list).toHaveBeenCalledTimes(3)
})

it('does not overlap directory requests or discard loaded rows on a refresh failure', async () => {
  vi.useFakeTimers()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  let resolve!: (value: ReturnType<typeof refreshedDirectory>) => void
  orderMocks.list.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done
    }),
  )
  await act(async () => {
    render(
      <MemoryRouter initialEntries={['/app/garage/orders']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )
    await vi.advanceTimersByTimeAsync(20_000)
  })
  expect(orderMocks.list).toHaveBeenCalledTimes(1)
  await act(async () => {
    resolve(refreshedDirectory('pending'))
    await Promise.resolve()
  })
  orderMocks.list.mockRejectedValueOnce({
    kind: 'network',
    message: 'Network unavailable',
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10_000)
  })
  expect(orderMocks.list).toHaveBeenCalledTimes(2)
  expect(screen.getByRole('link', { name: '#368' })).toBeVisible()
  orderMocks.list.mockResolvedValue(refreshedDirectory('confirmed'))
  await act(async () => {
    fireEvent(window, new Event('focus'))
    await Promise.resolve()
  })
  expect(screen.getByText('Nova Pay')).toBeVisible()
})

it('ignores an old directory response after search changes during a request', async () => {
  let resolve!: (value: ReturnType<typeof refreshedDirectory>) => void
  orderMocks.list.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done
    }),
  )
  orderMocks.list.mockResolvedValue(refreshedDirectory('confirmed'))
  render(
    <MemoryRouter initialEntries={['/app/garage/orders']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  await userEvent.type(screen.getByLabelText('Пошук замовлень'), '368')
  expect(await screen.findByText('Nova Pay')).toBeVisible()
  await act(async () => {
    resolve(refreshedDirectory('pending'))
    await Promise.resolve()
  })
  expect(screen.getByText('Nova Pay')).toBeVisible()
  expect(screen.queryByText('платежів ще немає')).not.toBeInTheDocument()
})

it('hides previously loaded order rows when a background refresh loses permission', async () => {
  vi.useFakeTimers()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  orderMocks.list.mockResolvedValueOnce(refreshedDirectory('pending'))
  orderMocks.list.mockRejectedValue({
    kind: 'forbidden',
    status: 403,
    message: 'Forbidden',
  })
  await act(async () => {
    render(
      <MemoryRouter initialEntries={['/app/garage/orders']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )
    await Promise.resolve()
  })
  expect(screen.getByRole('link', { name: '#368' })).toBeVisible()
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10_000)
  })
  expect(screen.queryByRole('link', { name: '#368' })).not.toBeInTheDocument()
})

it.each(['cancel', 'close', 'escape'] as const)(
  'opening delivery and dismissing with %s keeps ordinary confirmation available',
  async (dismiss) => {
    integrationMocks.list.mockResolvedValue([
      { id: 'int-1', code: 'nova_poshta', status: 'active' },
    ])
    deliveryMocks.configure.mockReturnValue(
      new Promise(() => {
        /* intentionally pending until the sheet is dismissed */
      }),
    )
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
        <OrdersScreen definition={definition} />
      </MemoryRouter>,
    )
    await user.click(
      await screen.findByRole('button', { name: 'Оформити доставку' }),
    )
    expect(deliveryMocks.configure).not.toHaveBeenCalled()
    const drawer = await screen.findByRole('dialog', {
      name: 'Оформлення доставки',
    })
    await user.type(within(drawer).getByLabelText('Прізвище'), 'Незбережене')
    if (dismiss === 'escape') await user.keyboard('{Escape}')
    else
      await user.click(
        within(drawer).getByRole('button', {
          name: dismiss === 'cancel' ? 'Скасувати' : 'Закрити',
        }),
      )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(
      screen.getAllByRole('button', { name: 'Підтвердити замовлення' })[0],
    ).toBeEnabled()
    expect(deliveryMocks.configure).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('region', { name: 'Стан оплати та доставки' }),
    ).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Оформити доставку' }))
    expect(await screen.findByLabelText('Прізвище')).toHaveValue('')
    expect(deliveryMocks.configure).not.toHaveBeenCalled()
  },
)

it('switches an ordinary order to delivery only after its draft is saved', async () => {
  integrationMocks.list.mockResolvedValue([
    { id: 'int-1', code: 'nova_poshta', status: 'active' },
  ])
  integrationMocks.dispatchPoints.mockResolvedValue([
    {
      id: 'point-1',
      name: 'Основна',
      isActive: true,
      isDefault: true,
      senderName: 'Тестовий Відправник',
    },
  ])
  integrationMocks.settlements.mockResolvedValue({
    items: [
      {
        ref: 'city-1',
        name: 'Львів',
        prohibitedSending: false,
        prohibitedIssuance: false,
      },
    ],
    page: 1,
    lastPage: 1,
  })
  integrationMocks.divisions.mockResolvedValue({
    items: [
      { ref: 'division-1', name: 'Відділення №1', receivingAllowed: true },
    ],
    page: 1,
    lastPage: 1,
  })
  const configured = {
    orderId: 'order-1',
    agreedTotalUah: 500,
    appliedUah: 0,
    outstandingUah: 500,
    netReceivedUah: 0,
    feesUah: 0,
    requiredDepositUah: 0,
    depositShortfallUah: 0,
    depositSatisfied: false,
    depositWaived: false,
    depositRequired: true,
    customerTrusted: false,
    dispatchedAt: null,
    receivedAt: null,
    returnedAt: null,
    awaitingCodReconciliation: false,
    payments: [],
    workflowState: 'Open',
    refundDueUah: 0,
    refundAllocations: [],
  }
  let saveDraft!: (value: unknown) => void
  deliveryMocks.configure.mockImplementation(() => {
    deliveryMocks.get.mockResolvedValue(configured)
    return Promise.resolve(configured)
  })
  shippingMocks.saveDraft.mockReturnValue(
    new Promise((resolve) => {
      saveDraft = resolve
    }),
  )
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/garage/orders/order-1']}>
      <OrdersScreen definition={definition} />
    </MemoryRouter>,
  )
  await user.click(
    await screen.findByRole('button', { name: 'Оформити доставку' }),
  )
  await user.type(screen.getByLabelText('Прізвище'), 'Тестовий')
  await user.type(screen.getByLabelText('Ім’я'), 'Отримувач')
  await user.type(screen.getByLabelText('Телефон'), '+380671234567')
  await user.type(
    screen.getByRole('combobox', { name: 'Населений пункт' }),
    'Львів',
  )
  await user.click(await screen.findByRole('button', { name: 'Львів' }))
  await waitFor(() => expect(screen.getByLabelText('Відділення')).toBeEnabled())
  await user.selectOptions(screen.getByLabelText('Відділення'), 'division-1')
  await user.type(screen.getByLabelText('Вага'), '1')
  await user.type(screen.getByLabelText('Габарити'), '20×15×10')
  await user.type(screen.getByLabelText(/Погоджена сума замовлення/), '500')
  expect(deliveryMocks.configure).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Зберегти чернетку' }))
  await waitFor(() => expect(shippingMocks.saveDraft).toHaveBeenCalledTimes(1))
  expect(
    screen.getByRole('dialog', { name: 'Оформлення доставки' }),
  ).toBeVisible()
  expect(
    screen.getByRole('button', { name: 'Зберегти чернетку' }),
  ).toBeDisabled()
  const nextDraft = {
    id: 'shipment-1',
    integrationId: 'int-1',
    orderId: 'order-1',
    state: 'Draft',
    number: null,
    draft: shippingMocks.saveDraft.mock.calls[0]![2] as ShipmentDraft,
    trackingCode: null,
    trackingStatus: null,
    dispatchedAt: null,
    receivedAt: null,
    quoteAt: null,
    quoteUah: null,
    relatedNumbers: [],
    events: [],
  }
  shippingMocks.get.mockResolvedValue(nextDraft)
  await act(async () => {
    saveDraft(nextDraft)
    await Promise.resolve()
  })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(await screen.findByRole('tab', { name: /Доставка/ })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  expect(
    screen.getByRole('region', { name: 'Стан оплати та доставки' }),
  ).toBeVisible()
  expect(
    screen.queryByRole('button', { name: 'Підтвердити замовлення' }),
  ).toBeNull()
  expect(deliveryMocks.configure).toHaveBeenCalledTimes(1)
  expect(deliveryMocks.configure).toHaveBeenCalledWith(
    'order-1',
    500,
    undefined,
  )
})
