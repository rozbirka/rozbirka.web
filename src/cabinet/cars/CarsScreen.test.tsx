import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import { carsApi } from '@/api/cars'
import { mediaApi } from '@/api/media'
import type { PlanUsageDto } from '@/api/types'
import { ToastProvider } from '@/components/app'
import { useCabinet } from '../CabinetContext'
import { tenantRequestScope } from '../tenant-request-scope'
import { CarsScreen, MediaPicker } from './CarsScreen'

/* eslint-disable @typescript-eslint/unbound-method -- Vitest mock methods are invoked only through their owning singleton. */

vi.mock('@/api/equipment', () => ({
  equipmentApi: {
    types: vi
      .fn()
      .mockResolvedValue([
        { id: 'passenger', code: 'passenger_car', name: 'Car' },
      ]),
    makes: vi.fn((_: string, query: string) => {
      if (!'bmw'.includes(query.toLowerCase())) return Promise.resolve([])
      return Promise.resolve([
        { id: 'make-bmw', equipmentTypeId: 'passenger', name: 'BMW' },
      ])
    }),
    models: vi
      .fn()
      .mockResolvedValue([{ id: 'model-x5', makeId: 'make-bmw', name: 'X5' }]),
    generations: vi.fn().mockResolvedValue([
      {
        id: 'gen-g05',
        modelId: 'model-x5',
        name: 'G05',
        yearFrom: 2018,
        yearTo: 2023,
      },
    ]),
  },
}))

vi.mock('@/api/cars', () => ({
  isCarStatus: (value: unknown) => value === 'active' || value === 'archived',
  carsApi: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    suggestByVin: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    archive: vi.fn(),
    listParts: vi.fn(),
    createExpense: vi.fn(),
    updateExpense: vi.fn(),
    removeExpense: vi.fn(),
  },
}))
vi.mock('@/api/media', () => ({
  mediaApi: {
    upload: vi.fn(),
    remove: vi.fn(),
  },
}))
vi.mock('../CabinetContext', () => ({ useCabinet: vi.fn() }))
vi.mock('../module-registry', () => ({
  cabinetModules: {
    cars: {
      key: 'cars',
      routeSegment: '/cars',
      viewPermission: 'cars.view',
      mutationPermission: 'cars.manage',
      quotaResource: 'cars',
      allowedSubscriptionStates: ['active'],
    },
    parts: {
      key: 'parts',
      routeSegment: '/parts',
      viewPermission: 'parts.view',
      mutationPermission: 'parts.manage',
      quotaResource: 'parts',
      allowedSubscriptionStates: ['active'],
    },
  },
}))

const car = {
  id: 'car-1',
  code: 'CAR-001',
  brand: 'BMW',
  model: 'X5',
  year: 2020,
  color: null,
  status: 'active',
  acquiredAt: '2026-08-01',
  partsCount: 3,
  soldPartsCount: 1,
  coverPhotoUrl: null,
  profitability: {
    invested: 12000,
    recouped: 5000,
    recoupedPercent: 42,
    partsAvailable: 2,
  },
}

const detail = {
  ...car,
  vin: 'WBAXX11010A123456',
  notes: 'Перевірено',
  createdAt: '2026-08-01T12:00:00Z',
  purchasePrice: 12000,
  photos: [],
  expenses: [],
  profitability: {
    invested: 12000,
    recouped: 5000,
    remaining: 7000,
    recoupedPercent: 42,
    partsTotal: 3,
    partsAvailable: 2,
    partsSold: 1,
  },
}

const cabinet = (
  permissions: string[],
  usageOverrides: Partial<PlanUsageDto> = {},
) => {
  const usage: PlanUsageDto = {
    cars: { used: 0, max: 5 },
    intakes: { used: 0, max: 5 },
    parts: { used: 0, max: 5 },
    users: { used: 0, max: 5 },
    cashRegisters: { used: 0, max: 5 },
    ...usageOverrides,
  }
  return {
    status: 'ready' as const,
    targetTenant: {
      id: 'tenant-1',
      name: 'Demo Yard',
      slug: 'demo',
      plan: 'active',
      planTier: 'pro',
      city: null,
      logoUrl: null,
      isActive: true,
      createdAt: '2026-08-01T00:00:00Z',
      roleName: 'owner',
      requireDeliveryDeposit: true,
      accountingCurrency: 'USD' as const,
      currencyLocked: true,
    },
    snapshot: {
      userId: 'user-1',
      tenantId: 'tenant-1',
      generation: 1,
      role: 'manager',
      permissions: new Set(permissions),
      features: new Set<string>(),
      entitlement: {
        state: 'active' as const,
        usage,
      },
      subscription: null,
    },
    error: null,
    retry: vi.fn(),
    switchTenant: vi.fn(),
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(['cars.view', 'cars.manage', 'finance.view', 'finance.manage']),
  )
  vi.mocked(carsApi.list).mockResolvedValue({
    items: [car],
    page: 2,
    pageSize: 25,
    total: 26,
    totalPages: 2,
  })
  vi.mocked(carsApi.get).mockResolvedValue(detail)
  vi.mocked(mediaApi.remove).mockResolvedValue(undefined)
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const href =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve(
            href.includes('GetModels')
              ? { Results: [{ Model_ID: 1719, Model_Name: 'X5' }] }
              : { Results: [{ MakeId: 452, MakeName: 'BMW' }] },
          ),
      })
    }),
  )
})

const chooseBmwX5 = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: 'Марка' }))
  await user.click(await screen.findByRole('option', { name: 'BMW' }))
  await user.click(screen.getByRole('button', { name: 'Модель' }))
  await user.click(await screen.findByRole('option', { name: 'X5' }))
}

it('blocks a direct create route for a view-only member', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(['cars.view', 'finance.view', 'finance.manage']),
  )
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/new']}>
      <Routes>
        <Route path="/app/:tenant/cars/new" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByRole('alert')).toHaveTextContent('Недостатньо прав')
  expect(
    screen.queryByRole('button', { name: 'Створити автомобіль' }),
  ).not.toBeInTheDocument()
})

it('requires finance.manage as well as cars.manage for the create route and action', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(['cars.view', 'cars.manage', 'finance.view']),
  )
  const { unmount } = render(
    <MemoryRouter initialEntries={['/app/demo/cars']}>
      <Routes>
        <Route path="/app/:tenant/cars" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Автомобілі' })
  expect(
    screen.queryByRole('link', { name: 'Додати автомобіль' }),
  ).not.toBeInTheDocument()
  unmount()

  render(
    <MemoryRouter initialEntries={['/app/demo/cars/new']}>
      <Routes>
        <Route path="/app/:tenant/cars/new" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByRole('alert')).toHaveTextContent('Недостатньо прав')
  expect(carsApi.create).not.toHaveBeenCalled()
})

it('applies car quota only to create while allowing existing-car operations', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(['cars.view', 'cars.manage', 'finance.view', 'finance.manage'], {
      cars: { used: 5, max: 5 },
      parts: { used: 0, max: 5 },
    }),
  )
  const { unmount } = render(
    <MemoryRouter initialEntries={['/app/demo/cars/new']}>
      <Routes>
        <Route path="/app/:tenant/cars/new" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Ліміт автомобілів вичерпано',
  )
  unmount()

  render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
        <Routes>
          <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )

  expect(await screen.findByRole('link', { name: 'Редагувати' })).toBeVisible()
  const summary = screen.getByRole('complementary', {
    name: 'Зведення автомобіля',
  })
  expect(
    within(summary).getByRole('button', { name: 'Додати витрату' }),
  ).toBeVisible()
  expect(screen.getByText('Витрат ще немає')).toBeVisible()
})

it('does not reveal server financial values without finance.view', async () => {
  vi.mocked(useCabinet).mockReturnValue(cabinet(['cars.view', 'cars.manage']))
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByRole('heading', { name: /BMW X5/ })).toBeVisible()
  expect(screen.getAllByText('CAR-001').length).toBeGreaterThan(0)
  expect(screen.queryByText('Ціна придбання')).not.toBeInTheDocument()
  expect(screen.queryByText(/12\s000/)).not.toBeInTheDocument()
  expect(screen.queryByText('Інвестовано: 12 000')).not.toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Додати витрату' }),
  ).not.toBeInTheDocument()
})

it('keeps finance management independent from cars.manage and car quota', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(['cars.view', 'finance.view', 'finance.manage'], {
      cars: { used: 5, max: 5 },
      parts: { used: 0, max: 5 },
    }),
  )
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(
    await screen.findByRole('button', { name: 'Додати витрату' }),
  ).toBeVisible()
  expect(
    screen.queryByRole('link', { name: 'Редагувати' }),
  ).not.toBeInTheDocument()
})

it('refetches authoritative detail after an expense mutation and disables duplicate submit', async () => {
  const user = userEvent.setup()
  const refreshed = {
    ...detail,
    expenses: [
      {
        id: 'expense-1',
        name: 'Транспорт',
        amount: 500,
        createdAt: '2026-08-28T12:00:00Z',
      },
    ],
    profitability: { ...detail.profitability, remaining: 7500 },
  }
  vi.mocked(carsApi.get)
    .mockResolvedValueOnce(detail)
    .mockResolvedValueOnce(refreshed)
  let resolveExpense!: (value: (typeof refreshed.expenses)[0]) => void
  const expensePending = new Promise<(typeof refreshed.expenses)[0]>(
    (resolve) => {
      resolveExpense = resolve
    },
  )
  vi.mocked(carsApi.createExpense).mockReturnValue(expensePending)
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
        <Routes>
          <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )

  await screen.findByRole('heading', { name: /BMW X5/ })
  await user.click(screen.getByRole('button', { name: 'Додати витрату' }))
  const form = within(await screen.findByRole('dialog'))
  expect(screen.getByRole('dialog')).toHaveClass('rz-sheet')
  await user.type(form.getByLabelText('Назва витрати'), 'Транспорт')
  await user.type(form.getByLabelText('Сума витрати'), '500')
  const save = form.getByRole('button', { name: 'Додати витрату' })
  await user.click(save)
  expect(save).toBeDisabled()
  await user.click(save)
  expect(carsApi.createExpense).toHaveBeenCalledTimes(1)
  resolveExpense(refreshed.expenses[0]!)
  await waitFor(() => expect(carsApi.get).toHaveBeenCalledTimes(2))
  // The refreshed figure is what profitability is judged by, so assert it on
  // the labelled stat rather than wherever the number happens to appear first.
  const remaining = await screen.findByText('До окупності')
  expect(remaining.parentElement).toHaveTextContent(/7\s500/)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Витрату додано.')
})

it('rechecks cars.view before dispatching an expense mutation', async () => {
  const currentCabinet = cabinet([
    'cars.view',
    'finance.view',
    'finance.manage',
  ])
  vi.mocked(useCabinet).mockReturnValue(currentCabinet)
  const user = userEvent.setup()
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
        <Routes>
          <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )

  await screen.findByRole('heading', { name: /BMW X5/ })
  await user.click(screen.getByRole('button', { name: 'Додати витрату' }))
  const form = within(await screen.findByRole('dialog'))
  await user.type(form.getByLabelText('Назва витрати'), 'Транспорт')
  await user.type(form.getByLabelText('Сума витрати'), '500')
  currentCabinet.snapshot.permissions.delete('cars.view')
  await user.click(form.getByRole('button', { name: 'Додати витрату' }))

  expect(carsApi.createExpense).not.toHaveBeenCalled()
})

it('edits an expense with PUT, retains the form while pending, and refetches detail', async () => {
  const user = userEvent.setup()
  const expense = {
    id: 'expense-1',
    name: 'Транспорт',
    amount: 500,
    createdAt: '2026-08-28T12:00:00Z',
  }
  const refreshed = {
    ...detail,
    expenses: [{ ...expense, name: 'Доставка', amount: 750 }],
  }
  vi.mocked(carsApi.get)
    .mockResolvedValueOnce({ ...detail, expenses: [expense] })
    .mockResolvedValueOnce(refreshed)
  let resolveUpdate!: (value: typeof expense) => void
  vi.mocked(carsApi.updateExpense).mockReturnValue(
    new Promise((resolve) => {
      resolveUpdate = resolve
    }),
  )
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
        <Routes>
          <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )

  const expensesTable = await screen.findByRole('table', {
    name: 'Витрати автомобіля',
  })
  const transportRow = within(expensesTable).getByRole('row', {
    name: /Транспорт/,
  })
  expect(
    within(transportRow).getByRole('cell', { name: /500\sUSD/ }),
  ).toBeVisible()
  await user.click(
    within(transportRow).getByRole('button', {
      name: 'Дії з витратою Транспорт',
    }),
  )
  await user.click(
    within(await screen.findByRole('menu')).getByRole('menuitem', {
      name: 'Редагувати',
    }),
  )
  const form = within(await screen.findByRole('dialog'))
  const name = form.getByLabelText('Назва витрати')
  const amount = form.getByLabelText('Сума витрати')
  await user.clear(name)
  await user.type(name, 'Доставка')
  await user.clear(amount)
  await user.type(amount, '750')
  const save = form.getByRole('button', { name: 'Зберегти витрату' })
  await user.click(save)

  expect(save).toBeDisabled()
  expect((save as HTMLButtonElement).form).toHaveAttribute('aria-busy', 'true')
  expect(carsApi.updateExpense).toHaveBeenCalledWith(
    'car-1',
    'expense-1',
    { name: 'Доставка', amount: 750 },
    expect.objectContaining({
      signal: expect.any(AbortSignal) as AbortSignal,
    }),
  )
  resolveUpdate(expense)
  await waitFor(() => expect(carsApi.get).toHaveBeenCalledTimes(2))
  const deliveryRow = await screen.findByRole('row', { name: /Доставка/ })
  expect(
    within(deliveryRow).getByRole('cell', { name: /750\sUSD/ }),
  ).toBeVisible()
  expect(screen.getByText('Разом 1 витрата')).toBeVisible()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Витрату оновлено.')
})

it('renders car identity, gallery, and VIN copy', async () => {
  const user = userEvent.setup()
  const writeText = vi
    .fn()
    .mockRejectedValueOnce(new Error('clipboard denied'))
    .mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  })
  vi.mocked(carsApi.get).mockResolvedValue({
    ...detail,
    photos: [
      {
        id: 'photo-1',
        storageKey: 'cars/photo-1',
        url: 'https://cdn.example/car.jpg',
        thumbnailUrl: 'https://cdn.example/car-thumb.jpg',
        sortOrder: 0,
      },
    ],
  })
  vi.mocked(useCabinet).mockReturnValue(cabinet(['cars.view', 'cars.manage']))
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
        <Routes>
          <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )

  // The year is part of the car's name now, not a spec row of its own.
  await screen.findByRole('heading', { name: /BMW X5/ })
  expect(screen.getAllByText(/2020/).length).toBeGreaterThan(0)
  // The large frame loads the original; the thumbnail is for the strip.
  expect(
    screen.getByAltText(/Передня частина — фото автомобіля/),
  ).toHaveAttribute('src', 'https://cdn.example/car.jpg')
  // Without parts.view the car page keeps quiet about the warehouse instead of
  // offering a link that would deny on arrival.
  expect(
    screen.queryByRole('region', { name: 'Запчастини авто' }),
  ).not.toBeInTheDocument()
  expect(carsApi.listParts).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Копіювати VIN' }))
  const failure = await screen.findByText('Не вдалося скопіювати VIN.')
  const failureToast = failure.closest<HTMLElement>('.rz-toast')!
  expect(failureToast).toHaveAttribute('role', 'alert')
  expect(failure.closest('.rz-notice')).toBeNull()
  await user.click(within(failureToast).getByRole('button'))
  await user.click(screen.getByRole('button', { name: 'Копіювати VIN' }))
  expect(writeText).toHaveBeenCalledWith('WBAXX11010A123456')
  expect(await screen.findByRole('status')).toHaveTextContent(
    'VIN скопійовано.',
  )
})

it('links to the warehouse filtered by this car without duplicating its parts list', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(['cars.view', 'cars.manage', 'parts.view']),
  )
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByRole('link', { name: 'Усі 3 →' })).toHaveAttribute(
    'href',
    '/app/demo/parts?car_ids=car-1',
  )
  expect(
    screen.queryByRole('region', { name: 'Запчастини авто' }),
  ).not.toBeInTheDocument()
  expect(carsApi.listParts).not.toHaveBeenCalled()
})

it('retains successful files when another media upload fails and reports that file', async () => {
  const user = userEvent.setup()
  vi.mocked(mediaApi.upload)
    .mockResolvedValueOnce({
      storageKey: 'pending/cars/ok',
      url: 'https://cdn.example/ok.jpg',
    })
    .mockRejectedValueOnce({
      kind: 'validation',
      code: 'INVALID_FILE_TYPE',
      message: 'Unsupported file type.',
    })
    .mockRejectedValueOnce({
      kind: 'validation',
      code: 'FILE_TOO_LARGE',
      message: 'File too large.',
    })
  function Harness() {
    const [items, setItems] = useState<{ storageKey: string; url: string }[]>(
      [],
    )
    return <MediaPicker entityType="cars" items={items} onChange={setItems} />
  }
  render(<Harness />)

  expect(screen.getByText('Вибрати фото')).toBeVisible()
  await user.upload(screen.getByLabelText('Додати фото'), [
    new File(['ok'], 'ok.jpg', { type: 'image/jpeg' }),
    new File(['bad'], 'bad.heic', { type: 'image/heic' }),
    new File(['large'], 'large.jpg', { type: 'image/jpeg' }),
  ])

  expect(
    await screen.findByRole('img', { name: 'Попередній перегляд фото' }),
  ).toHaveAttribute('src', 'https://cdn.example/ok.jpg')
  expect(screen.getByText('ok.jpg')).toBeVisible()
  const errors = within(screen.getByRole('alert')).getAllByRole('listitem')
  expect(errors).toHaveLength(2)
  expect(errors[0]).toHaveTextContent(
    'bad.heic: Цей формат файлу не підтримується.',
  )
  expect(errors[1]).toHaveTextContent(
    'large.jpg: Файл перевищує дозволений розмір.',
  )
})

it('previews selected media before its upload finishes', async () => {
  const user = userEvent.setup()
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:selected-photo'),
  })
  let finishUpload!: (value: { storageKey: string; url: string }) => void
  vi.mocked(mediaApi.upload).mockImplementation(
    () =>
      new Promise((resolve) => {
        finishUpload = resolve
      }),
  )
  function Harness() {
    const [items, setItems] = useState<{ storageKey: string; url: string }[]>(
      [],
    )
    return <MediaPicker entityType="cars" items={items} onChange={setItems} />
  }
  render(<Harness />)

  await user.upload(
    screen.getByLabelText('Додати фото'),
    new File(['photo'], 'selected.jpg', { type: 'image/jpeg' }),
  )

  expect(
    screen.getByRole('img', { name: 'Попередній перегляд selected.jpg' }),
  ).toHaveAttribute('src', 'blob:selected-photo')
  finishUpload({
    storageKey: 'pending/cars/selected',
    url: 'https://cdn.example/selected.jpg',
  })
})

it('chooses make and model from inline lists and keeps photos local until submit', async () => {
  const user = userEvent.setup()
  const externalFetch = vi.fn()
  vi.stubGlobal('fetch', externalFetch)
  vi.mocked(mediaApi.upload).mockResolvedValue({
    storageKey: 'pending/cars/photo',
    url: 'https://cdn.example/photo.jpg',
  })
  vi.mocked(carsApi.create).mockResolvedValue(detail)

  render(
    <MemoryRouter initialEntries={['/app/demo/cars/new']}>
      <Routes>
        <Route path="/app/:tenant/cars/new" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(screen.getByText('Додаткові витрати')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Марка' }))
  expect(screen.getByRole('dialog', { name: 'Марка' })).toBeVisible()
  expect(await screen.findByRole('listbox', { name: 'Марка' })).toBeVisible()
  await screen.findByRole('option', { name: 'BMW' })
  const makeSearch = screen.getByRole('searchbox', { name: 'Пошук: Марка' })
  await user.type(makeSearch, 'no such make')
  expect(await screen.findByText('Нічого не знайдено.')).toBeVisible()
  await user.clear(makeSearch)
  await user.type(makeSearch, 'bmw')
  await user.click(await screen.findByRole('option', { name: 'BMW' }))
  await user.click(screen.getByRole('button', { name: 'Модель' }))
  expect(await screen.findByRole('listbox', { name: 'Модель' })).toBeVisible()
  await user.click(await screen.findByRole('option', { name: 'X5' }))
  await user.click(screen.getByRole('button', { name: 'Покоління / кузов' }))
  await user.click(await screen.findByRole('option', { name: 'G05' }))

  const photo = new File(['photo'], 'photo.jpg', { type: 'image/jpeg' })
  await user.upload(screen.getByLabelText('Додати фото'), photo)
  expect(await screen.findByText('photo.jpg')).toBeVisible()
  expect(mediaApi.upload).not.toHaveBeenCalled()

  await user.type(screen.getByRole('textbox', { name: 'Код' }), 'CAR-001')
  await user.type(screen.getByRole('textbox', { name: 'Рік' }), '2020')
  await user.type(
    screen.getByRole('textbox', { name: 'Ціна придбання' }),
    '12000',
  )
  await user.click(
    screen.getAllByRole('button', { name: 'Створити автомобіль' })[0]!,
  )

  await waitFor(() =>
    expect(mediaApi.upload).toHaveBeenCalledWith(
      photo,
      'cars',
      expect.objectContaining({
        signal: expect.any(AbortSignal) as AbortSignal,
      }),
    ),
  )
  expect(externalFetch).not.toHaveBeenCalled()
  expect(carsApi.create).toHaveBeenCalledWith(
    expect.objectContaining({
      brand: 'BMW',
      model: 'X5',
      makeId: 'make-bmw',
      modelId: 'model-x5',
      generationId: 'gen-g05',
      photoKeys: ['pending/cars/photo'],
    }),
    expect.anything(),
  )
})

it('fills the confirmed Mercedes version and powertrain in the create form', async () => {
  const user = userEvent.setup()
  vi.mocked(carsApi.suggestByVin).mockResolvedValue({
    make: {
      id: 'make-mb',
      equipmentTypeId: 'passenger',
      name: 'Mercedes-Benz',
    },
    model: { id: 'model-gle', makeId: 'make-mb', name: 'GLE' },
    generation: {
      id: 'gen-model-gle',
      modelId: 'model-gle',
      name: 'GLE Coupé C292 (2015-2019)',
    },
    version: '500 4MATIC',
    engine: 'M 278.928',
    driveType: 'AWD',
  })
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/new']}>
      <Routes>
        <Route path="/app/:tenant/cars/new" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  await user.type(
    screen.getByRole('textbox', { name: 'VIN' }),
    'WDC2923731A060745',
  )
  await user.click(screen.getByRole('button', { name: 'Підібрати за VIN' }))

  expect(await screen.findByDisplayValue('500 4MATIC')).toBe(
    screen.getByRole('textbox', { name: 'Версія авто' }),
  )
  expect(screen.getByRole('textbox', { name: 'Двигун' })).toHaveValue(
    'M 278.928',
  )
  expect(screen.getByRole('textbox', { name: 'Тип приводу' })).toHaveValue(
    'AWD',
  )
  expect(screen.getByRole('textbox', { name: 'Рік' })).toHaveValue('')

  const engine = screen.getByRole('textbox', { name: 'Двигун' })
  await user.clear(engine)
  await user.type(engine, 'Введено вручну')
  vi.mocked(carsApi.suggestByVin).mockResolvedValue({
    make: {
      id: 'make-mitsubishi',
      equipmentTypeId: 'passenger',
      name: 'Mitsubishi',
    },
    model: { id: 'model-lancer', makeId: 'make-mitsubishi', name: 'Lancer' },
    generation: {
      id: 'gen-model-lancer',
      modelId: 'model-lancer',
      name: 'Lancer IX CS (2003-2008)',
    },
    modelYear: 2006,
    version: '1.6',
    engine: '4G18',
    driveType: 'FWD',
  })
  const vin = screen.getByRole('textbox', { name: 'VIN' })
  await user.clear(vin)
  expect(screen.getByRole('textbox', { name: 'Версія авто' })).toHaveValue('')
  expect(screen.getByRole('textbox', { name: 'Тип приводу' })).toHaveValue('')
  await user.type(vin, 'JMBSNCS3A6U022745')
  await user.click(screen.getByRole('button', { name: 'Підібрати за VIN' }))
  expect(await screen.findByDisplayValue('FWD')).toBe(
    screen.getByRole('textbox', { name: 'Тип приводу' }),
  )
  expect(screen.getByRole('textbox', { name: 'Версія авто' })).toHaveValue(
    '1.6',
  )
  expect(screen.getByRole('textbox', { name: 'Рік' })).toHaveValue('2006')
  expect(engine).toHaveValue('Введено вручну')
})

it.each([
  { initialYear: '', expectedYear: '2027' },
  { initialYear: '2026', expectedYear: '2026' },
])(
  'uses the VIN year only when the car year is blank ($initialYear)',
  async ({ initialYear, expectedYear }) => {
    const user = userEvent.setup()
    vi.mocked(carsApi.suggestByVin).mockResolvedValue({
      modelYear: 2027,
      make: { id: 'make-audi', equipmentTypeId: 'passenger', name: 'Audi' },
      model: { id: 'model-q8', makeId: 'make-audi', name: 'Q8' },
      generation: {
        id: 'gen-model-q8',
        modelId: 'model-q8',
        name: 'Q8 4M / 4MN (2018–)',
      },
    })
    vi.mocked(carsApi.create).mockResolvedValue(detail)
    render(
      <MemoryRouter initialEntries={['/app/demo/cars/new']}>
        <Routes>
          <Route path="/app/:tenant/cars/new" element={<CarsScreen />} />
        </Routes>
      </MemoryRouter>,
    )

    const year = screen.getByRole('textbox', { name: 'Рік' })
    if (initialYear) await user.type(year, initialYear)
    const lookup = screen.getByRole('button', { name: 'Підібрати за VIN' })
    expect(lookup).toBeDisabled()
    await user.type(
      screen.getByRole('textbox', { name: 'VIN' }),
      'wauzzzf10vd013555',
    )
    await user.click(lookup)
    expect(await screen.findByText('Авто знайдено в довіднику.')).toBeVisible()
    expect(carsApi.suggestByVin).toHaveBeenCalledWith(
      'WAUZZZF10VD013555',
      expect.objectContaining({
        signal: expect.any(AbortSignal) as AbortSignal,
      }),
    )
    expect(
      screen.getByRole('button', { name: 'Покоління / кузов' }),
    ).toHaveTextContent('Q8 4M / 4MN (2018–)')

    await user.type(screen.getByRole('textbox', { name: 'Код' }), 'CAR-002')
    expect(year).toHaveValue(expectedYear)
    await user.type(
      screen.getByRole('textbox', { name: 'Ціна придбання' }),
      '12000',
    )
    await user.click(
      screen.getAllByRole('button', { name: 'Створити автомобіль' })[0]!,
    )

    expect(carsApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        brand: 'Audi',
        model: 'Q8',
        makeId: 'make-audi',
        modelId: 'model-q8',
        generationId: 'gen-model-q8',
        year: Number(expectedYear),
      }),
      expect.anything(),
    )
  },
)

it('fills the known make and year when VIN lookup has no model', async () => {
  const user = userEvent.setup()
  vi.mocked(carsApi.suggestByVin).mockResolvedValue({
    make: { id: 'make-bmw', equipmentTypeId: 'passenger', name: 'BMW' },
    model: null,
    generation: null,
    modelYear: 2020,
  })
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/new']}>
      <Routes>
        <Route path="/app/:tenant/cars/new" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  await user.type(
    screen.getByRole('textbox', { name: 'VIN' }),
    '5UXCR6C0XL9B55853',
  )
  await user.click(screen.getByRole('button', { name: 'Підібрати за VIN' }))

  expect(
    await screen.findByText('Марку знайдено. Виберіть модель вручну.'),
  ).toBeVisible()
  expect(screen.getByRole('button', { name: 'Марка' })).toHaveTextContent('BMW')
  expect(screen.getByRole('textbox', { name: 'Рік' })).toHaveValue('2020')
  expect(
    screen.getByRole('button', { name: 'Покоління / кузов' }),
  ).toBeDisabled()
})

it('allows pending car media upload and removal when the car quota is full', async () => {
  const currentCabinet = cabinet(
    ['cars.view', 'cars.manage', 'finance.manage'],
    { cars: { used: 5, max: 5 } },
  )
  vi.mocked(useCabinet).mockReturnValue(currentCabinet)
  vi.mocked(mediaApi.upload).mockResolvedValue({
    storageKey: 'pending/cars/photo',
    url: 'https://cdn.example/photo.jpg',
  })
  const user = userEvent.setup()
  function Harness() {
    const [items, setItems] = useState<{ storageKey: string; url: string }[]>(
      [],
    )
    return <MediaPicker entityType="cars" items={items} onChange={setItems} />
  }
  render(<Harness />)

  await user.upload(
    screen.getByLabelText('Додати фото'),
    new File(['photo'], 'photo.jpg', { type: 'image/jpeg' }),
  )
  await screen.findByRole('img', { name: 'Попередній перегляд фото' })
  await user.click(screen.getByRole('button', { name: 'Прибрати фото' }))

  expect(mediaApi.upload).toHaveBeenCalledOnce()
  expect(mediaApi.remove).toHaveBeenCalledOnce()
})

it('retries only remaining initial expenses after partial failure without recreating the car', async () => {
  const user = userEvent.setup()
  vi.mocked(carsApi.create).mockResolvedValue(detail)
  vi.mocked(carsApi.createExpense)
    .mockResolvedValueOnce({
      id: 'expense-1',
      name: 'Доставка',
      amount: 500,
      createdAt: '2026-08-28T12:00:00Z',
    })
    .mockRejectedValueOnce({
      kind: 'conflict',
      message: 'Витрата вже існує.',
    })
    .mockRejectedValueOnce({ kind: 'conflict', message: 'Still unavailable' })
    .mockResolvedValueOnce({
      id: 'expense-2',
      name: 'Мито',
      amount: 250,
      createdAt: '2026-08-28T12:01:00Z',
    })
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/app/demo/cars/new']}>
        <Routes>
          <Route path="/app/:tenant/cars/new" element={<CarsScreen />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )

  await user.type(screen.getByRole('textbox', { name: 'Код' }), 'CAR-001')
  await chooseBmwX5(user)
  await user.type(screen.getByRole('textbox', { name: 'Рік' }), '2020')
  await user.type(
    screen.getByRole('textbox', { name: 'Ціна придбання' }),
    '12000',
  )
  await user.click(screen.getByRole('button', { name: 'Додати витрату' }))
  await user.type(screen.getByLabelText('Назва витрати 1'), 'Доставка')
  await user.type(screen.getByLabelText('Сума витрати 1'), '500')
  await user.click(screen.getByRole('button', { name: 'Додати витрату' }))
  await user.type(screen.getByLabelText('Назва витрати 2'), 'Мито')
  await user.type(screen.getByLabelText('Сума витрати 2'), '250')
  await user.click(
    screen.getAllByRole('button', { name: 'Створити автомобіль' })[0]!,
  )

  await waitFor(() => expect(carsApi.create).toHaveBeenCalledTimes(1))
  expect(carsApi.createExpense).toHaveBeenCalledWith(
    'car-1',
    { name: 'Доставка', amount: 500 },
    expect.objectContaining({
      signal: expect.any(AbortSignal) as AbortSignal,
    }),
  )
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Автомобіль створено, але не всі витрати збережено: Не вдалося виконати дію через конфлікт даних. Виправте дані витрати й надішліть форму ще раз — автомобіль не створиться повторно.',
  )
  expect(
    screen.getByRole('link', { name: 'Відкрити автомобіль' }),
  ).toHaveAttribute('href', '/app/demo/cars/car-1')
  const confirmation = screen.getByText(
    'Автомобіль створено. Решту витрат можна додати на його сторінці.',
  )
  expect(confirmation.closest('.rz-toast')).toHaveAttribute('role', 'status')
  await user.click(screen.getByRole('button', { name: 'Закрити сповіщення' }))
  expect(
    screen.queryByText(
      'Автомобіль створено. Решту витрат можна додати на його сторінці.',
    ),
  ).toBeNull()
  expect(
    screen.getByRole('link', { name: 'Відкрити автомобіль' }),
  ).toBeVisible()

  await user.click(
    screen.getAllByRole('button', { name: 'Створити автомобіль' })[0]!,
  )
  await waitFor(() => expect(carsApi.createExpense).toHaveBeenCalledTimes(3))
  expect(carsApi.create).toHaveBeenCalledTimes(1)
  await waitFor(() =>
    expect(
      screen.getAllByRole('button', { name: 'Створити автомобіль' })[0],
    ).toBeEnabled(),
  )
  expect(document.querySelector('.rz-toast')).toBeNull()
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Автомобіль створено, але не всі витрати збережено:',
  )
  await user.click(
    screen.getAllByRole('button', { name: 'Створити автомобіль' })[0]!,
  )
  await waitFor(() => expect(carsApi.createExpense).toHaveBeenCalledTimes(4))
  expect(carsApi.create).toHaveBeenCalledOnce()
  expect(carsApi.createExpense).toHaveBeenNthCalledWith(
    4,
    'car-1',
    { name: 'Мито', amount: 250 },
    expect.objectContaining({
      signal: expect.any(AbortSignal) as AbortSignal,
    }),
  )
})

it.each(['navigation', 'tenant-change'] as const)(
  'does not announce car creation after %s while an initial expense is pending',
  async (leave) => {
    const user = userEvent.setup()
    vi.mocked(carsApi.create).mockResolvedValue(detail)
    let failExpense!: (reason: unknown) => void
    const response = new Promise<never>((_resolve, reject) => {
      failExpense = reject
    })
    vi.mocked(carsApi.createExpense).mockReturnValue(response)
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/app/demo/cars/new']}>
          <Link to="/left">Leave form</Link>
          <Routes>
            <Route path="/app/:tenant/cars/new" element={<CarsScreen />} />
            <Route path="/left" element={<p>Left form</p>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>,
    )
    await user.type(screen.getByRole('textbox', { name: 'Код' }), 'CAR-001')
    await chooseBmwX5(user)
    await user.type(screen.getByRole('textbox', { name: 'Рік' }), '2020')
    await user.type(
      screen.getByRole('textbox', { name: 'Ціна придбання' }),
      '12000',
    )
    await user.click(screen.getByRole('button', { name: 'Додати витрату' }))
    await user.type(screen.getByLabelText('Назва витрати 1'), 'Доставка')
    await user.type(screen.getByLabelText('Сума витрати 1'), '500')
    await user.click(
      screen.getAllByRole('button', { name: 'Створити автомобіль' })[0]!,
    )
    await waitFor(() => expect(carsApi.createExpense).toHaveBeenCalledOnce())
    if (leave === 'navigation')
      await user.click(screen.getByRole('link', { name: 'Leave form' }))
    else tenantRequestScope.rotate()
    await act(async () => {
      failExpense({ kind: 'conflict' })
      await response.catch(() => undefined)
    })
    expect(document.querySelector('.rz-toast')).toBeNull()
  },
)

it('keeps an existing-car expense failure inline without a creation confirmation', async () => {
  const user = userEvent.setup()
  vi.mocked(carsApi.createExpense).mockRejectedValue({ kind: 'conflict' })
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
        <Routes>
          <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )
  await user.click(
    await screen.findByRole('button', { name: 'Додати витрату' }),
  )
  const form = within(await screen.findByRole('dialog'))
  await user.type(form.getByLabelText('Назва витрати'), 'Доставка')
  await user.type(form.getByLabelText('Сума витрати'), '500')
  await user.click(form.getByRole('button', { name: 'Додати витрату' }))
  expect(await form.findByRole('alert')).toHaveClass('rz-notice--danger')
  expect(form.getByLabelText('Назва витрати')).toHaveValue('Доставка')
  expect(document.querySelector('.rz-toast')).toBeNull()
  expect(carsApi.create).not.toHaveBeenCalled()
})

it('validates every initial expense before creating the car', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/new']}>
      <Routes>
        <Route path="/app/:tenant/cars/new" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  await user.type(screen.getByRole('textbox', { name: 'Код' }), 'CAR-001')
  await chooseBmwX5(user)
  await user.type(screen.getByRole('textbox', { name: 'Рік' }), '2020')
  await user.type(
    screen.getByRole('textbox', { name: 'Ціна придбання' }),
    '12000',
  )
  await user.click(screen.getByRole('button', { name: 'Додати витрату' }))
  await user.type(screen.getByLabelText('Назва витрати 1'), 'Доставка')
  await user.click(
    screen.getAllByRole('button', { name: 'Створити автомобіль' })[0]!,
  )

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Перевірте правильність додаткових витрат. Кожна потребує назви до 200 символів і суми більшої за нуль.',
  )
  expect(carsApi.create).not.toHaveBeenCalled()
})

it('rechecks the latest car permission before dispatching create', async () => {
  const currentCabinet = cabinet([
    'cars.view',
    'cars.manage',
    'finance.view',
    'finance.manage',
  ])
  vi.mocked(useCabinet).mockReturnValue(currentCabinet)
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/new']}>
      <Routes>
        <Route path="/app/:tenant/cars/new" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  await user.type(screen.getByRole('textbox', { name: 'Код' }), 'CAR-001')
  await chooseBmwX5(user)
  await user.type(screen.getByRole('textbox', { name: 'Рік' }), '2020')
  await user.type(
    screen.getByRole('textbox', { name: 'Ціна придбання' }),
    '12000',
  )
  currentCabinet.snapshot.permissions.delete('cars.manage')
  await user.click(
    screen.getAllByRole('button', { name: 'Створити автомобіль' })[0]!,
  )

  expect(carsApi.create).not.toHaveBeenCalled()
})

it('rechecks finance.manage before dispatching a car edit with purchasePrice', async () => {
  const currentCabinet = cabinet(['cars.view', 'cars.manage', 'finance.manage'])
  vi.mocked(useCabinet).mockReturnValue(currentCabinet)
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1/edit']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId/edit" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  await screen.findByDisplayValue('CAR-001')
  currentCabinet.snapshot.permissions.delete('finance.manage')
  await user.click(
    screen.getAllByRole('button', { name: 'Зберегти зміни' })[0]!,
  )

  expect(carsApi.update).not.toHaveBeenCalled()
})

it('allows a manager to edit non-financial car fields without submitting purchasePrice', async () => {
  vi.mocked(useCabinet).mockReturnValue(
    cabinet(['cars.view', 'cars.manage', 'finance.view']),
  )
  vi.mocked(carsApi.update).mockResolvedValue(detail)
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1/edit']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId/edit" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  await screen.findByDisplayValue('CAR-001')
  expect(screen.getByRole('textbox', { name: 'Ціна придбання' })).toBeDisabled()
  const notes = screen.getByRole('textbox', { name: 'Нотатки' })
  await user.clear(notes)
  await user.type(notes, 'Оновлено менеджером')
  await user.click(
    screen.getAllByRole('button', { name: 'Зберегти зміни' })[0]!,
  )

  await waitFor(() => expect(carsApi.update).toHaveBeenCalledOnce())
  const request = vi.mocked(carsApi.update).mock.calls[0]?.[1]
  expect(request).toMatchObject({ notes: 'Оновлено менеджером' })
  expect(request).not.toHaveProperty('purchasePrice')
  expect(carsApi.update).toHaveBeenCalledWith(
    'car-1',
    request,
    expect.objectContaining({
      signal: expect.any(AbortSignal) as AbortSignal,
    }),
  )
})

it('edits photos as a draft and saves removal and cover selection without media deletes', async () => {
  const user = userEvent.setup()
  vi.mocked(carsApi.get).mockResolvedValue({
    ...detail,
    photos: [1, 2].map((n) => ({
      id: `photo-${n}`,
      storageKey: `cars/photo-${n}`,
      url: `/photo-${n}.jpg`,
      thumbnailUrl: `/thumb-${n}.jpg`,
      sortOrder: n - 1,
    })),
  })
  vi.mocked(carsApi.update).mockResolvedValue(detail)
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1/edit']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId/edit" element={<CarsScreen />} />
        <Route path="/app/:tenant/cars/:carId" element={<p>Saved</p>} />
      </Routes>
    </MemoryRouter>,
  )
  await screen.findByRole('img', { name: 'Поточне фото автомобіля 1' })
  expect(screen.getByLabelText('Додати фото')).toBeEnabled()
  await user.click(
    screen.getByRole('button', { name: 'Зробити обкладинкою фото 2' }),
  )
  await user.click(screen.getByRole('button', { name: 'Прибрати фото 2' }))
  expect(carsApi.update).not.toHaveBeenCalled()
  expect(mediaApi.remove).not.toHaveBeenCalled()
  await user.click(
    screen.getAllByRole('button', { name: 'Зберегти зміни' })[0]!,
  )
  await waitFor(() =>
    expect(carsApi.update).toHaveBeenCalledWith(
      'car-1',
      expect.objectContaining({ photoKeys: ['cars/photo-2'] }),
      expect.anything(),
    ),
  )
})

it('loads URL-backed car search and displays the server profitability unchanged', async () => {
  render(
    <MemoryRouter
      initialEntries={[
        '/app/demo/cars?search=BMW&status=active&page=2&pageSize=25',
      ]}
    >
      <Routes>
        <Route path="/app/:tenant/cars" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(
    await screen.findByRole('heading', { name: 'Автомобілі' }),
  ).toBeVisible()
  // The row states what came back and how far that is in figures; the bar
  // beside the percentage is decoration, so it carries no duplicate reading.
  const table = await screen.findByRole('table', { name: 'Список автомобілів' })
  const link = within(table).getByRole('link', { name: 'BMW X5 · 2020' })
  expect(link).toHaveAttribute('href', '/app/demo/cars/car-1')
  const row = link.closest('tr')!
  expect(row).toHaveTextContent('CAR-001')
  expect(row).toHaveTextContent(/5\s000/)
  expect(row).toHaveTextContent('42 %')
  expect(within(row).getByRole('cell', { name: '3' })).toBeVisible()
  expect(within(row).getByRole('cell', { name: '1' })).toBeVisible()
  expect(carsApi.list).toHaveBeenCalledWith(
    { search: 'BMW', status: 'active', page: 2, pageSize: 25 },
    expect.anything(),
  )
})

it('accepts an unbounded positive page while limiting pageSize to 100', async () => {
  render(
    <MemoryRouter initialEntries={['/app/demo/cars?page=101&pageSize=101']}>
      <Routes>
        <Route path="/app/:tenant/cars" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  await screen.findByRole('heading', { name: 'Автомобілі' })
  expect(carsApi.list).toHaveBeenCalledWith(
    { search: undefined, status: undefined, page: 101, pageSize: 20 },
    expect.anything(),
  )
})

it('writes a changed search to the URL before requesting the server list', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/demo/cars']}>
      <Routes>
        <Route path="/app/:tenant/cars" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  const search = await screen.findByLabelText('Пошук автомобілів')
  await user.type(search, 'BMW')
  await user.click(screen.getByRole('button', { name: 'Шукати' }))

  await waitFor(() =>
    expect(carsApi.list).toHaveBeenLastCalledWith(
      { search: 'BMW', status: undefined, page: 1, pageSize: 20 },
      expect.anything(),
    ),
  )
})

it('searches an internal car code while typing and clears it without submitting', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/demo/cars?page=2&status=active']}>
      <Routes>
        <Route path="/app/:tenant/cars" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )
  const input = await screen.findByLabelText('Пошук автомобілів')
  await user.type(input, 'Model Y 2023 Blue 7369 ')
  expect(input).toHaveValue('Model Y 2023 Blue 7369 ')
  await waitFor(() =>
    expect(carsApi.list).toHaveBeenLastCalledWith(
      {
        search: 'Model Y 2023 Blue 7369',
        status: 'active',
        page: 1,
        pageSize: 20,
      },
      expect.anything(),
    ),
  )
  await user.clear(input)
  await waitFor(() =>
    expect(carsApi.list).toHaveBeenLastCalledWith(
      { search: undefined, status: 'active', page: 1, pageSize: 20 },
      expect.anything(),
    ),
  )
})

it('ignores an older car-code search that resolves after the latest search', async () => {
  const user = userEvent.setup()
  const { container } = render(
    <MemoryRouter initialEntries={['/app/demo/cars']}>
      <Routes>
        <Route path="/app/:tenant/cars" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )
  await screen.findByRole('table', { name: 'Список автомобілів' })
  const input = screen.getByLabelText('Пошук автомобілів')
  type Result = Awaited<ReturnType<typeof carsApi.list>>
  let resolveOld!: (value: Result) => void
  let resolveNew!: (value: Result) => void
  const oldRequest = new Promise<Result>((resolve) => {
    resolveOld = resolve
  })
  const newRequest = new Promise<Result>((resolve) => {
    resolveNew = resolve
  })
  vi.mocked(carsApi.list)
    .mockReturnValueOnce(oldRequest)
    .mockReturnValueOnce(newRequest)
  await user.type(input, '73')
  await act(async () => {
    resolveNew({ items: [], page: 1, pageSize: 20, total: 0, totalPages: 0 })
    await newRequest
  })
  expect(container.querySelector('[data-loading-layout]')).toBeNull()
  await act(async () => {
    resolveOld({ items: [], page: 1, pageSize: 20, total: 0, totalPages: 0 })
    await oldRequest
  })
  expect(container.querySelector('[data-loading-layout]')).toBeNull()
  expect(input).toHaveValue('73')
})

it('returns to the previous screen with one Back after typing a full internal car code', async () => {
  const user = userEvent.setup()
  function Back() {
    const navigate = useNavigate()
    return <button onClick={() => void navigate(-1)}>Previous screen</button>
  }
  render(
    <MemoryRouter
      initialEntries={['/app/demo/dashboard', '/app/demo/cars']}
      initialIndex={1}
    >
      <Routes>
        <Route
          path="/app/:tenant/dashboard"
          element={<p>Dashboard destination</p>}
        />
        <Route
          path="/app/:tenant/cars"
          element={
            <>
              <CarsScreen />
              <Back />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
  await user.type(
    await screen.findByLabelText('Пошук автомобілів'),
    'Model Y 2023 Blue 7369',
  )
  await user.click(screen.getByRole('button', { name: 'Previous screen' }))
  expect(screen.getByText('Dashboard destination')).toBeVisible()
})

it('reads a paid-off car as profit rather than a negative remainder', async () => {
  vi.mocked(carsApi.get).mockResolvedValue({
    ...detail,
    profitability: {
      ...detail.profitability,
      invested: 10380,
      recouped: 11537,
      remaining: -1157,
      recoupedPercent: 111,
    },
  })
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByText('Прибуток')).toBeVisible()
  expect(screen.getAllByText(/1\s157/).length).toBeGreaterThan(0)
  expect(screen.queryByText('Лишилось')).not.toBeInTheDocument()
  expect(
    screen.getByRole('progressbar', { name: /Окупність/ }),
  ).toHaveAttribute('aria-valuenow', '111')
})

it('keeps destructive car actions out of the header row', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByRole('link', { name: 'Редагувати' })).toBeVisible()
  expect(
    screen.queryByRole('button', { name: 'Видалити' }),
  ).not.toBeInTheDocument()

  await user.click(
    screen.getByRole('button', { name: 'Інші дії з автомобілем' }),
  )
  const menu = await screen.findByRole('menu')
  expect(
    within(menu).getByRole('menuitem', { name: 'Архівувати' }),
  ).toBeVisible()
  expect(
    within(menu).getByRole('menuitem', { name: 'Видалити автомобіль' }),
  ).toBeVisible()
})

it('says which shots are missing when a car has no photos yet', async () => {
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  const photos = await screen.findByRole('region', { name: 'Фото' })
  expect(photos).toHaveTextContent('Фото цього авто ще немає.')
  expect(photos).toHaveTextContent(/передня частина, задня чверть, бік/)
  expect(
    within(photos).queryByRole('button', { name: /відкрити/ }),
  ).not.toBeInTheDocument()
})

it('opens the gallery viewer and pages through the shots', async () => {
  const user = userEvent.setup()
  vi.mocked(carsApi.get).mockResolvedValue({
    ...detail,
    photos: [
      {
        id: 'photo-1',
        storageKey: 'cars/photo-1',
        url: 'https://cdn.example/front.jpg',
        thumbnailUrl: 'https://cdn.example/front-thumb.jpg',
        sortOrder: 0,
      },
      {
        id: 'photo-2',
        storageKey: 'cars/photo-2',
        url: 'https://cdn.example/rear.jpg',
        thumbnailUrl: 'https://cdn.example/rear-thumb.jpg',
        sortOrder: 1,
      },
    ],
  })
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  await user.click(
    await screen.findByRole('button', {
      name: 'Передня частина — фото автомобіля CAR-001 — відкрити на весь екран',
    }),
  )
  const viewer = await screen.findByRole('dialog')
  expect(
    within(viewer).getByAltText('Передня частина — фото автомобіля CAR-001'),
  ).toHaveAttribute('src', 'https://cdn.example/front.jpg')
  expect(viewer).toHaveTextContent('1 / 2')

  await user.click(
    within(viewer).getByRole('button', { name: 'Наступне фото' }),
  )
  expect(
    within(viewer).getByAltText('Задня чверть — фото автомобіля CAR-001'),
  ).toHaveAttribute('src', 'https://cdn.example/rear.jpg')
  expect(viewer).toHaveTextContent('2 / 2')

  await user.click(
    within(viewer).getByRole('button', { name: 'Закрити перегляд' }),
  )
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
})

it('brings back the car typed before leaving to choose the currency', async () => {
  sessionStorage.setItem(
    'rozbirka:currency-draft:car-form:new',
    JSON.stringify({
      root: '/app/demo',
      values: {
        values: {
          code: 'BMW-07',
          brand: 'BMW',
          model: 'X5',
          year: '2014',
          color: '',
          vin: '',
          acquiredAt: '',
          purchasePrice: '4200',
          notes: 'Після ДТП',
        },
        expenses: [{ id: 1, name: 'Евакуатор', amount: '150' }],
        makeId: 452,
      },
    }),
  )
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/new?draft=1']}>
      <Routes>
        <Route path="/app/:tenant/cars/new" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByDisplayValue('BMW-07')).toBeVisible()
  expect(screen.getByDisplayValue('4200')).toBeVisible()
  expect(screen.getByDisplayValue('Після ДТП')).toBeVisible()
  expect(screen.getByDisplayValue('Евакуатор')).toBeVisible()
  // Read once: the next visit starts clean.
  expect(
    sessionStorage.getItem('rozbirka:currency-draft:car-form:new'),
  ).toBeNull()
})

it('reuses successful photo uploads after a failed car update and saves a new cover', async () => {
  const user = userEvent.setup()
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: vi.fn(() => '/new-preview.jpg'),
      revokeObjectURL: vi.fn(),
    }),
  )
  vi.mocked(mediaApi.upload).mockResolvedValue({
    storageKey: 'cars/new-photo',
    url: '/new-photo.jpg',
  })
  vi.mocked(carsApi.get).mockResolvedValue({
    ...detail,
    photos: [
      {
        id: 'old',
        storageKey: 'cars/old',
        url: '/old.jpg',
        thumbnailUrl: '/old-thumb.jpg',
        sortOrder: 0,
      },
    ],
  })
  vi.mocked(carsApi.update)
    .mockRejectedValueOnce(new Error('Save failed'))
    .mockResolvedValue(detail)
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1/edit']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId/edit" element={<CarsScreen />} />
        <Route path="/app/:tenant/cars/:carId" element={<p>Saved</p>} />
      </Routes>
    </MemoryRouter>,
  )
  const input = await screen.findByLabelText('Додати фото')
  await user.upload(
    input,
    new File(['png'], 'Screenshot 2026-08-23 at 15.35.27.png', {
      type: 'image/png',
    }),
  )
  expect(mediaApi.upload).not.toHaveBeenCalled()
  await user.click(
    screen.getByRole('button', { name: 'Зробити обкладинкою фото 2' }),
  )
  await user.click(
    screen.getAllByRole('button', { name: 'Зберегти зміни' })[0]!,
  )
  await waitFor(() => expect(carsApi.update).toHaveBeenCalledTimes(1))
  await waitFor(() =>
    expect(
      screen.getAllByRole('button', { name: 'Зберегти зміни' })[0],
    ).toBeEnabled(),
  )
  await user.click(
    screen.getAllByRole('button', { name: 'Зберегти зміни' })[0]!,
  )
  await waitFor(() => expect(carsApi.update).toHaveBeenCalledTimes(2))
  expect(mediaApi.upload).toHaveBeenCalledTimes(1)
  expect(carsApi.update).toHaveBeenLastCalledWith(
    'car-1',
    expect.objectContaining({ photoKeys: ['cars/new-photo', 'cars/old'] }),
    expect.anything(),
  )
  expect(mediaApi.remove).not.toHaveBeenCalled()
})

it('uploads edited car photos together and saves them in selection order', async () => {
  const user = userEvent.setup()
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: vi.fn((file: File) => `/preview-${file.name}`),
      revokeObjectURL: vi.fn(),
    }),
  )
  const uploads = new Map<
    string,
    (value: { storageKey: string; url: string }) => void
  >()
  vi.mocked(mediaApi.upload).mockImplementation(
    (file) =>
      new Promise((resolve) => {
        uploads.set(file.name, resolve)
      }),
  )
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1/edit']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId/edit" element={<CarsScreen />} />
        <Route path="/app/:tenant/cars/:carId" element={<p>Saved</p>} />
      </Routes>
    </MemoryRouter>,
  )
  await user.upload(await screen.findByLabelText('Додати фото'), [
    new File(['first'], 'first.jpg', { type: 'image/jpeg' }),
    new File(['second'], 'second.jpg', { type: 'image/jpeg' }),
  ])
  await user.click(
    screen.getAllByRole('button', { name: 'Зберегти зміни' })[0]!,
  )
  await waitFor(() => expect(mediaApi.upload).toHaveBeenCalledTimes(2))
  await act(async () => {
    uploads.get('second.jpg')!({
      storageKey: 'cars/second',
      url: '/second.jpg',
    })
    uploads.get('first.jpg')!({ storageKey: 'cars/first', url: '/first.jpg' })
    await Promise.resolve()
  })
  await waitFor(() => expect(carsApi.update).toHaveBeenCalledOnce())
  expect(carsApi.update).toHaveBeenCalledWith(
    'car-1',
    expect.objectContaining({ photoKeys: ['cars/first', 'cars/second'] }),
    expect.anything(),
  )
})

it('keeps server photos unchanged on cancel and rejects selection above ten photos', async () => {
  const user = userEvent.setup()
  vi.mocked(carsApi.get).mockResolvedValue({
    ...detail,
    photos: Array.from({ length: 10 }, (_, index) => ({
      id: `photo-${index}`,
      storageKey: `cars/${index}`,
      url: `/photo-${index}.jpg`,
      thumbnailUrl: `/thumb-${index}.jpg`,
      sortOrder: index,
    })),
  })
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1/edit']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId/edit" element={<CarsScreen />} />
        <Route path="/app/:tenant/cars/:carId" element={<p>Cancelled</p>} />
      </Routes>
    </MemoryRouter>,
  )
  await screen.findByRole('img', { name: 'Поточне фото автомобіля 1' })
  await user.upload(
    screen.getByLabelText('Додати фото'),
    new File(['png'], 'extra.png', { type: 'image/png' }),
  )
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Максимум 10 фото.',
  )
  await user.click(screen.getByRole('button', { name: 'Прибрати фото 1' }))
  await user.click(screen.getByRole('link', { name: 'До автомобіля' }))
  expect(await screen.findByText('Cancelled')).toBeVisible()
  expect(carsApi.update).not.toHaveBeenCalled()
  expect(mediaApi.upload).not.toHaveBeenCalled()
  expect(mediaApi.remove).not.toHaveBeenCalled()
})

it('replaces the list with an error and loads it again on retry', async () => {
  const user = userEvent.setup()
  vi.mocked(carsApi.list).mockRejectedValueOnce(new Error('Network down'))
  render(
    <MemoryRouter initialEntries={['/app/demo/cars']}>
      <Routes>
        <Route path="/app/:tenant/cars" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

  await user.click(
    await screen.findByRole('button', { name: 'Спробувати ще раз' }),
  )
  expect(
    await screen.findByRole('table', { name: 'Список автомобілів' }),
  ).toBeVisible()
  expect(carsApi.list).toHaveBeenCalledTimes(2)
})

it('does not save after cancellation while an edit photo upload is pending', async () => {
  const user = userEvent.setup()
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: vi.fn(() => '/preview.jpg'),
      revokeObjectURL: vi.fn(),
    }),
  )
  let resolveUpload!: (value: { storageKey: string; url: string }) => void
  vi.mocked(mediaApi.upload).mockReturnValue(
    new Promise((resolve) => {
      resolveUpload = resolve
    }),
  )
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1/edit']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId/edit" element={<CarsScreen />} />
        <Route path="/app/:tenant/cars/:carId" element={<p>Cancelled</p>} />
      </Routes>
    </MemoryRouter>,
  )
  await user.upload(
    await screen.findByLabelText('Додати фото'),
    new File(['png'], 'new.png', { type: 'image/png' }),
  )
  await user.click(
    screen.getAllByRole('button', { name: 'Зберегти зміни' })[0]!,
  )
  await waitFor(() => expect(mediaApi.upload).toHaveBeenCalledTimes(1))
  await user.click(screen.getByRole('link', { name: 'До автомобіля' }))
  expect(await screen.findByText('Cancelled')).toBeVisible()
  await act(async () => {
    resolveUpload({ storageKey: 'cars/new', url: '/new.jpg' })
    await Promise.resolve()
  })
  expect(carsApi.update).not.toHaveBeenCalled()
})

const renderCarNotes = () =>
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
      <Routes>
        <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )

it('saves car notes in place without financial or photo fields and keeps the gallery', async () => {
  vi.mocked(useCabinet).mockReturnValue(cabinet(['cars.view', 'cars.manage']))
  vi.mocked(carsApi.update).mockResolvedValue({
    ...detail,
    notes: 'Нова нотатка',
  })
  const user = userEvent.setup()
  renderCarNotes()
  const card = await screen.findByRole('region', { name: 'Фото та нотатки' })
  await user.click(within(card).getByRole('button', { name: 'Редагувати' }))
  const input = within(card).getByRole('textbox', { name: 'Нотатки' })
  await user.clear(input)
  await user.type(input, '  Нова нотатка  ')
  await user.click(within(card).getByRole('button', { name: 'Зберегти' }))

  await waitFor(() => expect(carsApi.update).toHaveBeenCalledOnce())
  expect(carsApi.update).toHaveBeenCalledWith(
    'car-1',
    { notes: 'Нова нотатка' },
    expect.objectContaining({ signal: expect.any(AbortSignal) as AbortSignal }),
  )
  await waitFor(() =>
    expect(within(card).queryByRole('textbox')).not.toBeInTheDocument(),
  )
  expect(within(card).getByText('Нова нотатка')).toBeVisible()
  expect(within(card).getByRole('region', { name: 'Фото' })).toBeVisible()
})

it('clears car notes with an empty string and can add the first note again', async () => {
  vi.mocked(carsApi.update).mockResolvedValue({ ...detail, notes: null })
  const user = userEvent.setup()
  renderCarNotes()
  const card = await screen.findByRole('region', { name: 'Фото та нотатки' })
  await user.click(within(card).getByRole('button', { name: 'Редагувати' }))
  await user.clear(within(card).getByRole('textbox', { name: 'Нотатки' }))
  await user.click(within(card).getByRole('button', { name: 'Зберегти' }))

  await waitFor(() =>
    expect(within(card).getByText('Нотаток немає.')).toBeVisible(),
  )
  expect(carsApi.update).toHaveBeenCalledWith(
    'car-1',
    { notes: '' },
    expect.anything(),
  )
  expect(within(card).getByRole('button', { name: 'Редагувати' })).toBeEnabled()
})

it('retains an unsaved car note after failure and cancels back to the saved value', async () => {
  vi.mocked(carsApi.update).mockRejectedValue(new Error('Не вдалося зберегти'))
  const user = userEvent.setup()
  renderCarNotes()
  const card = await screen.findByRole('region', { name: 'Фото та нотатки' })
  await user.click(within(card).getByRole('button', { name: 'Редагувати' }))
  const input = within(card).getByRole('textbox', { name: 'Нотатки' })
  await user.clear(input)
  await user.type(input, 'Чернетка')
  await user.click(within(card).getByRole('button', { name: 'Зберегти' }))

  await within(card).findByRole('alert')
  expect(input).toHaveValue('Чернетка')
  await user.click(within(card).getByRole('button', { name: 'Скасувати' }))
  expect(within(card).getByText('Перевірено')).toBeVisible()
  expect(within(card).queryByRole('textbox')).not.toBeInTheDocument()
})

it('rechecks car permissions when saving notes after opening the inline editor', async () => {
  const currentCabinet = cabinet(['cars.view', 'cars.manage'])
  vi.mocked(useCabinet).mockReturnValue(currentCabinet)
  const user = userEvent.setup()
  renderCarNotes()
  const card = await screen.findByRole('region', { name: 'Фото та нотатки' })
  await user.click(within(card).getByRole('button', { name: 'Редагувати' }))
  await user.type(
    within(card).getByRole('textbox', { name: 'Нотатки' }),
    ' чернетка',
  )
  currentCabinet.snapshot.permissions.delete('cars.manage')
  await user.click(within(card).getByRole('button', { name: 'Зберегти' }))

  await within(card).findByRole('alert')
  expect(carsApi.update).not.toHaveBeenCalled()
})

it('shows car notes read-only without cars.manage', async () => {
  vi.mocked(useCabinet).mockReturnValue(cabinet(['cars.view']))
  renderCarNotes()
  const card = await screen.findByRole('region', { name: 'Фото та нотатки' })
  expect(within(card).getByText('Перевірено')).toBeVisible()
  expect(
    within(card).queryByRole('button', { name: 'Редагувати' }),
  ).not.toBeInTheDocument()
})

it('unmounts a pending car note editor immediately when navigating to another car', async () => {
  const user = userEvent.setup()
  let finishSave!: (value: typeof detail) => void
  let finishNextLoad!: (value: typeof detail) => void
  const saveResponse = new Promise<typeof detail>((resolve) => {
    finishSave = resolve
  })
  const nextResponse = new Promise<typeof detail>((resolve) => {
    finishNextLoad = resolve
  })
  vi.mocked(carsApi.update).mockReturnValue(saveResponse)
  vi.mocked(carsApi.get)
    .mockResolvedValueOnce(detail)
    .mockReturnValueOnce(nextResponse)
  render(
    <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
      <Link to="/app/demo/cars/car-2">Next car</Link>
      <Routes>
        <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
      </Routes>
    </MemoryRouter>,
  )
  const first = await screen.findByRole('region', { name: 'Фото та нотатки' })
  await user.click(within(first).getByRole('button', { name: 'Редагувати' }))
  await user.type(
    within(first).getByRole('textbox', { name: 'Нотатки' }),
    ' чернетка',
  )
  await user.click(within(first).getByRole('button', { name: 'Зберегти' }))
  await waitFor(() => expect(carsApi.update).toHaveBeenCalledOnce())
  await user.click(screen.getByRole('link', { name: 'Next car' }))
  expect(
    screen.queryByRole('textbox', { name: 'Нотатки' }),
  ).not.toBeInTheDocument()
  expect(first).not.toBeInTheDocument()
  await act(async () => {
    finishNextLoad({
      ...detail,
      id: 'car-2',
      code: 'CAR-002',
      notes: 'Інше авто',
    })
    await nextResponse
  })
  expect(await screen.findByText('Інше авто')).toBeVisible()
  await act(async () => {
    finishSave({ ...detail, notes: 'Перевірено чернетка' })
    await saveResponse
  })
  expect(screen.getByText('Інше авто')).toBeVisible()
  expect(screen.queryByText('Перевірено чернетка')).not.toBeInTheDocument()
})

it('lists the filled-in specifications on the car page and nothing for a car without them', async () => {
  const openCar = () =>
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/app/demo/cars/car-1']}>
          <Routes>
            <Route path="/app/:tenant/cars/:carId" element={<CarsScreen />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>,
    )
  vi.mocked(carsApi.get).mockResolvedValue({
    ...detail,
    version: 'Comfortline',
    engine: '2.5 L',
    driveType: null,
  })
  const first = openCar()

  const specs = await screen.findByRole('region', { name: 'Характеристики' })
  expect(within(specs).getByText('Версія авто').nextSibling).toHaveTextContent(
    'Comfortline',
  )
  expect(within(specs).getByText('Двигун').nextSibling).toHaveTextContent(
    '2.5 L',
  )
  expect(within(specs).queryByText('Тип приводу')).toBeNull()
  first.unmount()

  vi.mocked(carsApi.get).mockResolvedValue(detail)
  openCar()
  expect(await screen.findByRole('link', { name: 'Редагувати' })).toBeVisible()
  expect(screen.queryByRole('region', { name: 'Характеристики' })).toBeNull()
})
