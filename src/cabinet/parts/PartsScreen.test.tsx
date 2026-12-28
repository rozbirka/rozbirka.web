import type { partsApi } from '@/api/parts'
import { StrictMode } from 'react'
import type {
  PartDetail,
  PartSearchRequest,
  UpdatePartRequest,
} from '@/api/parts'
import { FeatureFlagsProvider } from '../FeatureFlags'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { flushSync } from 'react-dom'
import {
  createMemoryRouter,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FEATURES } from '@/api/types'
import { LocaleProvider, type Locale } from '@/i18n'
import { PartsScreen } from './PartsScreen'
import { OlxBatchSheet } from '../olx/OlxBatchSheet'
import { OlxPublicationQueue } from '../olx/OlxPublicationQueue'
import { resetOnboardingCache } from '../onboarding/use-owner-onboarding'
import { ToastProvider } from '@/components/app'

const olxMocks = vi.hoisted(() => ({
  connection: vi.fn(),
  startWriteOAuth: vi.fn(),
  launchOAuth: vi.fn(),
  publication: vi.fn(),
  preparation: vi.fn(),
  adverts: vi.fn(),
  link: vi.fn(),
  categories: vi.fn(),
  attributes: vi.fn(),
  compatibilityMakes: vi.fn(),
  compatibilityModels: vi.fn(),
  city: vi.fn(),
  cities: vi.fn(),
  districts: vi.fn(),
  saveDraft: vi.fn(),
  preview: vi.fn(),
  refreshPublication: vi.fn(),
  remove: vi.fn(),
  setExclusion: vi.fn(),
  restore: vi.fn(),
  publish: vi.fn(),
  startPublicationJob: vi.fn(),
  publicationJob: vi.fn(),
  publicationJobs: vi.fn(),
}))
vi.mock('@/api/olx', () => ({
  olxApi: olxMocks,
  launchOlxOAuth: olxMocks.launchOAuth,
}))
vi.mock('@/api/olx-live', () => ({ olxLiveApi: olxMocks }))
const listingSettingsMocks = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/api/olx-listing-settings', () => ({
  olxListingSettingsApi: listingSettingsMocks,
}))

const inventoryMocks = vi.hoisted(() => ({
  getZones: vi.fn(),
  getSections: vi.fn(),
  getShelves: vi.fn(),
  replacePartZones: vi.fn(),
  getPartZones: vi.fn().mockResolvedValue([
    {
      isSystemUnassigned: false,
      warehouseId: 'wh-1',
      warehouseName: 'Склад А',
      zoneCode: 'A-3-2',
      zoneId: 'zone-1',
      zoneName: 'Стелаж 3 · полиця 2',
      zoneQrCode: 'QR',
    },
  ]),
}))

const equipmentMocks = vi.hoisted(() => ({
  generations: vi.fn().mockResolvedValue([]),
  types: vi.fn().mockResolvedValue([
    // Ordered by name, as Core returns them: lorries come before cars.
    { id: 'type-truck', code: 'commercial_truck', name: 'Вантажний транспорт' },
    { id: 'type-car', code: 'passenger_car', name: 'Легковий автомобіль' },
  ]),
  makes: vi
    .fn()
    .mockResolvedValue([
      { id: 'make-ford', equipmentTypeId: 'type-car', name: 'Ford' },
    ]),
  models: vi
    .fn()
    .mockResolvedValue([
      { id: 'model-focus', makeId: 'make-ford', name: 'Focus' },
    ]),
}))

const flagMocks = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/api/feature-flags', () => ({
  FEATURE_FLAGS: { partsBulkImport: 'parts.bulk-import' },
  featureFlagsApi: flagMocks,
}))

const partMocks = vi.hoisted(() => ({
  categories: vi.fn().mockResolvedValue([]),
  suggestCategory: vi
    .fn<typeof partsApi.suggestCategory>()
    .mockResolvedValue(null),
  list: vi.fn().mockResolvedValue({
    items: [],
    page: 1,
    pageSize: 30,
    total: 0,
    totalPages: 0,
  }),
  summary: vi
    .fn()
    .mockResolvedValue({ total: 0, available: 0, reserved: 0, sold: 0 }),
  makes: vi.fn().mockResolvedValue(['Ford', 'Tesla']),
  search: vi.fn().mockResolvedValue({
    items: [],
    page: 1,
    pageSize: 30,
    total: 0,
    totalPages: 0,
  }),
  facets: vi.fn().mockResolvedValue({
    statuses: [
      { id: 'available', name: 'available', count: 939 },
      { id: 'reserved', name: 'reserved', count: 39 },
      { id: 'sold', name: 'sold', count: 318 },
    ],
    warehouses: [{ id: 'w1', name: 'Львів, Городоцька', count: 12 }],
    zones: [],
    conditions: [
      { id: 'good', name: 'good', count: 812 },
      { id: 'fair', name: 'fair', count: 361 },
      { id: 'scrap', name: 'scrap', count: 123 },
    ],
    equipmentTypes: [],
    makes: [{ id: 'make-ford', name: 'Ford', count: 40 }],
    models: [{ id: 'model-focus', name: 'Focus', count: 12 }],
    generations: [],
    origins: [
      { id: 'car', name: 'car', count: 900 },
      { id: 'batch', name: 'batch', count: 300 },
      { id: 'free', name: 'free', count: 96 },
    ],
    qualityFlags: [],
    inventoryLocks: [],
    discrepancies: [],
  }),
  get: vi.fn().mockResolvedValue(null),
  history: vi.fn().mockResolvedValue({ partId: 'part-1', events: [] }),
  create: vi.fn().mockResolvedValue({ id: 'part-1' }),
  compatibilities: vi.fn().mockResolvedValue({
    partId: 'part-1',
    version: 'v1',
    items: [
      {
        id: 'compat-1',
        equipmentTypeId: 'type-car',
        equipmentTypeName: 'Легковий автомобіль',
        makeId: 'make-ford',
        makeName: 'Ford',
        modelId: 'model-focus',
        modelName: 'Focus',
        yearFrom: 2018,
        yearTo: 2018,
        evidenceType: 'DonorObservation',
      },
    ],
  }),
  replaceCompatibilities: vi
    .fn()
    .mockResolvedValue({ partId: 'part-1', version: 'v2', items: [] }),
  update: vi.fn().mockResolvedValue({ id: 'part-1' }),
  delete: vi.fn().mockResolvedValue(undefined),
}))
const selectorMocks = vi.hoisted(() => ({
  cars: vi.fn(),
  car: vi.fn(),
  intakes: vi.fn(),
  intake: vi.fn(),
}))
const mediaMocks = vi.hoisted(() => ({
  upload: vi.fn(),
  remove: vi.fn(),
}))
const cabinetMock = vi.hoisted(() => ({
  // Older contract by default: no accounting currency reported at all.
  tenant: {
    id: 'tenant-1',
    slug: 'yard',
    accountingCurrency: null as string | null,
    currencyLocked: null as boolean | null,
  },
  snapshot: {
    userId: 'user-1',
    tenantId: 'tenant-1',
    generation: 1,
    role: 'owner',
    permissions: new Set([
      'parts.view',
      'parts.manage',
      'cars.view',
      'intakes.view',
      'orders.view',
    ]),
    features: new Set<string>(),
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
}))

const partsDefinition = {
  key: 'parts',
  routeSegment: '/parts',
  viewPermission: 'parts.view',
  mutationPermission: 'parts.manage',
  allowedSubscriptionStates: ['trial', 'active', 'pastDue', 'cancelled'],
  quotaResource: 'parts',
}

vi.mock('@/api/parts', () => ({ partsApi: partMocks }))
vi.mock('@/api/equipment', () => ({ equipmentApi: equipmentMocks }))
vi.mock('@/api/inventory', () => ({ inventoryApi: inventoryMocks }))
vi.mock('@/api/cars', () => ({
  carsApi: { get: selectorMocks.car, list: selectorMocks.cars },
}))
vi.mock('@/api/intakes', () => ({
  intakesApi: { list: selectorMocks.intakes, get: selectorMocks.intake },
}))
vi.mock('@/api/media', () => ({
  mediaApi: { upload: mediaMocks.upload, remove: mediaMocks.remove },
}))
vi.mock('../CabinetContext', () => ({
  useCabinet: () => ({
    status: 'ready',
    snapshot: cabinetMock.snapshot,
    error: null,
    targetTenant: cabinetMock.tenant,
  }),
}))
const tenantMocks = vi.hoisted(() => ({ list: vi.fn() }))
vi.mock('@/api/tenants', () => ({ tenantsApi: tenantMocks }))
const onboardingMocks = vi.hoisted(() => ({ get: vi.fn(), update: vi.fn() }))
vi.mock('@/api/onboarding', () => ({ onboardingApi: onboardingMocks }))
const onboardingFacts = {
  eligible: true,
  deferred: false,
  dismissed: false,
  completed: false,
  settingsCompleted: true,
  currencySelected: true,
  sourceCreated: true,
  firstPartCreated: false,
}

beforeEach(() => {
  for (const mock of Object.values(olxMocks)) mock.mockReset()
  resetOnboardingCache()
  onboardingMocks.get
    .mockReset()
    .mockResolvedValue({ ...onboardingFacts, eligible: false })
  cabinetMock.tenant = {
    id: 'tenant-1',
    slug: 'yard',
    accountingCurrency: null,
    currencyLocked: null,
  }
  tenantMocks.list
    .mockReset()
    .mockImplementation(() => Promise.resolve([cabinetMock.tenant]))
  equipmentMocks.makes
    .mockReset()
    .mockResolvedValue([
      { id: 'make-ford', equipmentTypeId: 'type-car', name: 'Ford' },
    ])
  equipmentMocks.models
    .mockReset()
    .mockResolvedValue([
      { id: 'model-focus', makeId: 'make-ford', name: 'Focus' },
    ])
  partMocks.categories.mockReset().mockResolvedValue([])
  partMocks.suggestCategory.mockReset().mockResolvedValue(null)
  partMocks.list.mockReset().mockResolvedValue({
    items: [],
    page: 1,
    pageSize: 30,
    total: 0,
    totalPages: 0,
  })
  partMocks.summary
    .mockReset()
    .mockResolvedValue({ total: 0, available: 0, reserved: 0, sold: 0 })
  partMocks.makes.mockReset().mockResolvedValue(['Ford', 'Tesla'])
  partMocks.search.mockClear()
  partMocks.facets.mockClear()
  partMocks.get.mockReset().mockResolvedValue(null)
  olxMocks.attributes.mockReset().mockResolvedValue([])
  olxMocks.city.mockReset().mockRejectedValue(new Error('No city'))
  olxMocks.districts.mockReset().mockResolvedValue([])
  olxMocks.categories.mockReset().mockResolvedValue([])
  listingSettingsMocks.get.mockReset().mockResolvedValue({
    contactName: null,
    contactPhone: null,
    cityId: null,
    districtId: null,
    descriptionSuffix: null,
  })
  olxMocks.compatibilityMakes
    .mockReset()
    .mockResolvedValue(['BMW', 'Volkswagen', 'Rivian'])
  olxMocks.compatibilityModels.mockReset().mockResolvedValue([])
  partMocks.history
    .mockReset()
    .mockResolvedValue({ partId: 'part-1', events: [] })
  partMocks.create.mockReset().mockResolvedValue({ id: 'part-1' })
  partMocks.replaceCompatibilities.mockClear()
  partMocks.update.mockReset().mockResolvedValue({ id: 'part-1' })
  partMocks.delete.mockReset().mockResolvedValue(undefined)
  selectorMocks.cars.mockReset().mockResolvedValue({
    items: [
      {
        id: 'car-1',
        code: 'CAR-01',
        brand: 'Ford',
        model: 'Focus',
        year: 2018,
      },
    ],
    page: 1,
    pageSize: 300,
    total: 1,
    totalPages: 1,
  })
  selectorMocks.car.mockReset().mockResolvedValue({
    id: 'car-1',
    code: 'CAR-01',
    brand: 'Ford',
    model: 'Focus',
    year: 2018,
  })
  selectorMocks.intake.mockReset().mockResolvedValue({
    id: 'intake-1',
    name: 'Партія серпень',
    supplier: 'Постачальник',
  })
  selectorMocks.intakes.mockReset().mockResolvedValue({
    items: [
      {
        id: 'intake-1',
        name: 'Партія серпень',
        supplier: 'Постачальник',
      },
    ],
    page: 1,
    pageSize: 300,
    total: 1,
    totalPages: 1,
  })
  mediaMocks.upload.mockReset()
  mediaMocks.remove.mockReset().mockResolvedValue(undefined)
  inventoryMocks.getZones.mockReset().mockResolvedValue([
    {
      id: 'system',
      warehouseId: 'warehouse',
      warehouseName: 'Основний склад',
      name: 'Без зони',
      isSystemUnassigned: true,
      isActive: true,
    },
    {
      id: 'zone',
      warehouseId: 'warehouse',
      warehouseName: 'Основний склад',
      name: 'Контейнер',
      isSystemUnassigned: false,
      isActive: true,
    },
  ])
  inventoryMocks.getSections
    .mockReset()
    .mockResolvedValue([
      { id: 'section', zoneId: 'zone', name: 'Стелаж', isActive: true },
    ])
  inventoryMocks.getShelves.mockReset().mockResolvedValue([
    {
      id: 'shelf',
      sectionId: 'section',
      zoneId: 'zone',
      name: 'Полиця',
      isActive: true,
    },
  ])
  inventoryMocks.getPartZones.mockReset().mockResolvedValue([
    {
      isSystemUnassigned: false,
      warehouseId: 'wh-1',
      warehouseName: 'Склад А',
      zoneCode: 'A-3-2',
      zoneId: 'zone-1',
      zoneName: 'Стелаж 3 · полиця 2',
      zoneQrCode: 'QR',
    },
  ])
  inventoryMocks.replacePartZones.mockReset().mockResolvedValue([])
  cabinetMock.snapshot.permissions = new Set([
    'parts.view',
    'parts.manage',
    'cars.view',
    'intakes.view',
    'orders.view',
  ])
  cabinetMock.snapshot.features = new Set<string>()
  cabinetMock.snapshot.entitlement = {
    state: 'active',
    usage: {
      cars: { used: 1, max: 10 },
      intakes: { used: 1, max: 10 },
      parts: { used: 1, max: 10 },
      users: { used: 1, max: 10 },
      cashRegisters: { used: 1, max: 10 },
    },
  }
})

it('returns from the new-part drawer to the parts directory', async () => {
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant',
        children: [
          { path: 'parts', element: <p>Екран деталей</p> },
          {
            path: 'parts/new',
            element: <PartsScreen definition={partsDefinition as never} />,
          },
        ],
      },
    ],
    { initialEntries: ['/app/yard/parts/new'] },
  )
  const user = userEvent.setup()
  render(<RouterProvider router={router} />)

  await user.click(screen.getByRole('button', { name: 'Скасувати' }))

  expect(router.state.location.pathname).toBe('/app/yard/parts')
  expect(screen.getByText('Екран деталей')).toBeVisible()
})

it('suggests a category by part name and opens the new part after saving the choice', async () => {
  partMocks.suggestCategory.mockResolvedValueOnce(12)
  partMocks.categories.mockResolvedValueOnce([
    { id: 10, olxCategoryId: 2357, name: 'Автозапчастини', isLeaf: false },
    {
      id: 11,
      parentId: 10,
      olxCategoryId: 2371,
      name: 'Фари та освітлення',
      isLeaf: false,
    },
    {
      id: 12,
      parentId: 11,
      olxCategoryId: 2544,
      name: 'Передні фари',
      isLeaf: true,
    },
  ])
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant',
        children: [
          {
            path: 'parts/new',
            element: <PartsScreen definition={partsDefinition as never} />,
          },
          { path: 'parts/:partId', element: <p>Картка деталі</p> },
        ],
      },
    ],
    { initialEntries: ['/app/yard/parts/new?car_id=car-1'] },
  )
  render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
  )

  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Передня фара ліва BMW' },
  })
  expect(await screen.findByText('Передні фари')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }))
  expect(screen.getByText('Категорію підібрано за назвою.')).toBeVisible()
  const request = partMocks.suggestCategory.mock.calls[0]
  expect(request?.[0]).toBe('Передня фара ліва BMW')
  expect(request?.[1]?.signal).toBeInstanceOf(AbortSignal)
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  expect(await screen.findByText('Картка деталі')).toBeVisible()
  expect(partMocks.create.mock.calls[0]?.[0]).toMatchObject({ categoryId: 12 })
  expect(router.state.location.pathname).toBe('/app/yard/parts/part-1')
  expect(screen.queryByRole('region', { name: 'Нова деталь' })).toBeNull()
  expect(screen.getByRole('status')).toHaveTextContent('Деталь створено.')
})

it('saves the chosen warehouse, zone, section and shelf after creating a part', async () => {
  cabinetMock.snapshot.permissions.add('inventory.view')
  cabinetMock.snapshot.permissions.add('inventory.zones.manage')
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant/parts/new',
        element: <PartsScreen definition={partsDefinition as never} />,
      },
      { path: '/app/:tenant/parts/:partId', element: <p>Картка деталі</p> },
    ],
    { initialEntries: ['/app/yard/parts/new?car_id=car-1'] },
  )
  const user = userEvent.setup()
  render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
  )
  for (const [label, option] of [
    ['Пошук складу', 'Основний склад'],
    ['Пошук зони', 'Контейнер'],
    ['Пошук секції', 'Стелаж'],
    ['Пошук полиці', 'Полиця'],
  ] as const) {
    await user.click(await screen.findByRole('searchbox', { name: label }))
    await user.click(screen.getByRole('option', { name: option }))
  }
  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Фара' },
  })
  await user.click(screen.getByRole('button', { name: 'Створити деталь' }))
  expect(await screen.findByText('Картка деталі')).toBeVisible()
  expect(inventoryMocks.replacePartZones).toHaveBeenCalledWith(
    'part-1',
    ['zone'],
    expect.anything(),
    'shelf',
    'section',
  )
})

async function expectPartFormClosed() {
  await vi.waitFor(() =>
    expect(
      screen.queryByRole('region', {
        name: /^(Нова деталь|New part|Nowa część)$/,
      }),
    ).not.toBeInTheDocument(),
  )
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function LocationProbe() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <output aria-label="Поточний маршрут">{location.search}</output>
      <button onClick={() => void navigate(-1)} type="button">
        Назад
      </button>
    </>
  )
}

/** Toolbar filters live in popovers; open one to reach its controls. */
function openFilter(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

async function chooseDropdown(label: string, option: string | RegExp) {
  fireEvent.click(await screen.findByRole('button', { name: label }))
  fireEvent.click(await screen.findByRole('option', { name: option }))
}

function DetailNavigation() {
  const navigate = useNavigate()
  return (
    <button onClick={() => void navigate('/app/yard/parts/part-2')}>
      Інша деталь
    </button>
  )
}

it('normalizes invalid URL filters before requesting inventory', async () => {
  render(
    <MemoryRouter
      initialEntries={[
        '/app/yard/parts?status=invalid&page=0&per_page=999&car_ids=&intake_ids=intake-1',
      ]}
    >
      <Routes>
        <Route
          path="/app/:tenant/parts"
          element={
            <>
              <PartsScreen definition={partsDefinition as never} />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )

  await vi.waitFor(() =>
    expect(partMocks.search).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        pageSize: 30,
        intakeIds: ['intake-1'],
      }),
      expect.anything(),
    ),
  )
  expect(partMocks.search.mock.calls.at(-1)?.[0]).not.toHaveProperty('statuses')
  expect(partMocks.search.mock.calls.at(-1)?.[0]).not.toHaveProperty('carIds')
  expect(partMocks.facets).toHaveBeenCalledWith(
    expect.objectContaining({ intakeIds: ['intake-1'] }),
    expect.anything(),
    expect.anything(),
  )
  const statusRow = (name: string | RegExp) =>
    within(screen.getByRole('group', { name: 'Статус' })).getByRole('button', {
      name,
    })
  expect(statusRow(/Усі/)).toHaveAttribute('aria-pressed', 'true')
  expect(
    within(
      await screen.findByRole('radiogroup', {
        name: 'Кількість деталей на сторінці',
      }),
    ).getByRole('radio', { name: '30' }),
  ).toBeChecked()
  await vi.waitFor(() =>
    expect(screen.getByLabelText('Поточний маршрут')).toHaveTextContent(
      'page=1&per_page=30&intake_ids=intake-1',
    ),
  )
  await vi.waitFor(() => expect(partMocks.search).toHaveBeenCalledTimes(2))
})

it('keeps controlled filters synced with back navigation and resets page when filters change', async () => {
  render(
    <MemoryRouter
      initialEntries={[
        '/app/yard/parts?status=available&page=2',
        '/app/yard/parts?status=reserved&page=3',
      ]}
      initialIndex={1}
    >
      <Routes>
        <Route
          path="/app/:tenant/parts"
          element={
            <>
              <PartsScreen definition={partsDefinition as never} />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )

  const statusRow = (name: string | RegExp) =>
    within(screen.getByRole('group', { name: 'Статус' })).getByRole('button', {
      name,
    })
  expect(statusRow(/У резерві/)).toHaveAttribute('aria-pressed', 'true')
  await chooseDropdown('Авто', 'CAR-01 · Ford Focus (2018)')
  expect(screen.getByLabelText('Поточний маршрут')).toHaveTextContent(
    'car_ids=car-1',
  )
  expect(screen.getByLabelText('Поточний маршрут').textContent).not.toMatch(
    /(?:^|[?&])page=3(?:&|$)/,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Назад' }))
  await vi.waitFor(() =>
    expect(statusRow(/У резерві/)).toHaveAttribute('aria-pressed', 'true'),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Назад' }))
  await vi.waitFor(() =>
    expect(statusRow(/В наявності/)).toHaveAttribute('aria-pressed', 'true'),
  )
})

it('uses server-authoritative pagination metadata for previous and next links', async () => {
  partMocks.search.mockResolvedValueOnce({
    items: [],
    page: 2,
    pageSize: 30,
    total: 90,
    totalPages: 3,
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts?page=99']}>
      <Routes>
        <Route
          path="/app/:tenant/parts"
          element={
            <>
              <PartsScreen definition={partsDefinition as never} />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByText('Сторінка 2 з 3')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Наступна сторінка' }))
  expect(screen.getByLabelText('Поточний маршрут')).toHaveTextContent('page=3')
})

it('accepts an unbounded positive page while limiting page size to 100', async () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts?page=101&per_page=101']}>
      <Routes>
        <Route
          path="/app/:tenant/parts"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  await vi.waitFor(() =>
    expect(partMocks.search).toHaveBeenCalledWith(
      expect.objectContaining({ page: 101, pageSize: 30 }),
      expect.anything(),
    ),
  )
})

it('does not request car or intake selectors without their view permissions', async () => {
  cabinetMock.snapshot.permissions = new Set(['parts.view', 'parts.manage'])
  render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          path="/app/:tenant/parts"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  await vi.waitFor(() => expect(partMocks.search).toHaveBeenCalled())
  expect(selectorMocks.cars).not.toHaveBeenCalled()
  expect(selectorMocks.intakes).not.toHaveBeenCalled()
  expect(screen.queryByLabelText('Авто')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Партія')).not.toBeInTheDocument()
})

it('does not offer or request unauthorized source selectors on create', () => {
  cabinetMock.snapshot.permissions = new Set(['parts.view', 'parts.manage'])
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(
    screen.queryByRole('option', { name: 'Автомобіль' }),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole('option', { name: 'Партія' }),
  ).not.toBeInTheDocument()
  expect(selectorMocks.cars).not.toHaveBeenCalled()
  expect(selectorMocks.intakes).not.toHaveBeenCalled()
})

it('loads only the source selector that becomes relevant', async () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(selectorMocks.cars).toHaveBeenCalledOnce()
  expect(selectorMocks.intakes).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: /З авто/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Автомобіль-джерело' }))
  await screen.findByRole('option', { name: 'CAR-01 · Ford Focus (2018)' })
  expect(selectorMocks.cars).toHaveBeenCalledOnce()
  expect(selectorMocks.intakes).not.toHaveBeenCalled()
})

it('shows server-authoritative compatibility in the part overview', async () => {
  partMocks.compatibilities.mockResolvedValueOnce({
    partId: 'part-1',
    version: 'v1',
    items: [
      {
        id: 'compat-1',
        equipmentTypeId: 'type-car',
        equipmentTypeName: 'Легкове авто',
        makeId: 'make-ford',
        makeName: 'Ford',
        modelId: 'model-focus',
        modelName: 'Focus',
        yearFrom: 2018,
        yearTo: 2018,
        evidenceType: 'DonorObservation',
      },
      {
        id: 'compat-2',
        equipmentTypeId: 'type-car',
        equipmentTypeName: 'Легкове авто',
        makeId: 'make-vw',
        makeName: 'Volkswagen',
        modelId: null,
        modelName: null,
        evidenceType: 'Manual',
      },
    ],
  })
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Bumper',
    condition: 'used',
    status: 'available',
    source: 'free',
    quantityTotal: 1,
    quantityAvailable: 1,
    quantityReserved: 0,
    quantitySoldTotal: 0,
    compatCarBrand: null,
    compatCarModel: null,
    compatCarYear: null,
    oemCode: null,
    effectiveSalePrice: null,
    photos: [],
    reservations: null,
    order: null,
    soldOrders: null,
    createdByName: 'Olena',
    createdAt: '2026-08-28T12:00:00Z',
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const card = await screen.findByRole('region', { name: /Сумісність/ })
  expect(within(card).getByText('Ford Focus')).toBeVisible()
  expect(within(card).getByText('2018')).toBeVisible()
  expect(within(card).getByText('—')).toBeVisible()
  expect(within(card).queryByText('undefined')).not.toBeInTheDocument()
  expect(card).not.toHaveTextContent('авто-джерело, не редагується')
  expect(screen.queryByLabelText('Марка')).not.toBeInTheDocument()
})

it('shows a Ukrainian photo picker with previews for selected part photos', () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(screen.getByLabelText('Фото деталі')).toHaveAttribute('multiple')
  expect(screen.getByLabelText('Фото деталі')).toHaveAttribute(
    'accept',
    'image/*',
  )
  expect(screen.getByText('Вибрати фото')).toBeVisible()

  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:part-photo'),
  })
  fireEvent.change(screen.getByLabelText('Фото деталі'), {
    target: {
      files: [new File(['photo'], 'bumper.jpg', { type: 'image/jpeg' })],
    },
  })

  expect(
    screen.getByRole('img', { name: 'Попередній перегляд bumper.jpg' }),
  ).toHaveAttribute('src', 'blob:part-photo')
  expect(
    screen.getByText(/Файли завантажаться разом зі створенням деталі/),
  ).toBeInTheDocument()
})

it('uses the fixed mobile condition vocabulary when creating a part', () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const conditionCard = screen.getByRole('region', { name: /Стан деталі/ })
  const condition = within(conditionCard).getByRole('radiogroup', {
    name: /Стан деталі/,
  })

  expect(within(condition).getAllByRole('radio')).toHaveLength(3)
  expect(
    within(condition).getByRole('radio', { name: 'Хороший' }),
  ).toHaveAttribute('aria-checked', 'true')
  expect(
    within(condition).getByRole('radio', { name: 'Задовільний' }),
  ).toBeVisible()
  expect(
    within(condition).getByRole('radio', { name: 'На запчастини' }),
  ).toBeVisible()
  expect(
    screen.queryByRole('combobox', { name: 'Стан' }),
  ).not.toBeInTheDocument()
})

it('shows the fixed condition choices in a separate card when editing a part', async () => {
  partMocks.get.mockResolvedValueOnce({
    id: 'part-1',
    source: 'free',
    carId: null,
    intakeId: null,
    name: 'Дзеркало дверей L',
    quantityTotal: 1,
    unit: 'pcs',
    condition: 'fair',
    notes: null,
    oemCode: null,
    partType: null,
    desiredSalePrice: null,
  })

  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1/edit']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId/edit"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
        <Route
          path="/app/:tenant/parts/:partId"
          element={<p>Картка деталі</p>}
        />
      </Routes>
    </MemoryRouter>,
  )

  const descriptionCard = await screen.findByRole('region', {
    name: 'Опис деталі',
  })
  const conditionCard = screen.getByRole('region', { name: /Стан деталі/ })
  const condition = within(conditionCard).getByRole('radiogroup', {
    name: /Стан деталі/,
  })

  expect(
    within(descriptionCard).queryByRole('radiogroup'),
  ).not.toBeInTheDocument()
  expect(within(condition).getAllByRole('radio')).toHaveLength(3)
  expect(
    within(condition).getByRole('radio', { name: 'Задовільний' }),
  ).toHaveAttribute('aria-checked', 'true')
  expect(
    within(conditionCard).getByText(
      'Справна, є сліди використання або дрібні косметичні дефекти.',
    ),
  ).toBeVisible()
  fireEvent.click(
    within(condition).getByRole('radio', { name: 'На запчастини' }),
  )
  expect(
    within(condition).getByRole('radio', { name: 'На запчастини' }),
  ).toHaveAttribute('aria-checked', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }))
  await vi.waitFor(() =>
    expect(partMocks.update).toHaveBeenCalledWith(
      'part-1',
      expect.objectContaining({ condition: 'scrap' }),
      expect.anything(),
    ),
  )
  expect(
    screen.queryByRole('combobox', { name: 'Стан' }),
  ).not.toBeInTheDocument()
})

it.each(['server', 'timeout'] as const)(
  'edits saved compatibility without replacing donor observations after a %s error',
  async (failure) => {
    partMocks.get.mockResolvedValueOnce({
      id: 'part-1',
      source: 'batch',
      carId: null,
      intakeId: 'intake-1',
      name: 'Фара',
      quantityTotal: 1,
      unit: 'шт',
      condition: 'good',
      notes: null,
      oemCode: null,
      partType: null,
      desiredSalePrice: null,
      compatCarBrand: null,
      compatCarModel: null,
      compatCarYear: null,
    })
    const savedCompatibility = {
      partId: 'part-1',
      version: 'v1',
      items: [
        {
          id: 'compat-1',
          equipmentTypeId: 'type-car',
          equipmentTypeName: 'Легкове авто',
          makeId: 'make-ford',
          makeName: 'Ford',
          modelId: 'model-focus',
          modelName: 'Focus',
          generationId: 'focus-generation',
          generationName: 'III',
          yearFrom: 2018,
          yearTo: 2018,
          evidenceType: 'manual',
          isEditable: true,
        },
        {
          id: 'compat-2',
          equipmentTypeId: 'type-car',
          equipmentTypeName: 'Легкове авто',
          makeId: 'make-vw',
          makeName: 'Volkswagen',
          modelId: null,
          modelName: null,
          evidenceType: 'donorObservation',
          isEditable: false,
        },
      ],
    }
    const updatedCompatibility = {
      ...savedCompatibility,
      version: 'v2',
      items: savedCompatibility.items.map((item) =>
        item.isEditable ? { ...item, yearTo: 2019 } : item,
      ),
    }
    partMocks.compatibilities.mockResolvedValueOnce(savedCompatibility)
    partMocks.replaceCompatibilities.mockRejectedValueOnce({
      kind: failure,
      message: 'Unavailable',
    })
    if (failure === 'timeout')
      partMocks.compatibilities.mockResolvedValueOnce(updatedCompatibility)
    else
      partMocks.replaceCompatibilities.mockResolvedValueOnce(
        updatedCompatibility,
      )

    render(
      <MemoryRouter initialEntries={['/app/yard/parts/part-1/edit']}>
        <Routes>
          <Route
            path="/app/:tenant/parts/:partId/edit"
            element={<PartsScreen definition={partsDefinition as never} />}
          />
          <Route
            path="/app/:tenant/parts/:partId"
            element={<p>Картка запчастини</p>}
          />
        </Routes>
      </MemoryRouter>,
    )

    const compatibility = await screen.findByRole('region', {
      name: 'Сумісність',
    })
    expect(await within(compatibility).findByText('Ford')).toBeVisible()
    expect(within(compatibility).getByText('Focus')).toBeVisible()
    expect(within(compatibility).getByText('Volkswagen')).toBeVisible()
    expect(within(compatibility).getByText('З авто-джерела.')).toBeVisible()
    expect(
      within(compatibility).getAllByRole('button', { name: 'Прибрати' }),
    ).toHaveLength(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.click(
      within(compatibility).getByRole('button', { name: 'Додати ще авто' }),
    )
    const newVehicle = within(
      within(compatibility).getByRole('region', { name: 'Авто 3' }),
    )
    fireEvent.click(newVehicle.getByRole('button', { name: 'Прибрати' }))
    fireEvent.change(
      within(compatibility).getByRole('textbox', { name: 'Рік до' }),
      { target: { value: '2019' } },
    )
    expect(partMocks.replaceCompatibilities).not.toHaveBeenCalled()
    const user = userEvent.setup()
    const save = screen.getByRole('button', { name: 'Зберегти зміни' })
    await user.click(save)
    if (failure === 'server') {
      expect(
        await screen.findByText(
          'Дані запчастини збережено. Не вдалося підтвердити збереження сумісності.',
        ),
      ).toBeVisible()
      expect(partMocks.update).toHaveBeenCalledTimes(1)
      await user.click(save)
    }
    expect(await screen.findByText('Картка запчастини')).toBeVisible()
    expect(partMocks.replaceCompatibilities).toHaveBeenCalledTimes(
      failure === 'server' ? 2 : 1,
    )
    expect(partMocks.replaceCompatibilities).toHaveBeenCalledWith(
      'part-1',
      'v1',
      [
        {
          equipmentTypeId: 'type-car',
          makeId: 'make-ford',
          modelId: 'model-focus',
          generationId: 'focus-generation',
          yearFrom: 2018,
          yearTo: 2019,
        },
      ],
      expect.objectContaining({
        signal: expect.any(AbortSignal) as AbortSignal,
      }),
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(partMocks.update).toHaveBeenCalledTimes(1)
  },
)

it('keeps the last required compatibility on a free part', async () => {
  partMocks.get.mockResolvedValueOnce({
    id: 'part-1',
    source: 'free',
    name: 'Фара',
    quantityTotal: 1,
    condition: 'good',
    desiredSalePrice: null,
  })
  partMocks.compatibilities.mockResolvedValueOnce({
    partId: 'part-1',
    version: 'v1',
    items: [
      {
        id: 'compat-1',
        equipmentTypeId: 'type-car',
        equipmentTypeName: 'Легкове авто',
        makeId: 'make-ford',
        makeName: 'Ford',
        yearFrom: null,
        yearTo: null,
        evidenceType: 'manual',
        isEditable: true,
      },
    ],
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1/edit']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId/edit"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const compatibility = within(
    await screen.findByRole('region', { name: 'Сумісність' }),
  )
  fireEvent.click(
    await compatibility.findByRole('button', { name: 'Прибрати' }),
  )
  await userEvent
    .setup()
    .click(screen.getByRole('button', { name: 'Зберегти зміни' }))
  expect(
    compatibility.getByText('Додайте щонайменше одне сумісне авто.'),
  ).toBeVisible()
  expect(partMocks.update).not.toHaveBeenCalled()
  expect(partMocks.replaceCompatibilities).not.toHaveBeenCalled()
})

it('opens part editing as a standalone page and returns to the card', async () => {
  const part = {
    id: 'part-1',
    name: 'Фара',
    source: 'batch',
    carId: null,
    intakeId: 'intake-1',
    condition: 'good',
    status: 'available',
    quantityTotal: 1,
    quantityAvailable: 1,
    quantityReserved: 0,
    quantitySoldTotal: 0,
    unit: 'шт',
    notes: null,
    oemCode: null,
    partType: null,
    desiredSalePrice: null,
    photos: [],
    reservations: null,
    order: null,
    soldOrders: null,
    createdByName: 'Олена',
    createdAt: '2026-08-28T12:00:00Z',
  }
  partMocks.get.mockResolvedValue(part)
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant/parts/:partId',
        element: <PartsScreen definition={partsDefinition as never} />,
      },
      {
        path: '/app/:tenant/parts/:partId/edit',
        element: <PartsScreen definition={partsDefinition as never} />,
      },
    ],
    { initialEntries: ['/app/yard/parts/part-1'] },
  )
  const user = userEvent.setup()
  render(<RouterProvider router={router} />)

  await user.click(await screen.findByRole('link', { name: 'Редагувати' }))
  expect(router.state.location.pathname).toBe('/app/yard/parts/part-1/edit')
  const drawer = await screen.findByRole('region', {
    name: 'Редагувати деталь',
  })
  expect(
    within(drawer).getByRole('button', { name: 'Зберегти зміни' }),
  ).toBeVisible()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(
    screen.queryByRole('region', { name: 'Ціна продажу' }),
  ).not.toBeInTheDocument()
  await user.keyboard('{Escape}')
  expect(router.state.location.pathname).toBe('/app/yard/parts/part-1/edit')
  await user.click(within(drawer).getByRole('link', { name: 'До деталі' }))
  expect(router.state.location.pathname).toBe('/app/yard/parts/part-1')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  await user.click(await screen.findByRole('link', { name: 'Редагувати' }))
  const editing = await screen.findByRole('region', {
    name: 'Редагувати деталь',
  })
  await user.clear(within(editing).getByRole('textbox', { name: 'Назва' }))
  await user.type(
    within(editing).getByRole('textbox', { name: 'Назва' }),
    'Фара права',
  )
  let finish: ((value: unknown) => void) | undefined
  partMocks.update.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  await user.click(
    within(editing).getByRole('button', { name: 'Зберегти зміни' }),
  )
  expect(editing).toBeVisible()
  partMocks.get.mockResolvedValue({ ...part, name: 'Фара права' })
  await act(async () => {
    finish?.({ ...part, name: 'Фара права' })
    await Promise.resolve()
  })
  await vi.waitFor(() =>
    expect(router.state.location.pathname).toBe('/app/yard/parts/part-1'),
  )
  expect(
    screen.queryByRole('region', { name: 'Редагувати деталь' }),
  ).not.toBeInTheDocument()
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Фара права' }),
  ).toBeVisible()
})

it('creates a part with every supported source, inventory, price, and compatibility field', async () => {
  cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
  equipmentMocks.makes.mockResolvedValueOnce([
    { id: 'make-bmw', equipmentTypeId: 'type-car', name: 'BMW' },
  ])
  equipmentMocks.models.mockResolvedValueOnce([
    {
      id: 'model-series-3',
      makeId: 'make-bmw',
      name: 'Seria 3',
      aliases: ['Series 3'],
    },
  ])

  equipmentMocks.generations.mockResolvedValueOnce([
    {
      id: 'generation-f30',
      modelId: 'model-series-3',
      name: 'F30 / F31',
      yearFrom: 2012,
      yearTo: 2020,
    },
  ])
  const externalFetch = vi.fn()
  vi.stubGlobal('fetch', externalFetch)
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new?intake_id=intake-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Front bumper' },
  })
  for (const [label, value] of [
    ['Кількість', '3'],
    ['Нотатки', 'Scratch'],
    ['OEM-код', 'OEM-1'],
    ['Тип деталі', 'body'],
    ['Бажана ціна', '125.5'],
  ] as const) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  }
  fireEvent.click(screen.getByRole('radio', { name: 'Хороший' }))

  fireEvent.click(screen.getByRole('button', { name: 'Додати ще авто' }))
  const vehicle = within(screen.getByRole('region', { name: 'Авто 1' }))
  fireEvent.click(vehicle.getByRole('button', { name: 'Марка' }))
  fireEvent.click(await screen.findByRole('option', { name: 'BMW' }))
  fireEvent.click(vehicle.getByRole('button', { name: 'Модель' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Seria 3' }))
  fireEvent.click(vehicle.getByRole('button', { name: 'Покоління / кузов' }))
  fireEvent.click(await screen.findByRole('option', { name: 'F30 / F31' }))
  expect(vehicle.getByLabelText('Рік від')).not.toBeVisible()
  fireEvent.click(vehicle.getByText('Уточнити роки сумісності'))
  expect(vehicle.getByLabelText('Рік від')).toBeVisible()
  fireEvent.change(vehicle.getByLabelText('Рік від'), {
    target: { value: '2011' },
  })
  expect(
    vehicle.getByText('Роки мають бути в межах покоління (2012–2020).'),
  ).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))
  expect(partMocks.create).not.toHaveBeenCalled()
  fireEvent.change(vehicle.getByLabelText('Рік від'), {
    target: { value: '2020' },
  })
  fireEvent.change(vehicle.getByLabelText('Рік до'), {
    target: { value: '2018' },
  })
  expect(
    vehicle.getByText('Початковий рік має бути не пізніше кінцевого.'),
  ).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))
  expect(partMocks.create).not.toHaveBeenCalled()
  fireEvent.change(vehicle.getByLabelText('Рік від'), {
    target: { value: '2017' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  await expectPartFormClosed()
  expect(externalFetch).not.toHaveBeenCalled()
  expect(equipmentMocks.makes).toHaveBeenCalledTimes(1)
  expect(equipmentMocks.models).toHaveBeenCalledTimes(1)
  expect(equipmentMocks.generations.mock.calls[0]?.[0]).toBe('model-series-3')
  expect(partMocks.create).toHaveBeenCalledWith(
    {
      sourceType: 'batch',
      intakeId: 'intake-1',
      name: 'Front bumper',
      quantity: 3,
      unit: 'шт',
      condition: 'good',
      notes: 'Scratch',
      oemCode: 'OEM-1',
      partType: 'body',
      desiredSalePrice: 125.5,
      photoKeys: [],
      compatibilities: [
        {
          equipmentTypeId: 'type-car',
          makeId: 'make-bmw',
          modelId: 'model-series-3',
          generationId: 'generation-f30',
          yearFrom: 2017,
          yearTo: 2018,
        },
      ],
    },
    expect.objectContaining({
      signal: expect.any(AbortSignal) as AbortSignal,
    }),
  )
})
it('retains successful media uploads while exposing retry and remove for each failed file', async () => {
  cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
  mediaMocks.upload
    .mockResolvedValueOnce({
      storageKey: 'pending/parts/bumper.jpg',
      url: 'https://cdn.example/bumper.jpg',
    })
    .mockRejectedValueOnce(new Error('upload failed'))
    .mockResolvedValueOnce({
      storageKey: 'pending/parts/mirror.jpg',
      url: 'https://cdn.example/mirror.jpg',
    })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new?intake_id=intake-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Bumper' },
  })
  fireEvent.change(screen.getByLabelText('Фото деталі'), {
    target: {
      files: [
        new File(['one'], 'bumper.jpg', { type: 'image/jpeg' }),
        new File(['two'], 'mirror.jpg', { type: 'image/jpeg' }),
      ],
    },
  })

  expect(screen.getByText('bumper.jpg · Вибрано')).toBeInTheDocument()
  expect(screen.getByText('mirror.jpg · Вибрано')).toBeInTheDocument()
  expect(mediaMocks.upload).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  expect(
    await screen.findByText('bumper.jpg · Завантажено'),
  ).toBeInTheDocument()
  expect(
    screen.getByText('mirror.jpg · Помилка завантаження'),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Створити деталь' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Повторити mirror.jpg' }))
  await screen.findByText('mirror.jpg · Завантажено')
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  await expectPartFormClosed()
  expect(mediaMocks.upload).toHaveBeenCalledTimes(3)
  expect(partMocks.create).toHaveBeenCalledWith(
    expect.objectContaining({
      photoKeys: ['pending/parts/bumper.jpg', 'pending/parts/mirror.jpg'],
    }),
    expect.objectContaining({
      signal: expect.any(AbortSignal) as AbortSignal,
    }),
  )
})

it('removes a selected file without uploading it before save', async () => {
  cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
  mediaMocks.upload.mockResolvedValue({
    storageKey: 'pending/parts/bumper.jpg',
    url: 'https://cdn.example/bumper.jpg',
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new?intake_id=intake-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Bumper' },
  })
  fireEvent.change(screen.getByLabelText('Фото деталі'), {
    target: {
      files: [new File(['one'], 'bumper.jpg', { type: 'image/jpeg' })],
    },
  })
  expect(screen.getByText('bumper.jpg · Вибрано')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Прибрати bumper.jpg' }))
  await vi.waitFor(() =>
    expect(screen.queryByText(/bumper.jpg ·/)).not.toBeInTheDocument(),
  )
  expect(mediaMocks.upload).not.toHaveBeenCalled()
  expect(mediaMocks.remove).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  await expectPartFormClosed()
  expect(partMocks.create).toHaveBeenCalledWith(
    expect.objectContaining({ photoKeys: [] }),
    expect.objectContaining({
      signal: expect.any(AbortSignal) as AbortSignal,
    }),
  )
})

it('allows pending part media selection and removal after quota becomes full', async () => {
  mediaMocks.upload.mockResolvedValue({
    storageKey: 'pending/parts/bumper.jpg',
    url: 'https://cdn.example/bumper.jpg',
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  cabinetMock.snapshot.entitlement.usage.parts = { used: 10, max: 10 }
  fireEvent.change(screen.getByLabelText('Фото деталі'), {
    target: {
      files: [new File(['one'], 'bumper.jpg', { type: 'image/jpeg' })],
    },
  })
  expect(screen.getByText('bumper.jpg · Вибрано')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Прибрати bumper.jpg' }))

  await vi.waitFor(() =>
    expect(screen.queryByText(/bumper.jpg ·/)).not.toBeInTheDocument(),
  )
  expect(mediaMocks.upload).not.toHaveBeenCalled()
  expect(mediaMocks.remove).not.toHaveBeenCalled()
})

it('persists a tenant-authorized labeled car selection without exposing its raw id', async () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Bumper' },
  })
  fireEvent.click(screen.getByRole('button', { name: /З авто/ }))
  await chooseDropdown('Автомобіль-джерело', 'CAR-01 · Ford Focus (2018)')

  expect(
    await screen.findByText('CAR-01 · Ford Focus (2018)'),
  ).toBeInTheDocument()
  expect(screen.queryByLabelText('ID джерела')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Марка сумісності')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))
  await expectPartFormClosed()
  expect(partMocks.create).toHaveBeenCalledWith(
    {
      sourceType: 'car',
      carId: 'car-1',
      name: 'Bumper',
      quantity: 1,
      unit: 'шт',
      condition: 'good',
      photoKeys: [],
    },
    expect.objectContaining({
      signal: expect.any(AbortSignal) as AbortSignal,
    }),
  )
})

it('rechecks cars.view before creating a car-sourced part', async () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Bumper' },
  })
  fireEvent.click(screen.getByRole('button', { name: /З авто/ }))
  await chooseDropdown('Автомобіль-джерело', 'CAR-01 · Ford Focus (2018)')
  cabinetMock.snapshot.permissions.delete('cars.view')
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  await Promise.resolve()
  expect(partMocks.create).not.toHaveBeenCalled()
})

it('rechecks intakes.view before creating an intake-sourced part', async () => {
  cabinetMock.snapshot.features = new Set([FEATURES.IntakeManagement])
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Bumper' },
  })
  fireEvent.click(screen.getByRole('button', { name: /З партії/ }))
  await chooseDropdown('Партія-джерело', 'Партія серпень · Постачальник')
  cabinetMock.snapshot.permissions.delete('intakes.view')
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  await Promise.resolve()
  expect(partMocks.create).not.toHaveBeenCalled()
})

it.each([
  { input: ' 00123-AB ', expected: '00123-AB' },
  { input: '', expected: null },
])(
  'edits and saves OEM code $expected alongside other part fields',
  async ({ input, expected }) => {
    partMocks.get.mockResolvedValue({
      id: 'part-1',
      name: 'Front bumper',
      source: 'car',
      carId: 'car-1',
      carCode: 'CAR-01',
      carBrand: 'Ford',
      carModel: 'Focus',
      carYear: 2018,
      intakeId: null,
      quantityTotal: 2,
      quantityAvailable: 2,
      quantityReserved: 0,
      qrCode: 'RZB-26-1',
      createdByName: 'Olena',
      createdAt: '2026-08-01T10:00:00Z',
      unit: 'pcs',
      condition: 'used',
      notes: 'Old note',
      oemCode: 'OEM-read-only',
      partType: 'body',
      desiredSalePrice: 100,
      photos: [
        {
          id: 'photo-1',
          storageKey: 'tenant-secret/existing.jpg',
          url: 'https://cdn.example/existing.jpg',
          thumbnailUrl: 'https://cdn.example/existing-thumb.jpg',
          sortOrder: 0,
        },
      ],
    })
    render(
      <MemoryRouter initialEntries={['/app/yard/parts/part-1/edit']}>
        <Routes>
          <Route
            path="/app/:tenant/parts/:partId/edit"
            element={<PartsScreen definition={partsDefinition as never} />}
          />
          <Route
            path="/app/:tenant/parts/:partId"
            element={<p>Картка деталі</p>}
          />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByLabelText('Назва')).toHaveValue('Front bumper')
    expect(screen.getAllByRole('region', { name: 'Фото' })).toHaveLength(1)
    // The source is stated, not editable — it is fixed when the part is born.
    expect(await screen.findByText(/З авто · CAR-01/)).toBeInTheDocument()
    expect(screen.queryByLabelText('ID джерела')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Тип джерела')).not.toBeInTheDocument()
    expect(screen.getByLabelText('OEM-код')).toHaveValue('OEM-read-only')
    expect(screen.getByLabelText('OEM-код')).toBeEnabled()
    fireEvent.change(screen.getByLabelText('OEM-код'), {
      target: { value: input },
    })
    // The stepper is a text field with numeric input mode, not <input type=number>.
    expect(screen.getByLabelText('Кількість')).toHaveValue('2')
    expect(
      screen.getByRole('link', { name: 'Існуюче фото 1' }),
    ).toHaveAttribute('href', 'https://cdn.example/existing.jpg')
    expect(screen.queryByText(/tenant-secret/)).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Назва'), {
      target: { value: 'Rear bumper' },
    })
    fireEvent.change(screen.getByLabelText('Кількість'), {
      target: { value: '4' },
    })
    fireEvent.change(screen.getByLabelText('Бажана ціна'), {
      target: { value: '' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }))

    expect(await screen.findByText('Картка деталі')).toBeVisible()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(partMocks.update).toHaveBeenCalledWith(
      'part-1',
      {
        name: 'Rear bumper',
        oemCode: expected,
        condition: 'used',
        notes: 'Old note',
        quantity: 4,
        partType: 'body',
        unit: 'шт',
        photoKeys: ['tenant-secret/existing.jpg'],
        desiredSalePrice: { isSet: true, value: null },
      },
      expect.objectContaining({
        signal: expect.any(AbortSignal) as AbortSignal,
      }),
    )
  },
)

it('guards duplicate creates with aria-busy and exposes mutation failures', async () => {
  cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
  let rejectCreate: ((reason: unknown) => void) | undefined
  partMocks.create.mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        rejectCreate = reject
      }),
  )
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new?intake_id=intake-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Bumper' },
  })
  expect(screen.getByRole('link', { name: 'До запчастин' })).toHaveAttribute(
    'href',
    '/app/yard/parts',
  )
  const submit = screen.getByRole('button', { name: 'Створити деталь' })
  fireEvent.click(submit)
  fireEvent.click(submit)
  expect(submit).toHaveAttribute('aria-busy', 'true')
  expect(submit).toBeDisabled()
  const cancel = screen.getByRole('button', { name: 'Скасувати' })
  expect(screen.getByRole('button', { name: 'До запчастин' })).toBeDisabled()
  expect(cancel).toBeDisabled()
  fireEvent.click(cancel)
  expect(screen.getByRole('region', { name: 'Нова деталь' })).toBeVisible()
  expect(partMocks.create).toHaveBeenCalledTimes(1)
  rejectCreate?.(new Error('failed'))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Не вдалося створити деталь.',
  )
})

it('guards duplicate edits with aria-busy and exposes mutation failures', async () => {
  partMocks.get.mockResolvedValueOnce({
    id: 'part-1',
    source: 'free',
    carId: null,
    intakeId: null,
    name: 'Bumper',
    quantityTotal: 1,
    unit: 'pcs',
    condition: 'used',
    notes: null,
    oemCode: null,
    partType: null,
    desiredSalePrice: null,
  })
  let rejectUpdate: ((reason: unknown) => void) | undefined
  partMocks.update.mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        rejectUpdate = reject
      }),
  )
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1/edit']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId/edit"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  const submit = await screen.findByRole('button', { name: 'Зберегти зміни' })
  fireEvent.click(submit)
  fireEvent.click(submit)
  expect(submit).toHaveAttribute('aria-busy', 'true')
  expect(submit).toBeDisabled()
  expect(partMocks.update).toHaveBeenCalledTimes(1)
  rejectUpdate?.(new Error('failed'))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Не вдалося зберегти зміни.',
  )
  expect(
    screen.getByRole('region', { name: 'Редагувати деталь' }),
  ).toBeVisible()
  expect(screen.getByLabelText('Назва')).toHaveValue('Bumper')
})

it('uses opaque media labels and never renders storage keys', async () => {
  partMocks.get.mockResolvedValueOnce({
    id: 'part-1',
    name: 'Bumper',
    quantityAvailable: 1,
    quantityReserved: 0,
    compatCarBrand: null,
    compatCarModel: null,
    compatCarYear: null,
    oemCode: null,
    condition: 'used',
    status: 'available',
    effectiveSalePrice: null,
    source: 'free',
    reservations: null,
    order: null,
    soldOrders: null,
    photos: [
      {
        id: 'photo-1',
        storageKey: 'tenant-secret/internal/key.jpg',
        url: 'https://cdn.example/photo.jpg',
      },
    ],
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const photo = await screen.findByAltText('Фото деталі Bumper 1')
  expect(photo).toHaveAttribute('src', 'https://cdn.example/photo.jpg')
  expect(screen.queryByText(/tenant-secret/)).not.toBeInTheDocument()
})

it('confirms deletion, prevents duplicates, and reports a server conflict', async () => {
  partMocks.delete.mockRejectedValueOnce({ response: { status: 409 } })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  await screen.findByRole('button', { name: 'Інші дії з деталлю' })
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Інші дії з деталлю' }))
  await user.click(
    await screen.findByRole('menuitem', { name: 'Видалити деталь' }),
  )
  const confirmDelete = await screen.findByRole('button', { name: 'Видалити' })
  fireEvent.click(confirmDelete)
  fireEvent.click(confirmDelete)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Не вдалося видалити деталь через конфлікт.',
  )
  expect(partMocks.delete).toHaveBeenCalledTimes(1)
})

it('fails closed on create when parts.manage is absent', () => {
  cabinetMock.snapshot.permissions = new Set(['parts.view'])
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(screen.getByRole('alert')).toHaveTextContent('Недостатньо прав')
  expect(screen.queryByRole('button', { name: 'Створити деталь' })).toBeNull()
})

it('rechecks the latest parts permission before dispatching create', async () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Bumper' },
  })
  cabinetMock.snapshot.permissions.delete('parts.manage')
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  await Promise.resolve()
  expect(partMocks.create).not.toHaveBeenCalled()
})

it('rechecks the latest parts quota before dispatching create', async () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Bumper' },
  })
  cabinetMock.snapshot.entitlement.usage.parts = { used: 10, max: 10 }
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  await Promise.resolve()
  expect(partMocks.create).not.toHaveBeenCalled()
})

it('applies the parts quota only to create, not edit or delete', async () => {
  cabinetMock.snapshot.entitlement = {
    ...cabinetMock.snapshot.entitlement,
    usage: {
      ...cabinetMock.snapshot.entitlement.usage,
      parts: { used: 10, max: 10 },
    },
  }
  const create = render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  expect(screen.getByRole('alert')).toHaveTextContent('Ліміт деталей вичерпано')
  create.unmount()

  partMocks.get.mockResolvedValue({
    id: 'part-1',
    source: 'free',
    carId: null,
    intakeId: null,
    name: 'Bumper',
    quantityTotal: 1,
    unit: 'pcs',
    condition: 'used',
    notes: null,
    oemCode: null,
    partType: null,
    desiredSalePrice: null,
  })
  const edit = render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1/edit']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId/edit"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  expect(
    await screen.findByRole('button', { name: 'Зберегти зміни' }),
  ).toBeEnabled()
  edit.unmount()

  partMocks.get.mockResolvedValue(null)
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  const user = userEvent.setup()
  await user.click(
    await screen.findByRole('button', { name: 'Інші дії з деталлю' }),
  )
  await user.click(
    await screen.findByRole('menuitem', { name: 'Видалити деталь' }),
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Видалити' }))
  await vi.waitFor(() =>
    expect(partMocks.delete).toHaveBeenCalledWith(
      'part-1',
      expect.objectContaining({
        signal: expect.any(AbortSignal) as AbortSignal,
      }),
    ),
  )
})

it('reports failed and successful part-code copies in the toast outlet', async () => {
  const user = userEvent.setup()
  const writeText = vi
    .fn()
    .mockRejectedValueOnce(new Error('clipboard denied'))
    .mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  })
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Фара',
    source: 'free',
    status: 'available',
    qrCode: 'PART-001',
    condition: 'good',
    quantityTotal: 1,
    quantityAvailable: 1,
    quantityReserved: 0,
    quantitySoldTotal: 0,
    notes: null,
    photos: [],
    desiredSalePrice: null,
    effectiveSalePrice: null,
    createdAt: '2026-08-28T12:00:00Z',
  })
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
        <Routes>
          <Route
            path="/app/:tenant/parts/:partId"
            element={<PartsScreen definition={partsDefinition as never} />}
          />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )

  await user.click(await screen.findByRole('button', { name: 'Копіювати код' }))

  const failure = await screen.findByText('Не вдалося скопіювати код.')
  const failureToast = failure.closest<HTMLElement>('.rz-toast')!
  expect(failureToast).toHaveAttribute('role', 'alert')
  expect(failure.closest('.rz-notice')).toBeNull()
  await user.click(within(failureToast).getByRole('button'))
  expect(screen.queryByText('Код скопійовано.')).toBeNull()

  await user.click(screen.getByRole('button', { name: 'Копіювати код' }))

  expect(writeText).toHaveBeenCalledWith('PART-001')
  expect(screen.queryByText('Не вдалося скопіювати код.')).toBeNull()
  const confirmation = await screen.findByText('Код скопійовано.')
  expect(confirmation.closest('.rz-toast')).toHaveAttribute('role', 'status')
  expect(confirmation.closest('.rz-notice')).toBeNull()
})

it('renders the immutable detail and history contract with permission-aware links', async () => {
  cabinetMock.snapshot.permissions.add('inventory.view')
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Bumper',
    notes: 'Small scratch',
    source: 'car',
    carId: 'car-1',
    carCode: 'CAR-01',
    intakeId: null,
    quantityTotal: 4,
    quantityAvailable: 1,
    quantityReserved: 1,
    quantitySoldTotal: 2,
    createdByName: 'Olena',
    createdAt: '2026-08-28T12:00:00Z',
    compatCarBrand: null,
    compatCarModel: null,
    compatCarYear: null,
    oemCode: null,
    condition: 'used',
    status: 'available',
    effectiveSalePrice: 100,
    photos: [],
    reservations: [
      {
        orderId: 'order-1',
        orderNumber: 42,
        quantity: 1,
        customerName: 'Ivan',
      },
    ],
    order: {
      id: 'order-2',
      number: 43,
      status: 'draft',
      customerName: null,
      createdAt: '2026-08-28T12:00:00Z',
      confirmedAt: null,
      payments: null,
    },
    soldOrders: [
      {
        orderId: 'order-3',
        orderNumber: 44,
        quantitySold: 2,
        unitPrice: 100,
        confirmedAt: '2026-08-28T13:00:00Z',
        customerName: 'Petro',
      },
    ],
  })
  partMocks.history.mockResolvedValue({
    partId: 'part-1',
    events: [
      {
        id: 'event-1',
        eventType: 'created',
        data: 'initial',
        createdAt: '2026-08-28T12:00:00Z',
        user: { id: 'user-1', name: 'Olena' },
        order: { id: 'order-1', number: 42 },
      },
    ],
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByText('Small scratch')).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Наявність' })).toHaveTextContent(
    'прийнято 4 шт',
  )
  // The split is in the availability card, with each figure named.
  const stock = screen.getByRole('region', { name: 'Наявність' })
  expect(stock).toHaveTextContent('Доступно')
  expect(stock).toHaveTextContent('У резерві')
  expect(stock).toHaveTextContent('Продано')
  // Who created the part sits with the note they wrote.
  const notes = screen.getByRole('region', { name: 'Нотатки' })
  expect(notes).toHaveTextContent('Створено')
  expect(notes).toHaveTextContent('Olena')
  // The source is one chip: kind, the car itself, then its plate.
  expect(screen.getByRole('link', { name: /З авто.*CAR-01/ })).toHaveAttribute(
    'href',
    '/app/yard/cars/car-1',
  )
  expect(screen.getByRole('link', { name: 'Редагувати' })).toHaveAttribute(
    'href',
    '/app/yard/parts/part-1/edit',
  )
  expect(
    screen.getByRole('button', { name: 'Перемістити' }),
  ).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Друк стікера' })).toHaveAttribute(
    'href',
    '/app/yard/stickers?part=part-1',
  )
  // The order is named on the event, not turned into a link: the row already
  // reads as one line.
  const historyCard = screen.getByRole('region', { name: 'Історія' })
  expect(historyCard).toHaveTextContent('№ 42')
  expect(within(historyCard).queryByRole('link', { name: /42/ })).toBeNull()
  const historySection = screen.getByRole('region', { name: 'Історія' })
  const created = within(historySection).getByRole('listitem')
  expect(created).toHaveTextContent('Створено')
  expect(created).toHaveTextContent('initial')
  expect(created).toHaveTextContent('Olena')
})

it('reads history payloads as facts and shows an order once', async () => {
  cabinetMock.snapshot.permissions.add('orders.view')
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Карта дверей',
    condition: 'good',
    status: 'reserved',
    source: 'batch',
    quantityTotal: 1,
    quantityAvailable: 0,
    quantityReserved: 1,
    quantitySoldTotal: 0,
    compatCarBrand: null,
    compatCarModel: null,
    compatCarYear: null,
    oemCode: null,
    effectiveSalePrice: 360,
    photos: [],
    createdByName: 'Андрій Мельник',
    createdAt: '2026-07-23T10:53:00Z',
    order: {
      id: 'order-284',
      number: 284,
      status: 'pending',
      customerName: 'Марина Данилюк',
      createdAt: '2026-08-25T16:09:00Z',
      confirmedAt: null,
      payments: null,
    },
    reservations: [
      {
        orderId: 'order-284',
        orderNumber: 284,
        quantity: 1,
        customerName: 'Марина Данилюк',
      },
    ],
    soldOrders: null,
  })
  partMocks.history.mockResolvedValue({
    partId: 'part-1',
    events: [
      {
        id: 'event-1',
        eventType: 'reserved',
        data: '{"order_id": "ee50afa2-e480", "quantity": 1, "order_number": 284}',
        createdAt: '2026-08-25T16:09:00Z',
        user: { id: 'user-2', name: 'Олександр Ковальчук' },
        order: { id: 'order-284', number: 284 },
      },
      {
        id: 'event-2',
        eventType: 'edited',
        data: '{}',
        createdAt: '2026-08-14T15:26:00Z',
        user: { id: 'user-3', name: 'Марія Бондаренко' },
        order: null,
      },
    ],
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const history = await screen.findByRole('region', { name: 'Історія' })
  const [reserved, edited] = within(history).getAllByRole('listitem')
  // Storage ids and braces are not facts a person reads.
  expect(reserved).toHaveTextContent('Зарезервовано')
  expect(reserved).toHaveTextContent('кількість 1')
  expect(reserved).not.toHaveTextContent('ee50afa2')
  expect(reserved).not.toHaveTextContent('order_id')
  expect(edited).toHaveTextContent('Змінено')
  expect(edited).not.toHaveTextContent('{}')

  // The current order is one of the reservations, so it takes a single row.
  const sales = screen.getByRole('region', { name: 'Продажі' })
  expect(within(sales).getAllByRole('link', { name: '№ 284' })).toHaveLength(1)
})

it('filters the whole stock and its counts by marketplace, keeps other filters and resets paging', async () => {
  partMocks.search.mockResolvedValue({
    items: [],
    page: 1,
    pageSize: 30,
    total: 0,
    totalPages: 0,
    olxConnected: true,
  })
  render(
    <MemoryRouter
      initialEntries={[
        '/app/yard/parts?condition=good&page=2&marketplace=attention',
      ]}
    >
      <PartsScreen definition={partsDefinition as never} />
      <LocationProbe />
    </MemoryRouter>,
  )
  const trigger = await screen.findByRole('button', { name: 'Майданчики' })
  const route = screen.getByLabelText('Поточний маршрут')
  expect(route).not.toHaveTextContent('marketplace=')
  expect(partMocks.search.mock.calls[0]?.[0]).not.toHaveProperty('olxStatus')
  fireEvent.click(trigger)
  const menu = within(screen.getByRole('dialog', { name: 'Майданчики' }))
  expect(menu.getAllByRole('button')).toHaveLength(2)
  const option = menu.getByRole('button', { name: 'OLX' })
  fireEvent.click(option)
  expect(option).toHaveAttribute('aria-pressed', 'true')
  const filter = {
    conditions: ['good'],
    olxStatus: 'olx',
    page: 1,
    pageSize: 30,
  }
  expect(partMocks.search).toHaveBeenLastCalledWith(filter, expect.anything())
  expect(partMocks.facets).toHaveBeenLastCalledWith(
    filter,
    expect.anything(),
    expect.anything(),
  )
  expect(route).toHaveTextContent('marketplace=olx')
  expect(route).not.toHaveTextContent('page=')
  fireEvent.click(menu.getByRole('button', { name: 'Усі' }))
  expect(route).toHaveTextContent('?condition=good')
  expect(route).not.toHaveTextContent('marketplace=')
  expect(partMocks.search.mock.calls.at(-1)?.[0]).not.toHaveProperty(
    'olxStatus',
  )
})

it('counts every filter value from the server and narrows the search by it', async () => {
  cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
  render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          path="/app/:tenant/parts"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  // The counts arrive with the facets, which also fill the page-head totals.
  await screen.findByText('усього', { selector: 'dt' })
  openFilter('Стан деталі')
  const conditions = screen.getByRole('dialog', { name: 'Стан деталі' })
  // The numbers are the server's, counted under the rest of the filter.
  expect(
    within(conditions).getByRole('button', { name: /Хороший/i }),
  ).toHaveTextContent('812')
  expect(
    within(conditions).getByRole('button', { name: /Задовільний/i }),
  ).toBeVisible()
  expect(
    within(conditions).getByRole('button', { name: /На запчастини/i }),
  ).toBeVisible()
  fireEvent.click(within(conditions).getByRole('button', { name: /Хороший/i }))

  await vi.waitFor(() =>
    expect(partMocks.search).toHaveBeenLastCalledWith(
      expect.objectContaining({ conditions: ['good'] }),
      expect.anything(),
    ),
  )
  expect(partMocks.facets).toHaveBeenLastCalledWith(
    expect.objectContaining({ conditions: ['good'] }),
    expect.anything(),
    expect.anything(),
  )

  expect(screen.getByRole('button', { name: 'Авто' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Партія' })).toBeVisible()
})

it('keeps the selected car and fills its compatibility and placement filters', async () => {
  const carFacets = {
    statuses: [],
    warehouses: [{ id: 'w1', name: 'Львів, Городоцька', count: 12 }],
    zones: [{ id: 'z1', name: 'Стелаж A3', count: 5 }],
    conditions: [],
    equipmentTypes: [],
    makes: [{ id: 'make-ford', name: 'Ford', count: 12 }],
    models: [{ id: 'model-focus', name: 'Focus', count: 12 }],
    generations: [],
    origins: [],
    qualityFlags: [],
    inventoryLocks: [],
    discrepancies: [],
  }
  partMocks.facets
    .mockResolvedValueOnce(carFacets)
    .mockResolvedValueOnce(carFacets)

  render(
    <MemoryRouter initialEntries={['/app/yard/parts?car_ids=car-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts"
          element={
            <>
              <PartsScreen definition={partsDefinition as never} />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )

  // The preset shows on the toolbar buttons and inside their popovers.
  await vi.waitFor(() => {
    expect(screen.getByRole('button', { name: 'Авто' })).toBeVisible()
    expect(
      screen.getByRole('button', {
        name: 'Склад: Львів, Городоцька · Стелаж A3',
      }),
    ).toBeVisible()
  })
  expect(screen.getByRole('button', { name: 'Авто' })).toHaveTextContent(
    'CAR-01 · Ford Focus (2018)',
  )
  openFilter('Склад: Львів, Городоцька · Стелаж A3')
  expect(screen.getByRole('button', { name: 'Склад' })).toHaveTextContent(
    'Львів, Городоцька',
  )
  expect(screen.getByRole('button', { name: 'Зона' })).toHaveTextContent(
    'Стелаж A3',
  )
  expect(screen.getByLabelText('Поточний маршрут')).toHaveTextContent(
    'car_ids=car-1',
  )
  expect(
    screen.queryByRole('group', { name: 'Вибраний автомобіль' }),
  ).toBeNull()
  expect(
    screen.queryByRole('group', { name: 'Розміщення вибраного автомобіля' }),
  ).toBeNull()

  await vi.waitFor(() =>
    expect(partMocks.search).toHaveBeenLastCalledWith(
      expect.objectContaining({
        carIds: ['car-1'],
        compatibility: {
          makeIds: ['make-ford'],
          modelIds: ['model-focus'],
        },
        warehouseIds: ['w1'],
        zoneIds: ['z1'],
      }),
      expect.anything(),
    ),
  )
})

it('filters by one car or one intake and preserves placement and condition', async () => {
  const user = userEvent.setup()
  cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
  render(
    <MemoryRouter
      initialEntries={[
        '/app/yard/parts?warehouse=warehouse&zone=zone&condition=good&origin=car&make=make-ford&model=model-focus&page=3',
      ]}
    >
      <Routes>
        <Route
          path="/app/:tenant/parts"
          element={
            <>
              <PartsScreen definition={partsDefinition as never} />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
  await user.click(screen.getByRole('button', { name: 'Авто' }))
  await user.click(
    await screen.findByRole('option', { name: 'CAR-01 · Ford Focus (2018)' }),
  )
  await vi.waitFor(() =>
    expect(partMocks.search).toHaveBeenLastCalledWith(
      expect.objectContaining({
        carIds: ['car-1'],
        warehouseIds: ['warehouse'],
        zoneIds: ['zone'],
        conditions: ['good'],
        page: 1,
      }),
      expect.anything(),
    ),
  )
  expect(partMocks.search.mock.lastCall?.[0]).not.toHaveProperty(
    'compatibility',
  )
  expect(partMocks.search.mock.lastCall?.[0]).not.toHaveProperty('originTypes')
  await user.click(screen.getByRole('button', { name: 'Партія' }))
  await user.click(
    await screen.findByRole('option', { name: 'Партія серпень' }),
  )
  await vi.waitFor(() =>
    expect(partMocks.search).toHaveBeenLastCalledWith(
      expect.objectContaining({
        intakeIds: ['intake-1'],
        warehouseIds: ['warehouse'],
        zoneIds: ['zone'],
        conditions: ['good'],
        page: 1,
      }),
      expect.anything(),
    ),
  )
  expect(partMocks.search.mock.lastCall?.[0]).not.toHaveProperty('carIds')
  expect(screen.getByRole('button', { name: 'Авто' })).toHaveTextContent(
    'Авто: усі',
  )
  expect(screen.getByRole('button', { name: 'Партія' })).toHaveTextContent(
    'Партія серпень',
  )
  await user.click(screen.getByRole('button', { name: 'Партія' }))
  await user.click(screen.getByRole('option', { name: 'Партія: усі' }))
  await vi.waitFor(() =>
    expect(partMocks.search.mock.lastCall?.[0]).not.toHaveProperty('intakeIds'),
  )
  expect(screen.getByLabelText('Поточний маршрут')).toHaveTextContent(
    'condition=good',
  )
  expect(screen.getByLabelText('Поточний маршрут')).toHaveTextContent(
    'warehouse=warehouse',
  )
})

it('ignores an aborted stale list failure after filters change', async () => {
  let rejectFirst: ((reason: unknown) => void) | undefined
  partMocks.search
    .mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectFirst = reject
        }),
    )
    .mockResolvedValueOnce({
      items: [
        {
          id: 'part-2',
          name: 'Mirror',
          quantityAvailable: 1,
          quantityReserved: 0,
        },
      ],
      page: 1,
      pageSize: 30,
      total: 1,
      totalPages: 1,
    })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          path="/app/:tenant/parts"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  await vi.waitFor(() => expect(partMocks.search).toHaveBeenCalledOnce())
  fireEvent.change(screen.getByLabelText('Пошук деталей'), {
    target: { value: 'mirror' },
  })
  expect(
    await screen.findByRole('link', { name: 'Mirror' }),
  ).toBeInTheDocument()
  await act(async () => {
    rejectFirst?.(new Error('stale failure'))
    await Promise.resolve()
  })

  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Mirror' })).toBeInTheDocument()
})

it('ignores an aborted stale detail failure after navigation', async () => {
  let rejectFirst: ((reason: unknown) => void) | undefined
  partMocks.get
    .mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectFirst = reject
        }),
    )
    .mockResolvedValueOnce({
      id: 'part-2',
      name: 'Mirror',
      notes: null,
      source: 'free',
      carId: null,
      carCode: null,
      intakeId: null,
      quantityTotal: 1,
      quantityAvailable: 1,
      quantityReserved: 0,
      quantitySoldTotal: 0,
      createdByName: 'Olena',
      createdAt: '2026-08-28T12:00:00Z',
      compatCarBrand: null,
      compatCarModel: null,
      compatCarYear: null,
      oemCode: null,
      condition: 'used',
      status: 'available',
      effectiveSalePrice: null,
      photos: [],
      reservations: null,
      order: null,
      soldOrders: null,
    })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={
            <>
              <PartsScreen definition={partsDefinition as never} />
              <DetailNavigation />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
  await vi.waitFor(() => expect(partMocks.get).toHaveBeenCalledOnce())
  fireEvent.click(screen.getByRole('button', { name: 'Інша деталь' }))
  expect(
    await screen.findByRole('heading', { name: 'Mirror' }),
  ).toBeInTheDocument()
  await act(async () => {
    rejectFirst?.(new Error('stale failure'))
    await Promise.resolve()
  })

  expect(screen.queryByText('Не вдалося завантажити деталь.')).toBeNull()
  expect(screen.getByRole('heading', { name: 'Mirror' })).toBeInTheDocument()
})

it('validates the name and creates with the quantity selected by the stepper', async () => {
  cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new?intake_id=intake-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Кількість'), {
    target: { value: '0' },
  })
  expect(screen.getByLabelText('Кількість')).toHaveValue('1')
  expect(screen.getByRole('button', { name: 'Менше' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'виправте позначені нижче поля',
  )
  expect(partMocks.create).not.toHaveBeenCalled()
  for (const [label, message] of [['Назва', 'Введіть назву деталі']] as const) {
    const control = screen.getByLabelText(label)
    expect(control).toHaveAttribute('aria-invalid', 'true')
    expect(
      document.getElementById(control.getAttribute('aria-describedby') ?? ''),
    ).toHaveTextContent(message)
  }

  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Bumper' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Більше' }))
  fireEvent.click(screen.getByRole('button', { name: 'Більше' }))
  fireEvent.click(screen.getByRole('button', { name: 'Менше' }))
  expect(screen.getByLabelText('Кількість')).toHaveValue('2')
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  await expectPartFormClosed()
  expect(partMocks.create).toHaveBeenCalledWith(
    expect.objectContaining({ quantity: 2 }),
    expect.anything(),
  )
  expect(screen.queryByLabelText('Назва')).toBeNull()
})

it('requires a source selection before creating a car-sourced part', async () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Bumper' },
  })
  fireEvent.click(screen.getByRole('button', { name: /З авто/ }))
  const source = await screen.findByLabelText('Автомобіль-джерело')
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  await vi.waitFor(() => expect(source).toHaveAttribute('aria-invalid', 'true'))
  expect(
    document.getElementById(source.getAttribute('aria-describedby') ?? ''),
  ).toHaveTextContent('Оберіть автомобіль зі списку.')
  expect(partMocks.create).not.toHaveBeenCalled()
})

it('lists each chosen photo with its size and a way to drop it', async () => {
  mediaMocks.upload.mockResolvedValue({
    storageKey: 'pending/parts/bumper.jpg',
    url: 'https://cdn.example/bumper.jpg',
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Фото деталі'), {
    target: {
      files: [new File(['one'], 'bumper.jpg', { type: 'image/jpeg' })],
    },
  })

  const photos = await screen.findByRole('list', { name: 'Вибрані фото' })
  expect(screen.getByText('bumper.jpg · Вибрано')).toBeInTheDocument()
  expect(screen.getByText('3 Б')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'bumper.jpg' })).toBeNull()
  expect(mediaMocks.upload).not.toHaveBeenCalled()
  expect(
    screen.getByRole('button', { name: 'Прибрати bumper.jpg' }),
  ).toBeInTheDocument()
  expect(photos).toBeInTheDocument()
})

const pickableRows = [
  {
    id: 'part-1',
    name: 'Фара ліва',
    photos: [],
    quantityTotal: 2,
    quantityReserved: 0,
    quantityAvailable: 2,
    quantitySoldTotal: 0,
    status: 'available',
    car: null,
    order: null,
  },
  {
    id: 'part-2',
    name: 'Бампер передній',
    photos: [],
    quantityTotal: 1,
    quantityReserved: 0,
    quantityAvailable: 1,
    quantitySoldTotal: 0,
    status: 'available',
    car: null,
    order: null,
  },
]

function renderDirectory() {
  partMocks.search.mockResolvedValue({
    items: pickableRows,
    page: 1,
    pageSize: 30,
    total: 2,
    totalPages: 1,
  })
  return render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          element={
            <>
              <PartsScreen definition={partsDefinition as never} />
              <LocationProbe />
            </>
          }
          path="/app/:tenant/parts"
        />
      </Routes>
    </MemoryRouter>,
  )
}

it('preserves spaces while typing a multi-word parts search and trims only the API query', async () => {
  const user = userEvent.setup()
  partMocks.search.mockResolvedValue({
    items: pickableRows,
    page: 1,
    pageSize: 30,
    total: 2,
    totalPages: 1,
  })
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant/parts',
        element: (
          <>
            <PartsScreen definition={partsDefinition as never} />
            <LocationProbe />
          </>
        ),
      },
    ],
    { initialEntries: ['/app/yard/parts'] },
  )
  render(
    <RouterProvider
      flushSync={(callback) => {
        flushSync(callback)
        return undefined
      }}
      router={router}
    />,
  )
  await screen.findByRole('link', { name: 'Фара ліва' })
  const search = screen.getByLabelText('Пошук деталей')

  await user.type(search, 'Фара ')
  expect(search).toHaveValue('Фара ')
  await user.type(search, 'ліва ')
  expect(search).toHaveValue('Фара ліва ')
  await vi.waitFor(() =>
    expect(partMocks.search).toHaveBeenLastCalledWith(
      expect.objectContaining({ query: 'Фара ліва' }),
      expect.anything(),
    ),
  )
  const params = new URLSearchParams(
    screen.getByLabelText('Поточний маршрут').textContent ?? '',
  )
  expect(params.get('q')).toBe('Фара ліва ')

  await user.clear(search)
  expect(search).toHaveValue('')
  await vi.waitFor(() =>
    expect(partMocks.search.mock.lastCall?.[0]).not.toHaveProperty('query'),
  )
})

it('tells the operator that the parts search accepts a VIN', async () => {
  renderDirectory()

  await screen.findByRole('link', { name: 'Фара ліва' })
  expect(screen.getByLabelText('Пошук деталей')).toHaveAttribute(
    'placeholder',
    'Пошук: назва, OEM, QR або VIN',
  )
})

it('keeps the add button in place but switched off with the reason once the quota is spent', async () => {
  cabinetMock.snapshot.entitlement = {
    ...cabinetMock.snapshot.entitlement,
    usage: {
      ...cabinetMock.snapshot.entitlement.usage,
      parts: { used: 10, max: 10 },
    },
  }
  renderDirectory()

  await screen.findByRole('link', { name: 'Фара ліва' })
  expect(screen.queryByRole('link', { name: 'Додати деталь' })).toBeNull()
  const add = screen.getByRole('button', { name: 'Додати деталь' })
  expect(add).toBeDisabled()
  expect(add).toHaveAttribute('title', 'Ліміт деталей вичерпано.')
})

function StickerProbe() {
  const location = useLocation()
  return <output aria-label="Стікери">{location.search}</output>
}

function renderDirectoryWithStickers() {
  partMocks.search.mockResolvedValue({
    items: pickableRows,
    page: 1,
    pageSize: 30,
    total: 2,
    totalPages: 1,
  })
  return render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          element={<PartsScreen definition={partsDefinition as never} />}
          path="/app/:tenant/parts"
        />
        <Route element={<StickerProbe />} path="/app/:tenant/stickers" />
      </Routes>
    </MemoryRouter>,
  )
}

it('picks rows into a working set whose one bulk action prints their stickers', async () => {
  const user = userEvent.setup()
  renderDirectoryWithStickers()

  await screen.findByRole('link', { name: 'Фара ліва' })
  expect(screen.getByRole('search')).toBeVisible()
  expect(
    screen.queryByRole('region', { name: 'Дії над обраними' }),
  ).not.toBeInTheDocument()

  await user.click(screen.getByRole('checkbox', { name: 'Обрати: Фара ліва' }))
  const bulk = screen.getByRole('region', { name: 'Дії над обраними' })
  // The bulk bar takes the toolbar's place (D15) and counts what is picked.
  expect(bulk).toHaveTextContent('1 деталь обрано')
  expect(screen.queryByRole('search')).toBeNull()
  // Only a read-only action: no bulk price change or delete comes back.
  expect(
    within(bulk)
      .getAllByRole('button')
      .map((b) => b.textContent),
  ).toEqual(['Обрати всі на сторінці (2)', 'Друк стікера', ''])

  await user.click(
    within(bulk).getByRole('button', { name: /Обрати всі на сторінці/ }),
  )
  expect(bulk).toHaveTextContent('2 деталі обрано')

  await user.click(within(bulk).getByRole('button', { name: 'Друк стікера' }))
  expect(await screen.findByLabelText('Стікери')).toHaveTextContent(
    '?part=part-1&part=part-2',
  )
})

it('clears the working set from the bulk bar and gives the toolbar back', async () => {
  const user = userEvent.setup()
  renderDirectory()

  await user.click(
    await screen.findByRole('checkbox', { name: 'Обрати: Бампер передній' }),
  )
  await user.click(screen.getByRole('button', { name: 'Зняти вибір' }))
  expect(
    screen.queryByRole('region', { name: 'Дії над обраними' }),
  ).not.toBeInTheDocument()
  expect(screen.getByRole('search')).toBeVisible()
})

it('keeps the list and known part name while the side card loads, then replaces its skeleton', async () => {
  const user = userEvent.setup()
  let resolvePart!: (value: unknown) => void
  const pendingPart = new Promise((resolve) => {
    resolvePart = resolve
  })
  partMocks.get.mockReturnValue(pendingPart)
  renderDirectory()

  const row = (await screen.findByRole('link', { name: 'Фара ліва' })).closest(
    'tr',
  )!
  await user.click(within(row).getByRole('cell', { name: /2/ }))
  const peek = await screen.findByRole('complementary', {
    name: 'Деталь: Фара ліва',
  })
  expect(peek).toHaveAttribute('aria-busy', 'true')
  expect(within(peek).getByRole('heading', { name: 'Фара ліва' })).toBeVisible()
  expect(within(peek).getByRole('status')).toHaveTextContent(
    'Завантажуємо деталь',
  )
  expect(screen.getByRole('link', { name: 'Бампер передній' })).toBeVisible()
  expect(within(peek).queryByRole('link', { name: 'Друк стікера' })).toBeNull()

  await act(async () => {
    resolvePart({
      id: 'part-1',
      name: 'Фара ліва',
      status: 'available',
      condition: 'good',
      quantityAvailable: 2,
      quantityReserved: 0,
      quantitySoldTotal: 0,
      effectiveSalePrice: 1800,
      unit: 'pcs',
      photos: [],
    })
    await pendingPart
  })
  expect(peek).toHaveAttribute('aria-busy', 'false')
  expect(within(peek).queryByRole('status')).toBeNull()
  expect(within(peek).getByRole('link', { name: 'Друк стікера' })).toBeVisible()
  expect(within(peek).getByText('Наявність')).toBeVisible()
})

it('opens a part beside the list on row click and walks the page from there', async () => {
  const user = userEvent.setup()
  partMocks.get.mockImplementation((id: string) =>
    Promise.resolve({
      id,
      name: id === 'part-1' ? 'Фара ліва' : 'Бампер передній',
      condition: 'used',
      status: 'available',
      source: 'car',
      quantityTotal: 2,
      quantityAvailable: 2,
      quantityReserved: 0,
      quantitySoldTotal: 0,
      oemCode: id === 'part-1' ? '3G1941005' : null,
      effectiveSalePrice: 1800,
      unit: 'pcs',
      photos: [],
      reservations: null,
      order: null,
      soldOrders: null,
      createdByName: 'Olena',
      createdAt: '2026-08-28T12:00:00Z',
    }),
  )
  cabinetMock.snapshot.permissions.add('inventory.view')
  inventoryMocks.getPartZones.mockResolvedValue([
    {
      warehouseId: 'warehouse-1',
      warehouseName: 'Склад без зони',
      zoneId: 'system-zone',
      zoneName: 'Системна зона',
      zoneCode: 'unassigned',
      zoneQrCode: 'QR',
      isSystemUnassigned: true,
    },
  ])
  renderDirectory()

  const row = (await screen.findByRole('link', { name: 'Фара ліва' })).closest(
    'tr',
  )!
  await user.click(within(row).getByRole('cell', { name: /2/ }).closest('td')!)
  const peek = await screen.findByRole('complementary', {
    name: 'Деталь: Фара ліва',
  })
  expect(
    screen.getByRole('link', { name: 'Фара ліва' }).closest('tr'),
  ).toHaveAttribute('data-active', 'true')
  expect(within(peek).getByText('OEM 3G1941005')).toBeVisible()
  expect(within(peek).getByText('Наявність')).toBeVisible()
  expect(
    await within(peek).findByText(
      'Склад без зони · На рівні складу · без зони',
    ),
  ).toBeVisible()
  expect(within(peek).queryByText('Системна зона')).not.toBeInTheDocument()
  expect(
    within(peek).getByRole('link', { name: 'Відкрити картку деталі' }),
  ).toHaveAttribute('href', '/app/yard/parts/part-1')
  expect(
    within(peek).getByRole('button', { name: 'Попередня деталь' }),
  ).toBeDisabled()

  await user.click(
    within(peek).getByRole('button', { name: 'Наступна деталь' }),
  )
  expect(
    await screen.findByRole('complementary', {
      name: 'Деталь: Бампер передній',
    }),
  ).toBeVisible()

  await user.keyboard('{Escape}')
  expect(screen.queryByRole('complementary')).toBeNull()
})

it('does not expose web-only saved filters', async () => {
  renderDirectory()

  await screen.findByRole('link', { name: 'Фара ліва' })
  expect(screen.queryByRole('region', { name: 'Мої подання' })).toBeNull()
  expect(
    screen.queryByRole('button', { name: 'Зберегти ці фільтри' }),
  ).toBeNull()
})

it('uses standard row spacing without exposing density controls', async () => {
  partMocks.search.mockResolvedValue({
    items: pickableRows,
    page: 1,
    pageSize: 30,
    total: 2,
    totalPages: 1,
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          element={<PartsScreen definition={partsDefinition as never} />}
          path="/app/:tenant/parts"
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByRole('table')).toHaveClass('rz-table')
  expect(
    screen.queryByRole('radiogroup', { name: 'Щільність рядків' }),
  ).toBeNull()
  expect(screen.queryByText('Рядки')).toBeNull()
})

it('keeps the top stock totals in sync with the filtered status counts', async () => {
  partMocks.summary.mockResolvedValue({
    total: 1323,
    available: 925,
    reserved: 15,
    sold: 383,
  })
  partMocks.facets.mockResolvedValueOnce({
    statuses: [
      { id: 'available', name: 'available', count: 104 },
      { id: 'reserved', name: 'reserved', count: 4 },
      { id: 'sold', name: 'sold', count: 85 },
    ],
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

  renderDirectory()

  // Each total is a term of the page head's list, named by its label.
  const total = (label: string) =>
    screen.getByText(label, { selector: 'dt' }).parentElement
  await screen.findByText('продано', { selector: 'dt' })
  expect(total('продано')).toHaveTextContent(/^продано\s*85$/)
  expect(total('усього')).toHaveTextContent(/^усього\s*193$/)
  expect(total('доступно')).toHaveTextContent(/^доступно\s*104$/)
  expect(total('у резерві')).toHaveTextContent(/^у резерві\s*4$/)
  // The page size sits with the pagination, not with the totals.
  expect(
    within(
      screen.getByRole('navigation', { name: 'Пагінація деталей' }),
    ).getByText('Розмір сторінки'),
  ).toBeVisible()
})

it('edits a quantity in the row by rewriting the whole record', async () => {
  const user = userEvent.setup()
  localStorage.clear()
  partMocks.search.mockResolvedValue({
    items: pickableRows,
    page: 1,
    pageSize: 30,
    total: 2,
    totalPages: 1,
  })
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Фара ліва',
    condition: 'good',
    notes: 'знята з Focus',
    quantityTotal: 2,
    partType: 'optics',
    unit: 'шт',
    photos: [
      {
        id: 'p1',
        storageKey: 'key-1',
        url: '',
        thumbnailUrl: '',
        sortOrder: 0,
      },
    ],
    desiredSalePrice: 300,
  })
  partMocks.update.mockResolvedValue({ id: 'part-1', desiredSalePrice: 300 })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          element={<PartsScreen definition={partsDefinition as never} />}
          path="/app/:tenant/parts"
        />
      </Routes>
    </MemoryRouter>,
  )

  await user.click(
    await screen.findByRole('button', {
      name: 'Змінити — Кількість — Фара ліва',
    }),
  )
  const input = screen.getByRole('textbox', { name: 'Кількість — Фара ліва' })
  await user.clear(input)
  await user.type(input, '5')
  await user.click(screen.getByRole('button', { name: 'Зберегти значення' }))

  await vi.waitFor(() =>
    expect(partMocks.update).toHaveBeenCalledWith(
      'part-1',
      {
        name: 'Фара ліва',
        condition: 'good',
        notes: 'знята з Focus',
        quantity: 5,
        partType: 'optics',
        unit: 'шт',
        photoKeys: ['key-1'],
        desiredSalePrice: { isSet: false },
      },
      expect.anything(),
    ),
  )
})

it('refuses a quantity that is not a whole number and says so in the cell', async () => {
  const user = userEvent.setup()
  localStorage.clear()
  partMocks.search.mockResolvedValue({
    items: pickableRows,
    page: 1,
    pageSize: 30,
    total: 2,
    totalPages: 1,
  })
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Фара ліва',
    condition: 'good',
    notes: null,
    quantityTotal: 2,
    partType: null,
    unit: 'шт',
    photos: [],
    desiredSalePrice: null,
  })
  partMocks.update.mockClear()
  render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          element={<PartsScreen definition={partsDefinition as never} />}
          path="/app/:tenant/parts"
        />
      </Routes>
    </MemoryRouter>,
  )

  await user.click(
    await screen.findByRole('button', {
      name: 'Змінити — Кількість — Фара ліва',
    }),
  )
  const input = screen.getByRole('textbox', { name: 'Кількість — Фара ліва' })
  await user.clear(input)
  await user.type(input, '2.5{Enter}')

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Кількість — ціле число від нуля.',
  )
  expect(partMocks.update).not.toHaveBeenCalled()
})

it('keeps a locked part read-only in the row and says which session holds it', async () => {
  partMocks.search.mockResolvedValue({
    items: [{ ...pickableRows[0]!, isInventoryLocked: true }],
    page: 1,
    pageSize: 30,
    total: 1,
    totalPages: 1,
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          element={<PartsScreen definition={partsDefinition as never} />}
          path="/app/:tenant/parts"
        />
      </Routes>
    </MemoryRouter>,
  )

  await screen.findByRole('table')
  expect(
    screen.queryByRole('button', { name: 'Змінити — Кількість — Фара ліва' }),
  ).not.toBeInTheDocument()
})

it('retries only the rate-limited warehouse read and keeps the successful facets', async () => {
  partMocks.search.mockRejectedValueOnce({
    kind: 'unknown',
    message: 'throttled',
    status: 429,
    retryAfterSeconds: 1,
  })
  renderDirectory()
  expect(await screen.findByText(/Список оновиться автоматично/)).toBeVisible()
  expect(
    await screen.findByRole('link', { name: 'Фара ліва' }, { timeout: 3000 }),
  ).toBeVisible()
  expect(partMocks.search).toHaveBeenCalledTimes(2)
  expect(partMocks.facets).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('Склад не завантажився')).toBeNull()
})

it('names the network as the reason when the stock list cannot be reached', async () => {
  partMocks.search.mockRejectedValue(
    Object.assign(new Error('Network Error'), {
      isAxiosError: true,
      code: 'ERR_NETWORK',
    }),
  )
  render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          element={<PartsScreen definition={partsDefinition as never} />}
          path="/app/:tenant/parts"
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(
    await screen.findByRole('heading', { name: 'Склад не відповідає' }),
  ).toBeVisible()
  expect(screen.getByText(/Немає звʼязку з сервером/)).toBeVisible()
})

it('blames the server, not the network, when the request came back 500', async () => {
  partMocks.search.mockRejectedValue(
    Object.assign(new Error('boom'), {
      isAxiosError: true,
      response: { status: 500, data: {} },
    }),
  )
  render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          element={<PartsScreen definition={partsDefinition as never} />}
          path="/app/:tenant/parts"
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(
    await screen.findByRole('heading', { name: 'Склад не завантажився' }),
  ).toBeVisible()
})

it('opens the new part as a standalone page and names the next thing to fix', async () => {
  cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
  const user = userEvent.setup()

  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new?intake_id=intake-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const drawer = await screen.findByRole('region', { name: 'Нова деталь' })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(within(drawer).getByText(/Введіть назву деталі/)).toBeVisible()

  await user.type(within(drawer).getByLabelText('Назва'), 'Цапфа RR')

  expect(within(drawer).getByText('Фото можна додати пізніше.')).toBeVisible()
})

it('spells out what each condition means, not just its name', async () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const scrap = await screen.findByRole('radio', { name: 'На запчастини' })
  expect(scrap).toHaveAccessibleDescription(/Несправна або некомплектна/)
  expect(screen.getByRole('radio', { name: 'Хороший' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
})

it('starts a part from a car page with that car already chosen', async () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new?car_id=car-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByRole('button', { name: /З авто/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(
    screen.getByRole('button', { name: 'Автомобіль-джерело' }),
  ).toHaveTextContent('CAR-01 · Ford Focus (2018)')
})

it('hides the create-car action after choosing a source car and restores it when cleared', async () => {
  cabinetMock.snapshot.permissions.add('cars.manage')
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(
    screen.getByRole('link', { name: 'Створити автомобіль' }),
  ).toBeVisible()
  const source = await screen.findByRole('button', {
    name: 'Автомобіль-джерело',
  })
  await chooseDropdown('Автомобіль-джерело', 'CAR-01 · Ford Focus (2018)')
  expect(screen.queryByRole('link', { name: 'Створити автомобіль' })).toBeNull()

  fireEvent.click(source)
  fireEvent.click(
    await screen.findByRole('option', { name: 'Оберіть автомобіль' }),
  )
  expect(
    screen.getByRole('link', { name: 'Створити автомобіль' }),
  ).toBeVisible()
})

it('shows the selected source car as compatibility without an empty vehicle form', async () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new?car_id=car-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(await screen.findByText('Ford Focus')).toBeVisible()
  expect(
    screen.getByText('З вибраного авто-джерела. Змінюється разом із джерелом.'),
  ).toBeVisible()
  expect(screen.queryByRole('region', { name: 'Авто 1' })).toBeNull()
})

it('adds and removes extra compatibility inline on demand', async () => {
  const user = userEvent.setup()

  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  expect(screen.queryByRole('region', { name: 'Авто 1' })).toBeNull()

  await user.click(screen.getByRole('button', { name: 'Додати ще авто' }))
  const vehicle = within(await screen.findByRole('region', { name: 'Авто 1' }))
  expect(screen.queryByRole('dialog', { name: 'Додати сумісність' })).toBeNull()
  fireEvent.click(vehicle.getByRole('button', { name: 'Марка' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Ford' }))
  fireEvent.click(vehicle.getByRole('button', { name: 'Модель' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Focus' }))
  fireEvent.click(vehicle.getByText('Уточнити роки сумісності'))
  fireEvent.change(vehicle.getByLabelText('Рік від'), {
    target: { value: '2018' },
  })
  expect(vehicle.getByLabelText('Рік від')).toHaveValue('2018')
  await user.click(vehicle.getByRole('button', { name: 'Прибрати' }))

  expect(screen.queryByRole('region', { name: 'Авто 1' })).toBeNull()
})

it('searches Core for a make beyond the initial page', async () => {
  cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
  equipmentMocks.makes
    .mockResolvedValueOnce([
      { id: 'make-ford', equipmentTypeId: 'type-car', name: 'Ford' },
    ])
    .mockResolvedValueOnce([
      { id: 'make-rivian', equipmentTypeId: 'type-car', name: 'Rivian' },
    ])
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new?intake_id=intake-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Цапфа' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Додати ще авто' }))
  const vehicle = within(screen.getByRole('region', { name: 'Авто 1' }))
  fireEvent.click(vehicle.getByRole('button', { name: 'Марка' }))
  await screen.findByRole('option', { name: 'Ford' })
  fireEvent.change(screen.getByRole('searchbox', { name: 'Пошук: Марка' }), {
    target: { value: 'Rivian' },
  })
  fireEvent.click(await screen.findByRole('option', { name: 'Rivian' }))
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  await expectPartFormClosed()
  expect(equipmentMocks.makes.mock.calls.at(-1)?.slice(0, 2)).toEqual([
    'type-car',
    'Rivian',
  ])
  expect(partMocks.create.mock.calls[0]?.[0]).toMatchObject({
    compatibilities: [
      { equipmentTypeId: 'type-car', makeId: 'make-rivian', modelId: null },
    ],
  })
})

it('submits extra compatibility together with the source car', async () => {
  partMocks.create.mockResolvedValue({ id: 'part-new' })

  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new?car_id=car-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Цапфа' },
  })
  expect(await screen.findByText('Ford Focus')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Додати ще авто' }))
  const vehicle = within(screen.getByRole('region', { name: 'Авто 2' }))
  fireEvent.click(vehicle.getByRole('button', { name: 'Марка' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Ford' }))
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

  await expectPartFormClosed()
  expect(partMocks.create.mock.calls[0]?.[0]).toMatchObject({
    carId: 'car-1',
    compatibilities: [
      {
        equipmentTypeId: 'type-car',
        makeId: 'make-ford',
        modelId: null,
      },
    ],
  })
  expect(partMocks.replaceCompatibilities).not.toHaveBeenCalled()
})

it('omits the unsupported order action from the part menu', async () => {
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Bumper',
    condition: 'fair',
    status: 'available',
    source: 'free',
    quantityTotal: 1,
    quantityAvailable: 1,
    quantityReserved: 0,
    quantitySoldTotal: 0,
    oemCode: null,
    effectiveSalePrice: 180,
    desiredSalePrice: 180,
    photos: [],
    reservations: null,
    order: null,
    soldOrders: null,
    createdByName: 'Olena',
    createdAt: '2026-08-28T12:00:00Z',
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  // The record menu contains only supported actions.
  await userEvent
    .setup()
    .click(await screen.findByRole('button', { name: 'Інші дії з деталлю' }))
  expect(
    screen.queryByRole('menuitem', { name: 'Додати в замовлення' }),
  ).toBeNull()
  expect(
    screen.getByRole('menuitem', { name: 'Видалити деталь' }),
  ).toBeVisible()
})

it('offers the price only as a warning while the part has none', async () => {
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Bumper',
    condition: 'fair',
    status: 'available',
    source: 'free',
    quantityTotal: 1,
    quantityAvailable: 1,
    quantityReserved: 0,
    quantitySoldTotal: 0,
    oemCode: null,
    effectiveSalePrice: null,
    desiredSalePrice: null,
    photos: [],
    reservations: null,
    order: null,
    soldOrders: null,
    createdByName: 'Olena',
    createdAt: '2026-08-28T12:00:00Z',
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const price = await screen.findByRole('region', { name: 'Ціна продажу' })
  expect(within(price).getByText('Ціни ще немає')).toBeVisible()
  expect(
    within(price).getByText('Без ціни деталь не можна додати в замовлення.'),
  ).toBeVisible()
  expect(within(price).queryByRole('link', { name: 'Змінити' })).toBeNull()
})

it('shows warehouse-level placement and reserves the empty state for no locations', async () => {
  const part = {
    id: 'part-1',
    name: 'Bumper',
    condition: 'fair',
    status: 'available',
    source: 'free',
    quantityTotal: 1,
    quantityAvailable: 1,
    quantityReserved: 0,
    quantitySoldTotal: 0,
    oemCode: null,
    effectiveSalePrice: 180,
    desiredSalePrice: 180,
    photos: [],
    reservations: null,
    order: null,
    soldOrders: null,
    createdByName: 'Olena',
    createdAt: '2026-08-28T12:00:00Z',
  }
  partMocks.get.mockResolvedValue(part)
  cabinetMock.snapshot.permissions.add('inventory.view')
  const { unmount } = render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const placement = await screen.findByRole('region', {
    name: 'Місце на складі',
  })
  expect(await within(placement).findByText('Склад А')).toBeVisible()
  unmount()

  // Warehouse-level placement is represented by the warehouse’s system zone.
  inventoryMocks.getPartZones.mockResolvedValueOnce([
    {
      isSystemUnassigned: true,
      warehouseId: 'wh-1',
      warehouseName: 'Склад А',
      zoneCode: '—',
      zoneId: 'zone-0',
      zoneName: 'Без зони',
      zoneQrCode: 'QR',
    },
  ])
  const warehouseOnlyView = render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const warehouseOnly = await screen.findByRole('region', {
    name: 'Місце на складі',
  })
  expect(
    await within(warehouseOnly).findByText('На рівні складу · без зони'),
  ).toBeVisible()
  expect(within(warehouseOnly).getByText('Склад А')).toBeVisible()
  expect(
    within(warehouseOnly).queryByText('Не розміщена'),
  ).not.toBeInTheDocument()
  expect(within(warehouseOnly).queryByText('Без зони')).not.toBeInTheDocument()
  warehouseOnlyView.unmount()

  inventoryMocks.getPartZones.mockResolvedValueOnce([])
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  expect(await screen.findByText('Не розміщена')).toBeVisible()
})

it('shows reservation data without unsupported actions, amounts or delivery placeholders', async () => {
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Bumper',
    condition: 'fair',
    status: 'reserved',
    source: 'free',
    quantityTotal: 5,
    quantityAvailable: 2,
    quantityReserved: 2,
    quantitySoldTotal: 1,
    oemCode: null,
    effectiveSalePrice: 180,
    desiredSalePrice: 180,
    photos: [],
    order: null,
    soldOrders: null,
    reservations: [
      {
        orderId: 'order-1042',
        orderNumber: 1042,
        quantity: 1,
        customerName: 'Андрій Коваль',
      },
      {
        orderId: 'order-1045',
        orderNumber: 1045,
        quantity: 1,
        customerName: 'СТО «Мотор-Сервіс»',
      },
    ],
    createdByName: 'Olena',
    createdAt: '2026-08-28T12:00:00Z',
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const sales = await screen.findByRole('region', { name: 'Продажі' })
  expect(within(sales).getByText('Андрій Коваль')).toBeVisible()
  expect(within(sales).getByText('СТО «Мотор-Сервіс»')).toBeVisible()
  expect(
    within(sales)
      .getAllByRole('columnheader')
      .map((header) => header.textContent),
  ).toEqual(['Замовлення', 'Клієнт', 'Статус', 'К-сть'])
  expect(
    within(sales).queryByRole('button', { name: /Продовжити|Повернення/ }),
  ).not.toBeInTheDocument()
  expect(within(sales).queryByText('—')).not.toBeInTheDocument()
  expect(sales).not.toHaveTextContent('спосіб доставки')
  expect(sales).not.toHaveTextContent('тримається, доки')
  expect(sales).not.toHaveTextContent('У резерві на')
  expect(sales).not.toHaveTextContent('Знижки')
  expect(sales).not.toHaveTextContent('Разом продано')
  expect(sales).not.toHaveTextContent('Виручка')
})

it('groups history by day and narrows it to what was asked for', async () => {
  const user = userEvent.setup()
  cabinetMock.tenant.accountingCurrency = 'UAH'
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Bumper',
    condition: 'fair',
    status: 'available',
    source: 'free',
    quantityTotal: 1,
    quantityAvailable: 1,
    quantityReserved: 0,
    quantitySoldTotal: 0,
    oemCode: null,
    effectiveSalePrice: 180,
    desiredSalePrice: 180,
    photos: [],
    order: null,
    soldOrders: null,
    reservations: null,
    createdByName: 'Olena',
    createdAt: '2026-08-28T12:00:00Z',
  })
  partMocks.history.mockResolvedValue({
    partId: 'part-1',
    events: [
      {
        id: 'e1',
        eventType: 'sold',
        data: '{"quantity":2,"unit_price":1000,"total_price":2000}',
        createdAt: '2026-09-19T14:48:00Z',
        user: { id: 'u1', name: 'Олег Ткач' },
        order: { id: 'o-1037', number: 1037 },
      },
      {
        id: 'e2',
        eventType: 'updated',
        data: '{"old_price":200,"new_price":180}',
        createdAt: '2026-08-02T06:15:00Z',
        user: { id: 'u2', name: 'Марія Бондаренко' },
        order: null,
      },
      {
        id: 'e3',
        eventType: 'placed',
        data: '{"zone":"A-3-2"}',
        createdAt: '2026-08-02T05:08:00Z',
        user: { id: 'u2', name: 'Марія Бондаренко' },
        order: null,
      },
    ],
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const card = await screen.findByRole('region', { name: 'Історія' })
  // Two days, and the two events of the second one share a single heading.
  expect(within(card).getByText('19.09.2026')).toBeVisible()
  expect(within(card).getAllByText('02.08.2026')).toHaveLength(1)
  expect(within(card).getByText('кількість 2 · ціна 1000 ₴')).toBeVisible()
  // A before-and-after pair earns the arrow; a lone fact does not.
  expect(within(card).getByText('200')).toBeVisible()
  expect(within(card).getByText('180')).toBeVisible()

  await user.click(within(card).getByRole('button', { name: 'Ціна' }))

  expect(within(card).queryByText('Продано')).toBeNull()
  expect(within(card).getByText('Змінено')).toBeVisible()
})

it('narrows the sales table to reserves or to sales', async () => {
  const user = userEvent.setup()
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Bumper',
    condition: 'fair',
    status: 'reserved',
    source: 'free',
    quantityTotal: 3,
    quantityAvailable: 0,
    quantityReserved: 1,
    quantitySoldTotal: 2,
    oemCode: null,
    effectiveSalePrice: 180,
    desiredSalePrice: 200,
    photos: [],
    order: null,
    reservations: [
      {
        orderId: 'order-1042',
        orderNumber: 1042,
        quantity: 1,
        customerName: 'Андрій Коваль',
      },
    ],
    soldOrders: [
      {
        orderId: 'order-1037',
        orderNumber: 1037,
        quantitySold: 2,
        unitPrice: 180,
        confirmedAt: '2026-09-19T14:48:00Z',
        customerName: 'Олег Шевчук',
      },
    ],
    createdByName: 'Olena',
    createdAt: '2026-08-28T12:00:00Z',
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/part-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/:partId"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  const sales = await screen.findByRole('region', { name: 'Продажі' })
  // Actual sold quantities and prices remain; no historical discount is inferred.
  expect(sales).not.toHaveTextContent('Знижки')
  expect(within(sales).getAllByText('360')).toHaveLength(2)
  expect(
    within(sales).getByRole('columnheader', { name: 'Сума' }),
  ).toBeVisible()
  expect(within(sales).getByText('Андрій Коваль')).toBeVisible()
  expect(within(sales).getByText('Олег Шевчук')).toBeVisible()
  expect(
    within(sales).getByText('Продано', { selector: '.rz-pill' }),
  ).toHaveClass('rz-pill--danger')

  await user.click(within(sales).getByRole('button', { name: /У резерві/ }))
  expect(
    within(sales).queryByRole('columnheader', { name: 'Сума' }),
  ).not.toBeInTheDocument()
  expect(sales).not.toHaveTextContent('Разом продано')

  await user.click(within(sales).getByRole('button', { name: /Продано/ }))

  expect(within(sales).queryByText('Андрій Коваль')).toBeNull()
  expect(within(sales).getByText('Олег Шевчук')).toBeVisible()
})

it('requires a source for manual creation and does not offer free parts', async () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  expect(
    screen.queryByRole('button', { name: /Вільна/ }),
  ).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Фара' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Деталь не створено',
  )
  expect(partMocks.create).not.toHaveBeenCalled()
})

it('resets a saved free source filter visibly without sending it to search', async () => {
  partMocks.search.mockResolvedValue({
    items: [],
    page: 1,
    pageSize: 30,
    total: 0,
    totalPages: 0,
  })
  render(
    <StrictMode>
      <ToastProvider>
        <MemoryRouter initialEntries={['/app/yard/parts?origin=free']}>
          <Routes>
            <Route
              path="/app/:tenant/parts"
              element={<PartsScreen definition={partsDefinition as never} />}
            />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </StrictMode>,
  )
  expect(
    (
      await screen.findByText(/Фільтр «Вільні запчастини» скинуто/, {
        selector: '.rz-toast__msg',
      })
    ).closest('[role="status"]'),
  ).toBeVisible()
  expect(
    screen.queryByRole('button', { name: /^Вільна/ }),
  ).not.toBeInTheDocument()
  expect(document.querySelectorAll('.rz-toast')).toHaveLength(1)
  expect(document.querySelector('.rz-notice--info')).toBeNull()
  for (const call of partMocks.search.mock.calls)
    expect(call[0]).not.toHaveProperty('originTypes')
})

it('does not offer archived cars for new parts', async () => {
  selectorMocks.cars.mockResolvedValue({
    items: [
      {
        id: 'old-car',
        code: 'OLD',
        brand: 'Ford',
        model: 'Focus',
        status: 'archived',
      },
    ],
    page: 1,
    pageSize: 300,
    total: 1,
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  await act(async () => {
    await Promise.resolve()
  })
  fireEvent.click(screen.getByRole('button', { name: 'Автомобіль-джерело' }))
  expect(screen.queryByRole('option', { name: /OLD/ })).not.toBeInTheDocument()
  expect(selectorMocks.cars).toHaveBeenCalledWith(
    expect.objectContaining({ status: 'active' }),
    expect.anything(),
  )
})

it('blocks a stale direct create link to an archived car before any part write', async () => {
  selectorMocks.car.mockResolvedValue({ id: 'car-1', status: 'archived' })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts/new?car_id=car-1']}>
      <Routes>
        <Route
          path="/app/:tenant/parts/new"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Фара' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'До архівного автомобіля не можна додавати деталі.',
  )
  expect(partMocks.create).not.toHaveBeenCalled()
})

it('does not offer part import without an enabled tenant flag', async () => {
  render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          path="/app/:tenant/parts"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
      </Routes>
    </MemoryRouter>,
  )

  await vi.waitFor(() => expect(partMocks.search).toHaveBeenCalled())
  expect(
    screen.queryByRole('link', { name: 'Імпорт запчастин' }),
  ).not.toBeInTheDocument()
})

it('offers the existing import link when the tenant flag is enabled', async () => {
  flagMocks.get.mockResolvedValue({ 'parts.bulk-import': true })
  render(
    <FeatureFlagsProvider>
      <MemoryRouter initialEntries={['/app/yard/parts']}>
        <Routes>
          <Route
            path="/app/:tenant/parts"
            element={<PartsScreen definition={partsDefinition as never} />}
          />
        </Routes>
      </MemoryRouter>
    </FeatureFlagsProvider>,
  )
  expect(
    await screen.findByRole('link', { name: 'Імпорт запчастин' }),
  ).toHaveAttribute('href', '/app/yard/parts/imports')
})

function renderInLocale(locale: Locale, entry: string, path: string) {
  return render(
    <LocaleProvider locale={locale} syncDocumentLang={false}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route
            element={<PartsScreen definition={partsDefinition as never} />}
            path={path}
          />
        </Routes>
      </MemoryRouter>
    </LocaleProvider>,
  )
}

it('reads the parts directory in English (UK)', async () => {
  cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
  partMocks.search.mockResolvedValue({
    items: pickableRows,
    page: 1,
    pageSize: 30,
    total: 2,
    totalPages: 3,
  })
  renderInLocale('en-GB', '/app/yard/parts', '/app/:tenant/parts')

  await screen.findByRole('link', { name: 'Фара ліва' })
  expect(screen.getByRole('heading', { name: 'Parts', level: 1 })).toBeVisible()
  expect(screen.getByLabelText('Search parts')).toHaveAttribute(
    'placeholder',
    'Search: name, OEM, QR or VIN',
  )
  expect(screen.getByRole('link', { name: 'Add part' })).toBeVisible()
  expect(screen.getByRole('button', { name: /In stock/ })).toBeVisible()
  openFilter('Part condition')
  expect(screen.getByRole('button', { name: /For parts/ })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Car' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Intake' })).toBeVisible()
  // Nothing is narrowed yet, so there is nothing to reset.
  expect(screen.queryByRole('button', { name: 'Reset filters' })).toBeNull()
  expect(
    screen.getByRole('columnheader', { name: 'Source car' }),
  ).toBeInTheDocument()
  expect(screen.getAllByText('Available').length).toBeGreaterThan(0)
  expect(screen.getByText('Page 1 of 3')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Next page' })).toHaveTextContent(
    'Next',
  )
  expect(screen.queryByText('Деталі')).toBeNull()
})

it('reads the new-part form in English (UK) and Polish', async () => {
  cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
  const user = userEvent.setup()
  const { unmount } = renderInLocale(
    'en-GB',
    '/app/yard/parts/new?intake_id=intake-1',
    '/app/:tenant/parts/new',
  )

  const drawer = await screen.findByRole('region', { name: 'New part' })
  expect(within(drawer).getByText('Warehouse · Parts')).toBeVisible()
  expect(
    within(drawer).getByRole('button', { name: 'Create part' }),
  ).toBeVisible()
  expect(within(drawer).getByRole('button', { name: 'Cancel' })).toBeVisible()
  expect(
    await within(drawer).findByRole('button', { name: 'Source intake' }),
  ).toHaveTextContent('Партія серпень · Постачальник')
  expect(within(drawer).getByLabelText('Source intake')).toBeVisible()
  expect(within(drawer).getByRole('radio', { name: 'For parts' })).toBeVisible()
  expect(
    within(drawer).getByText(
      'Faulty or incomplete. For stripping or rebuilding.',
    ),
  ).toBeVisible()
  expect(within(drawer).getByLabelText('Unit')).toHaveValue('pcs')
  expect(within(drawer).getByLabelText('Part photos')).toBeInTheDocument()
  expect(within(drawer).getByText(/Enter the part name/)).toBeVisible()

  await user.type(within(drawer).getByLabelText('Name'), 'Hub carrier RR')
  expect(within(drawer).getByText('You can add photos later.')).toBeVisible()

  await user.click(within(drawer).getByRole('button', { name: 'Create part' }))
  await expectPartFormClosed()
  expect(partMocks.create).toHaveBeenCalledWith(
    expect.objectContaining({ unit: 'шт', name: 'Hub carrier RR' }),
    expect.anything(),
  )
  unmount()

  renderInLocale('pl', '/app/yard/parts/new', '/app/:tenant/parts/new')
  const polish = await screen.findByRole('region', { name: 'Nowa część' })
  expect(
    within(polish).getByRole('button', { name: 'Utwórz część' }),
  ).toBeVisible()
  expect(within(polish).getByLabelText('Jednostka')).toHaveValue('szt.')
})

it('reads a known source error code on create in the interface language', async () => {
  cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
  partMocks.create.mockRejectedValueOnce({
    kind: 'conflict',
    code: 'PART_SOURCE_ARCHIVED',
    message: 'Server text',
  })
  const user = userEvent.setup()
  renderInLocale(
    'en-GB',
    '/app/yard/parts/new?intake_id=intake-1',
    '/app/:tenant/parts/new',
  )
  const drawer = await screen.findByRole('region', { name: 'New part' })
  await user.type(within(drawer).getByLabelText('Name'), 'Bumper')
  await user.click(within(drawer).getByRole('button', { name: 'Create part' }))

  expect(
    await within(drawer).findByText(
      'The car is archived — new parts can’t be added to it. Choose another car.',
    ),
  ).toBeVisible()

  partMocks.create.mockRejectedValueOnce({
    kind: 'conflict',
    code: 'SOMETHING_NEW',
    message: 'Message from the server',
  })
  await user.click(within(drawer).getByRole('button', { name: 'Create part' }))
  expect(
    await within(drawer).findByText(
      'Couldn’t complete the action because of a data conflict.',
    ),
  ).toBeVisible()
})

it('reads the part page and its history in English (UK)', async () => {
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Bumper',
    condition: 'fair',
    status: 'sold',
    source: 'free',
    quantityTotal: 1,
    quantityAvailable: 0,
    quantityReserved: 0,
    quantitySoldTotal: 1,
    oemCode: null,
    unit: 'шт',
    effectiveSalePrice: 180,
    desiredSalePrice: 180,
    photos: [],
    order: null,
    soldOrders: null,
    reservations: null,
    createdByName: 'Olena',
    createdAt: '2026-08-28T12:00:00Z',
  })
  partMocks.history.mockResolvedValue({
    partId: 'part-1',
    events: [
      {
        id: 'e1',
        eventType: 'sold',
        data: '{"quantity":2}',
        createdAt: '2026-09-19T21:48:00Z',
        user: { id: 'u1', name: 'Oleh' },
        order: { id: 'o-1037', number: 1037 },
      },
    ],
  })
  renderInLocale(
    'en-GB',
    '/app/yard/parts/part-1',
    '/app/:tenant/parts/:partId',
  )

  const history = await screen.findByRole('region', { name: 'History' })
  // 21:48 UTC is already the next day in Kyiv, the business time zone.
  expect(within(history).getByText('20/09/2026')).toBeVisible()
  expect(within(history).getByText('00:48')).toBeVisible()
  expect(within(history).getByText('Sold')).toBeVisible()
  expect(within(history).getByText('No. 1037')).toBeVisible()
  expect(screen.getByText('Fair condition')).toBeVisible()
  expect(screen.getByText('0 photos')).toBeVisible()
  expect(screen.getByText('per 1 pcs')).toBeVisible()
  // The way back is the breadcrumb.
  expect(screen.getByRole('link', { name: 'Parts' })).toHaveAttribute(
    'href',
    '/app/yard/parts',
  )
})

describe('asking price and the accounting currency', () => {
  const renderNewPart = () =>
    render(
      <MemoryRouter initialEntries={['/app/yard/parts/new?intake_id=intake-1']}>
        <Routes>
          <Route
            path="/app/:tenant/parts/new"
            element={<PartsScreen definition={partsDefinition as never} />}
          />
        </Routes>
      </MemoryRouter>,
    )

  it('keeps the typed part when the owner leaves to choose the currency', () => {
    cabinetMock.tenant = {
      id: 'tenant-1',
      slug: 'yard',
      accountingCurrency: null,
      currencyLocked: false,
    }
    cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
    renderNewPart()
    fireEvent.change(screen.getByLabelText('Назва'), {
      target: { value: 'Фара ліва' },
    })

    expect(screen.getByLabelText('Бажана ціна')).toBeDisabled()
    expect(
      screen.getByText('Чернетку збережемо, після вибору повернемо сюди.'),
    ).toBeVisible()
    const link = screen.getByRole('link', { name: 'Обрати валюту обліку →' })
    expect(link).toHaveAttribute(
      'href',
      `/app/yard/settings/business?return_to=${encodeURIComponent('/app/yard/parts/new?intake_id=intake-1')}`,
    )
    fireEvent.click(link)
    expect(sessionStorage.getItem('rozbirka:part-create-draft')).toContain(
      'Фара ліва',
    )
  })

  it('treats 0 as the first price and saves it in the shown currency', async () => {
    cabinetMock.tenant = {
      id: 'tenant-1',
      slug: 'yard',
      accountingCurrency: 'USD',
      currencyLocked: false,
    }
    cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
    partMocks.create.mockResolvedValueOnce({ id: 'part-9' })
    renderNewPart()
    fireEvent.change(screen.getByLabelText('Назва'), {
      target: { value: 'Фара ліва' },
    })
    fireEvent.change(screen.getByLabelText('Бажана ціна'), {
      target: { value: '0' },
    })

    expect(
      screen.getByText(
        'Після збереження цієї ціни валюту обліку USD буде зафіксовано.',
      ),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

    await expectPartFormClosed()
    expect(tenantMocks.list).toHaveBeenCalled()
    expect(partMocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ desiredSalePrice: 0 }),
      expect.anything(),
    )
  })

  it('keeps a yen price whole, as Core does, and does not save', async () => {
    cabinetMock.tenant = {
      id: 'tenant-1',
      slug: 'yard',
      accountingCurrency: 'JPY',
      currencyLocked: true,
    }
    cabinetMock.snapshot.features.add(FEATURES.IntakeManagement)
    renderNewPart()
    fireEvent.change(screen.getByLabelText('Назва'), {
      target: { value: 'Фара ліва' },
    })
    fireEvent.change(screen.getByLabelText('Бажана ціна'), {
      target: { value: '1500.5' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))

    expect(
      (
        await screen.findAllByText(
          'Сума в JPY має бути цілою, без дробової частини.',
        )
      )[0],
    ).toBeVisible()
    expect(partMocks.create).not.toHaveBeenCalled()
  })
})

describe('the owner’s first part', () => {
  const renderNewPart = () =>
    render(
      <MemoryRouter initialEntries={['/app/yard/parts/new']}>
        <Routes>
          <Route
            path="/app/:tenant/parts/new"
            element={<PartsScreen definition={partsDefinition as never} />}
          />
        </Routes>
      </MemoryRouter>,
    )
  const fillAndSave = async () => {
    fireEvent.change(screen.getByLabelText('Назва'), {
      target: { value: 'Bumper' },
    })
    fireEvent.click(screen.getByRole('button', { name: /З авто/ }))
    await chooseDropdown('Автомобіль-джерело', 'CAR-01 · Ford Focus (2018)')
    await screen.findByText('CAR-01 · Ford Focus (2018)')
    fireEvent.click(screen.getByRole('button', { name: 'Створити деталь' }))
  }

  it('opens the saved part even when it completes onboarding', async () => {
    onboardingMocks.get
      .mockReset()
      .mockResolvedValueOnce(onboardingFacts)
      .mockResolvedValueOnce({
        ...onboardingFacts,
        completed: true,
        firstPartCreated: true,
      })
    renderNewPart()
    await fillAndSave()

    await expectPartFormClosed()
    expect(screen.queryByText('Основне налаштування завершено')).toBeNull()
    expect(partMocks.create).toHaveBeenCalledOnce()
  })

  it('opens the saved part when onboarding remains incomplete', async () => {
    onboardingMocks.get.mockReset().mockResolvedValue(onboardingFacts)
    renderNewPart()
    await fillAndSave()

    await expectPartFormClosed()
    expect(partMocks.create).toHaveBeenCalledOnce()
  })
})

it('closes editing after a lost response only when the saved changes are confirmed', async () => {
  const stored = {
    id: 'part-1',
    source: 'free',
    carId: null,
    intakeId: null,
    name: 'Дзеркало дверей L',
    quantityTotal: 1,
    unit: 'pcs',
    condition: 'fair',
    notes: null,
    oemCode: null,
    partType: null,
    desiredSalePrice: null,
    photos: [],
  }
  partMocks.get.mockResolvedValue(stored)
  partMocks.update.mockRejectedValueOnce({
    kind: 'network',
    message: 'offline',
  })
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant/parts/:partId/edit',
        element: <PartsScreen definition={partsDefinition as never} />,
      },
      { path: '/app/:tenant/parts/:partId', element: <p>Картка деталі</p> },
    ],
    { initialEntries: ['/app/yard/parts/part-1/edit'] },
  )
  render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
  )
  const field = await screen.findByLabelText('Нотатки')
  fireEvent.change(field, { target: { value: 'Перевірено' } })
  fireEvent.change(screen.getByLabelText('Публічний опис'), {
    target: { value: 'Корпус із кріпленням' },
  })
  partMocks.get.mockResolvedValue({
    ...stored,
    notes: 'Перевірено',
    publicDescription: 'Корпус із кріпленням',
  })
  fireEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }))

  expect(await screen.findByText('Картка деталі')).toBeVisible()
  expect(router.state.location.pathname).toBe('/app/yard/parts/part-1')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByText('Зміни збережено.')).toBeVisible()
  expect(partMocks.update).toHaveBeenCalledOnce()
  expect(partMocks.update).toHaveBeenCalledWith(
    'part-1',
    expect.objectContaining({
      notes: 'Перевірено',
      publicDescription: 'Корпус із кріпленням',
    }),
    expect.anything(),
  )
})

it('does not reopen a part after its pending edit completes on another screen', async () => {
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    source: 'free',
    name: 'Фара',
    quantityTotal: 1,
    unit: 'pcs',
    condition: 'good',
    desiredSalePrice: null,
    photos: [],
  })
  let finish: (() => void) | undefined
  partMocks.update.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve
      }),
  )
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant/parts/:partId/edit',
        element: <PartsScreen definition={partsDefinition as never} />,
      },
      { path: '/app/:tenant/parts/:partId', element: <p>Інша деталь</p> },
    ],
    { initialEntries: ['/app/yard/parts/part-1/edit'] },
  )
  render(<RouterProvider router={router} />)
  await screen.findByLabelText('Назва')
  fireEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }))
  expect(partMocks.update).toHaveBeenCalledOnce()
  await act(async () => {
    await router.navigate('/app/yard/parts/part-2')
  })
  await act(async () => {
    finish?.()
    await Promise.resolve()
  })

  expect(router.state.location.pathname).toBe('/app/yard/parts/part-2')
  expect(screen.getByText('Інша деталь')).toBeVisible()
})

it.each(['Назва', 'OEM-код', 'Нотатки'])(
  'reads back a lost save and retains unsaved %s',
  async (label) => {
    const stored = {
      id: 'part-1',
      source: 'free',
      carId: null,
      intakeId: null,
      name: 'Дзеркало дверей L',
      quantityTotal: 1,
      unit: 'pcs',
      condition: 'fair',
      notes: null,
      oemCode: null,
      partType: null,
      desiredSalePrice: null,
      photos: [],
    }
    partMocks.get.mockResolvedValue(stored)
    partMocks.update.mockRejectedValueOnce({
      kind: 'network',
      message: 'offline',
    })
    render(
      <MemoryRouter initialEntries={['/app/yard/parts/part-1/edit']}>
        <Routes>
          <Route
            path="/app/:tenant/parts/:partId/edit"
            element={<PartsScreen definition={partsDefinition as never} />}
          />
        </Routes>
      </MemoryRouter>,
    )
    const field = await screen.findByLabelText(label)
    fireEvent.change(field, { target: { value: 'Дзеркало праве' } })
    fireEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }))

    // Read back: still the old name, so nothing was saved; the typing stays.
    expect(await screen.findByText(/зміни не збереглися/)).toBeInTheDocument()
    expect(screen.getByLabelText(label)).toHaveValue('Дзеркало праве')
    expect(partMocks.update).toHaveBeenCalledOnce()
  },
)

it('applies section and shelf filters from a warehouse link and resets descendants when zone changes', async () => {
  partMocks.facets.mockResolvedValue({
    ...(await partMocks.facets()),
    warehouses: [{ id: 'warehouse', name: 'Основний склад', count: 52 }],
    zones: [{ id: 'zone', name: 'Зона А', count: 52 }],
  })
  render(
    <MemoryRouter
      initialEntries={[
        '/app/yard/parts?warehouse=warehouse&zone=zone&section=section&shelf=shelf&per_page=10&page=3',
      ]}
    >
      <Routes>
        <Route
          path="/app/:tenant/parts"
          element={
            <>
              <PartsScreen definition={partsDefinition as never} />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
  await vi.waitFor(() =>
    expect(partMocks.search).toHaveBeenLastCalledWith(
      expect.objectContaining({
        warehouseIds: ['warehouse'],
        zoneIds: ['zone'],
        sectionIds: ['section'],
        shelfIds: ['shelf'],
        pageSize: 30,
        page: 3,
      }),
      expect.anything(),
    ),
  )
  expect(screen.queryByRole('radio', { name: /^10$/ })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Поточний маршрут')).toHaveTextContent(
    'per_page=30',
  )
  await screen.findByRole('button', { name: 'Склад: Основний склад · Зона А' })
  openFilter('Склад: Основний склад · Зона А')
  await chooseDropdown('Зона', '└ Зона: усі')
  await vi.waitFor(() => {
    expect(partMocks.search.mock.lastCall?.[0]).not.toHaveProperty('sectionIds')
    expect(partMocks.search.mock.lastCall?.[0]).not.toHaveProperty('shelfIds')
  })
  expect(screen.getByLabelText('Поточний маршрут')).not.toHaveTextContent(
    'section=',
  )
  expect(screen.getByLabelText('Поточний маршрут')).not.toHaveTextContent(
    /[?&]page=3(?:&|$)/,
  )
})

it.each([
  ['warehouse=warehouse&zone=zone&without_section=1', { missingSection: true }],
  [
    'warehouse=warehouse&zone=zone&section=section&without_shelf=1',
    { sectionIds: ['section'], missingShelf: true },
  ],
])('applies direct location filters from %s', async (query, expected) => {
  render(
    <MemoryRouter initialEntries={[`/app/yard/parts?${query}`]}>
      <PartsScreen definition={partsDefinition as never} />
    </MemoryRouter>,
  )
  await vi.waitFor(() =>
    expect(partMocks.search).toHaveBeenLastCalledWith(
      expect.objectContaining({ ...expected, zoneIds: ['zone'], pageSize: 30 }),
      expect.anything(),
    ),
  )
})

function openPartWithNotes(
  notes: string | null = 'Стара нотатка',
  olx = false,
  qrCode?: string,
  overrides: Partial<PartDetail> = {},
) {
  const part = {
    id: 'part-1',
    name: 'Фара',
    qrCode,
    source: 'free',
    status: 'available',
    quantityTotal: 1,
    quantityAvailable: 1,
    quantityReserved: 0,
    quantitySoldTotal: 0,
    notes,
    photos: [],
    condition: 'good',
    desiredSalePrice: null,
    effectiveSalePrice: null,
    createdByName: 'Olena',
    createdAt: '2026-08-28T12:00:00Z',
    ...overrides,
  }
  partMocks.get.mockResolvedValue(part)
  partMocks.update.mockImplementation(
    (_id: string, request: UpdatePartRequest) => {
      const saved = { ...part, notes: request.notes }
      partMocks.get.mockResolvedValue(saved)
      return Promise.resolve(saved)
    },
  )
  render(
    <ToastProvider>
      <MemoryRouter
        initialEntries={[`/app/yard/parts/part-1${olx ? '/olx' : ''}`]}
      >
        <Routes>
          <Route
            path="/app/:tenant/parts/:partId/*"
            element={<PartsScreen definition={partsDefinition as never} />}
          />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )
  return part
}

it.each(['Нова нотатка', ''])(
  'saves inline notes %j without changing other part fields',
  async (text) => {
    const user = userEvent.setup()
    openPartWithNotes()
    const region = await screen.findByRole('region', { name: 'Нотатки' })
    await user.click(within(region).getByRole('button', { name: 'Редагувати' }))
    const input = within(region).getByRole('textbox', { name: 'Нотатки' })
    await user.clear(input)
    if (text) await user.type(input, text)
    await user.click(within(region).getByRole('button', { name: 'Зберегти' }))
    await vi.waitFor(() =>
      expect(within(region).queryByRole('textbox')).toBeNull(),
    )
    expect(partMocks.update).toHaveBeenCalledWith(
      'part-1',
      {
        notes: text,
        desiredSalePrice: { isSet: false },
      },
      expect.objectContaining({
        signal: expect.any(AbortSignal) as AbortSignal,
      }),
    )
    expect(region).toHaveTextContent(text || 'Нотаток немає.')
    expect(region).toHaveTextContent('Olena')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Фара' }),
    ).toBeVisible()
  },
)

it('cancels inline notes and retains the draft after a failed save', async () => {
  const user = userEvent.setup()
  openPartWithNotes()
  partMocks.update.mockRejectedValueOnce({
    kind: 'http',
    status: 500,
    message: 'failure',
  })
  const region = await screen.findByRole('region', { name: 'Нотатки' })
  await user.click(within(region).getByRole('button', { name: 'Редагувати' }))
  const input = within(region).getByRole('textbox', { name: 'Нотатки' })
  await user.type(input, ' чернетка')
  await user.click(within(region).getByRole('button', { name: 'Зберегти' }))
  expect(await within(region).findByRole('alert')).toBeVisible()
  expect(input).toHaveValue('Стара нотатка чернетка')
  await user.click(within(region).getByRole('button', { name: 'Скасувати' }))
  expect(within(region).queryByRole('textbox')).toBeNull()
  expect(region).toHaveTextContent('Стара нотатка')
})

it('checks a lost inline notes response before declaring success', async () => {
  const user = userEvent.setup()
  openPartWithNotes()
  partMocks.update.mockRejectedValueOnce({
    kind: 'network',
    message: 'offline',
  })
  const region = await screen.findByRole('region', { name: 'Нотатки' })
  await user.click(within(region).getByRole('button', { name: 'Редагувати' }))
  const input = within(region).getByRole('textbox', { name: 'Нотатки' })
  await user.type(input, ' чернетка')
  await user.click(within(region).getByRole('button', { name: 'Зберегти' }))
  expect(await within(region).findByRole('alert')).toBeVisible()
  expect(input).toHaveValue('Стара нотатка чернетка')
  expect(within(region).queryByText('Збережено')).toBeNull()
})

it('does not load the OLX tab without either OLX permission', async () => {
  olxMocks.connection.mockClear()
  openPartWithNotes(undefined, true)
  await screen.findByRole('region', { name: 'Нотатки' })
  expect(screen.queryByRole('link', { name: 'OLX' })).toBeNull()
  expect(olxMocks.connection).not.toHaveBeenCalled()
})

const connectedOlx = {
  available: true,
  connected: true,
  mode: 'oauth',
  reconnectRequired: false,
  writesAvailable: true,
  scope: 'v2 read write',
}

it('creates a part without showing or saving the OLX marketplace draft', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  olxMocks.connection.mockResolvedValue({
    ...connectedOlx,
    accountId: 'seller-1',
  })
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant/parts/new',
        element: <PartsScreen definition={partsDefinition as never} />,
      },
      { path: '/app/:tenant/parts/:partId', element: <p>Картка деталі</p> },
    ],
    { initialEntries: ['/app/yard/parts/new?car_id=car-1'] },
  )
  render(<RouterProvider router={router} />)
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Назва'), 'Бампер задній Volkswagen')
  await user.type(screen.getByLabelText('Публічний опис'), 'Короткий опис')
  expect(
    screen.queryByRole('region', { name: 'Майданчики' }),
  ).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Створити деталь' }))

  expect(await screen.findByText('Картка деталі')).toBeVisible()
  expect(partMocks.create).toHaveBeenCalledWith(
    expect.objectContaining({ publicDescription: 'Короткий опис' }),
    expect.anything(),
  )
  expect(olxMocks.connection).not.toHaveBeenCalled()
  expect(olxMocks.saveDraft).not.toHaveBeenCalled()
  expect(olxMocks.publish).not.toHaveBeenCalled()
})

it('edits a part without showing or saving the OLX marketplace draft', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  olxMocks.connection.mockResolvedValue({
    ...connectedOlx,
    accountId: 'seller-1',
  })
  olxMocks.publication.mockResolvedValue({ state: 'draft', canWrite: true })
  openPartWithNotes()

  const user = userEvent.setup()
  await user.click(await screen.findByRole('link', { name: 'Редагувати' }))
  expect(await screen.findByLabelText('Назва')).toBeVisible()
  expect(
    screen.queryByRole('region', { name: 'Майданчики' }),
  ).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Зберегти зміни' }))
  await vi.waitFor(() => expect(partMocks.update).toHaveBeenCalledTimes(1))
  expect(olxMocks.saveDraft).not.toHaveBeenCalled()
  expect(olxMocks.publish).not.toHaveBeenCalled()
})

it('shows the OLX state, provider reason and a link to the OLX tab in the part overview', async () => {
  const publicDescription = 'Опис імпортованого оголошення'
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  cabinetMock.snapshot.permissions.add('olx.integration.manage')
  olxMocks.connection.mockResolvedValue({
    ...connectedOlx,
    accountId: 'seller-1',
  })
  olxMocks.publication.mockResolvedValue({
    canLinkExisting: false,
    state: 'linked',
    advertId: '123',
    observedStatus: 'moderated',
    moderationReason: 'Категорія не відповідає запчастині.',
    checkedAt: '2026-11-19T12:00:00Z',
  })
  openPartWithNotes(undefined, false, undefined, { publicDescription })
  const card = within(await screen.findByRole('region', { name: 'Майданчики' }))
  expect(await card.findByText('Відхилено модерацією')).toBeVisible()
  expect(card.getByText('Категорія не відповідає запчастині.')).toBeVisible()
  expect(screen.queryByText(publicDescription)).not.toBeInTheDocument()
  expect(card.getByRole('link', { name: /OLX/ })).toHaveAttribute(
    'href',
    '/app/yard/parts/part-1/olx',
  )
})

it.each([false, true])(
  'shows a read-only OLX summary to a part viewer (integration permission: %s)',
  async (integrationPermission) => {
    if (integrationPermission) {
      cabinetMock.snapshot.permissions.add('olx.integration.manage')
      olxMocks.connection.mockResolvedValue(connectedOlx)
    }
    partMocks.search.mockResolvedValueOnce({
      olxConnected: true,
      items: [
        {
          id: 'part-1',
          olx: {
            partId: 'part-1',
            state: 'linked',
            observedStatus: 'moderated',
            needsAttention: true,
          },
        },
      ],
    })
    openPartWithNotes(undefined, false, 'RZ-OLX-1')
    const card = within(
      await screen.findByRole('region', { name: 'Майданчики' }),
    )
    expect(card.getByText('Відхилено модерацією')).toBeVisible()
    if (integrationPermission) {
      expect(card.getByRole('link')).toHaveAttribute(
        'href',
        '/app/yard/parts/part-1/olx',
      )
      expect(screen.getByRole('link', { name: /^OLX$/ })).toBeVisible()
    } else {
      expect(card.queryByRole('link')).toBeNull()
      expect(screen.queryByRole('link', { name: /^OLX$/ })).toBeNull()
    }
    expect(partMocks.search).toHaveBeenCalledWith(
      { query: 'RZ-OLX-1', pageSize: 1 },
      expect.anything(),
    )
    expect(olxMocks.publication).not.toHaveBeenCalled()
  },
)

const batchContent = {
  publicDescription: 'Опис тестової запчастини.',
  advertiserType: 'business',
  contactName: 'Продавець',
  contactPhone: '',
  cityId: 1,
  districtId: null,
  categoryId: 2544,
  categoryConfirmed: true,
  attributes: { state: ['used'] },
}

function olxBulkRows(count: number) {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  olxMocks.connection.mockResolvedValue({
    ...connectedOlx,
    accountId: 'seller-1',
  })
  return [
    ...pickableRows,
    { ...pickableRows[0]!, id: 'part-3', name: 'Крило' },
    { ...pickableRows[0]!, id: 'part-4', name: 'Капот' },
    ...Array.from({ length: count - 4 }, (_, index) => ({
      ...pickableRows[0]!,
      id: `part-${index + 5}`,
      name: `Запчастина ${index + 5}`,
    })),
  ]
}

function openOlxCategorySheet(count = 4) {
  render(
    <MemoryRouter>
      <OlxBatchSheet
        initialMode="category"
        parts={olxBulkRows(count)}
        partsHref="/app/yard/parts"
        onChanged={vi.fn()}
        onJobStarted={vi.fn()}
        onClose={vi.fn()}
        returnFocus={vi.fn()}
      />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

async function openOlxBulkAction(action: string, count = 4) {
  const rows = olxBulkRows(count)
  partMocks.search.mockResolvedValue({
    items: rows,
    olxConnected: true,
    page: 1,
    pageSize: 30,
    total: rows.length,
    totalPages: 1,
  })
  render(
    <MemoryRouter initialEntries={['/app/yard/parts']}>
      <Routes>
        <Route
          path="/app/yard/parts"
          element={<PartsScreen definition={partsDefinition as never} />}
        />
        <Route
          path="/app/yard/olx/queue"
          element={
            <OlxPublicationQueue
              owner={`${cabinetMock.snapshot.tenantId}:${cabinetMock.snapshot.userId}:${cabinetMock.snapshot.generation}`}
              queueHref="/app/yard/olx/queue"
              partsHref="/app/yard/parts"
              canSeeDiagnostics={cabinetMock.snapshot.permissions.has(
                'olx.integration.manage',
              )}
            />
          }
        />
      </Routes>
    </MemoryRouter>,
  )
  const user = userEvent.setup()
  await user.click(
    (
      await screen.findAllByRole('checkbox', { name: /Обрати всі на сторінці/ })
    )[0]!,
  )
  await user.click(screen.getByRole('button', { name: 'Майданчики' }))
  await user.click(await screen.findByRole('menuitem', { name: action }))
  return user
}

it.each([
  ['Зняти з OLX', 'Зняти з OLX…', 'Знято з OLX · 1', 'remove'],
  [
    'Виключити з публікації',
    'Виключити з публікації…',
    'Виключено з публікації · 4',
    'exclude',
  ],
  [
    'Повернути до публікації',
    'Повернути до публікації…',
    'Повернено до публікації · 4',
    'include',
  ],
] as const)(
  'applies %s only after confirmation with a per-part result',
  async (title, action, result, mode) => {
    olxMocks.publication.mockImplementation((id: string) =>
      Promise.resolve({
        state: id === 'part-1' ? 'linked' : 'draft',
        advertId: id === 'part-1' ? '888' : null,
      }),
    )
    olxMocks.remove.mockResolvedValue({ state: 'removed', advertId: '888' })
    olxMocks.setExclusion.mockResolvedValue({ excluded: mode === 'exclude' })
    const user = await openOlxBulkAction(action)
    const sheet = await screen.findByRole('dialog', { name: title })
    expect(olxMocks.remove).not.toHaveBeenCalled()
    expect(olxMocks.setExclusion).not.toHaveBeenCalled()

    await user.click(within(sheet).getByRole('button', { name: title }))
    expect(await screen.findByRole('region', { name: result })).toBeVisible()
    if (mode === 'remove') {
      expect(olxMocks.remove).toHaveBeenCalledExactlyOnceWith(
        'part-1',
        expect.objectContaining({
          expectedAccountId: 'seller-1',
          expectedAdvertId: '888',
        }),
      )
      expect(
        screen.getByRole('region', { name: 'Не опрацьовано · 3' }),
      ).toBeVisible()
      expect(olxMocks.setExclusion).not.toHaveBeenCalled()
    } else {
      expect(olxMocks.setExclusion).toHaveBeenCalledTimes(4)
      expect(olxMocks.setExclusion).toHaveBeenCalledWith(
        'part-1',
        { expectedAccountId: 'seller-1', excluded: mode === 'exclude' },
        expect.anything(),
      )
      expect(olxMocks.remove).not.toHaveBeenCalled()
    }
    expect(olxMocks.startPublicationJob).not.toHaveBeenCalled()
  },
)

it('selects every matching page and preserves the previous selection when the filtered results change', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  olxMocks.connection.mockResolvedValue({
    ...connectedOlx,
    accountId: 'seller-1',
  })
  const rows = Array.from({ length: 101 }, (_, index) => ({
    ...pickableRows[0]!,
    id: `part-filter-${index + 1}`,
    name: `Фара ${index + 1}`,
  }))
  let inconsistent = true
  partMocks.search.mockImplementation(
    ({ page = 1, pageSize = 30 }: PartSearchRequest) =>
      Promise.resolve({
        items:
          page === 2 && pageSize === 100 && inconsistent
            ? [rows[0]!]
            : rows.slice((page - 1) * pageSize, page * pageSize),
        total: rows.length,
        page,
        pageSize,
        totalPages: Math.ceil(rows.length / pageSize),
        olxConnected: true,
      }),
  )
  olxMocks.publication.mockResolvedValue({ state: 'linked', advertId: '888' })
  render(
    <MemoryRouter
      initialEntries={[
        '/app/yard/parts?q=Фара&status=available&marketplace=olx',
      ]}
    >
      <PartsScreen definition={partsDefinition as never} />
    </MemoryRouter>,
  )
  const user = userEvent.setup()
  await user.click(
    (await screen.findAllByRole('checkbox', { name: 'Обрати: Фара 1' }))[0]!,
  )
  const bulk = screen.getByRole('region', { name: 'Дії над обраними' })
  const selectAll = () =>
    within(bulk).getByRole('button', { name: 'Вибрати всі за фільтром (101)' })
  await user.click(selectAll())
  await screen.findByText(
    'Не вдалося вибрати всі запчастини за фільтром. Спробуйте ще раз.',
  )
  expect(within(bulk).getByText('1')).toBeVisible()

  inconsistent = false
  await user.click(selectAll())
  await within(bulk).findByText('101', { selector: '.rz-bulk__count' })
  for (const page of [1, 2]) {
    expect(partMocks.search).toHaveBeenCalledWith(
      {
        query: 'Фара',
        statuses: ['available'],
        olxStatus: 'olx',
        page,
        pageSize: 100,
      },
      expect.objectContaining({
        signal: expect.any(AbortSignal) as AbortSignal,
      }),
    )
  }
  await user.click(within(bulk).getByRole('button', { name: 'Майданчики' }))
  expect(
    screen.queryByRole('menuitem', { name: 'Призначити категорію…' }),
  ).toBeNull()
  await user.click(
    await screen.findByRole('menuitem', {
      name: 'Опублікувати на майданчику…',
    }),
  )
  const linked = await screen.findByRole('region', {
    name: 'Уже пов’язані · 101',
  })
  expect(within(linked).getByText('Фара 101')).toBeVisible()
  expect(partMocks.get).not.toHaveBeenCalled()
})

it('blocks confirmation for 101 ready parts and allows exactly 100', async () => {
  let readyCount = 101
  // The first part that needs data opens in the detail pane with its editor.
  partMocks.get.mockImplementation((id: string) =>
    Promise.resolve({
      id,
      name: id,
      status: 'available',
      desiredSalePrice: null,
      effectiveSalePrice: null,
      publicDescription: null,
    }),
  )
  olxMocks.publication.mockImplementation((id: string) =>
    Promise.resolve({
      state: 'draft',
      revision: `rev-${id}`,
      content: batchContent,
      canWrite: true,
    }),
  )
  olxMocks.preview.mockImplementation((id: string) =>
    Promise.resolve({
      part: { title: id, status: 'available', photos: [] },
      issues:
        Number(id.slice(5)) > readyCount
          ? [{ field: 'price', code: 'price_required' }]
          : [],
    }),
  )
  const user = await openOlxBulkAction('Опублікувати на майданчику…', 101)
  await screen.findByText('Готові 101 · Очікують даних 0')
  expect(
    screen.getByText(
      'До публікації готово 101. Ліміт на завдання — 100. Зменште вибір і перевірте його ще раз.',
    ),
  ).toBeVisible()
  const publish = screen.getByRole('button', {
    name: 'Опублікувати · 101',
  })
  expect(publish).toBeDisabled()
  await user.click(publish)
  expect(
    screen.queryByRole('dialog', {
      name: 'Опублікувати готові запчастини на OLX?',
    }),
  ).toBeNull()

  readyCount = 100
  await user.click(screen.getByRole('button', { name: 'Перевірити ще раз' }))
  await screen.findByText('Готові 100 · Очікують даних 1')
  await user.click(publish)
  const confirmation = await screen.findByRole('dialog', {
    name: 'Опублікувати готові запчастини на OLX?',
  })
  expect(
    within(confirmation).getByText(/Відправимо оголошень · 100/),
  ).toBeVisible()
  expect(olxMocks.startPublicationJob).not.toHaveBeenCalled()
})

it('assigns one OLX category to the selected drafts and skips already linked ads', async () => {
  olxMocks.attributes.mockResolvedValue([])
  olxMocks.publish.mockClear()
  olxMocks.saveDraft.mockReset().mockResolvedValue({ revision: 'next' })
  olxMocks.categories.mockResolvedValue([
    { id: 2544, name: 'Фари', path: 'Запчастини / Фари', photosLimit: 13 },
  ])
  olxMocks.publication.mockImplementation((id: string) =>
    Promise.resolve({
      partId: id,
      revision: `rev-${id}`,
      state: id === 'part-4' ? 'linked' : 'draft',
      advertId: id === 'part-4' ? '888' : null,
      content: {
        ...batchContent,
        categoryConfirmed: false,
        categoryId: id === 'part-2' ? 2350 : 2544,
      },
      canWrite: true,
    }),
  )
  const user = openOlxCategorySheet()
  await user.click(await screen.findByRole('button', { name: 'Категорія OLX' }))
  await user.click(await screen.findByRole('option', { name: /Фари/ }))
  expect(olxMocks.saveDraft).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Призначити' }))

  const result = await screen.findByRole('dialog', {
    name: 'Результат призначення категорії',
  })
  const assigned = within(result).getByRole('region', {
    name: 'Категорію призначено · 3',
  })
  expect(within(assigned).getAllByRole('listitem')).toHaveLength(3)
  expect(
    within(result).getByRole('region', { name: 'Уже пов’язані · 1' }),
  ).toBeVisible()
  expect(olxMocks.saveDraft).toHaveBeenCalledTimes(3)
  expect(olxMocks.saveDraft).toHaveBeenCalledWith(
    'part-1',
    expect.objectContaining({
      categoryId: 2544,
      categoryConfirmed: true,
      attributes: { state: ['used'] },
    }),
    'rev-part-1',
    expect.objectContaining({ expectedAccountId: 'seller-1' }),
  )
  expect(olxMocks.saveDraft).toHaveBeenCalledWith(
    'part-2',
    expect.objectContaining({
      categoryId: 2544,
      categoryConfirmed: true,
      attributes: {},
    }),
    'rev-part-2',
    expect.objectContaining({ expectedAccountId: 'seller-1' }),
  )
  expect(olxMocks.publish).not.toHaveBeenCalled()
})

it('fills shared OLX attributes only where missing in selected drafts', async () => {
  olxMocks.categories.mockResolvedValue([
    { id: 2544, name: 'Фари', path: 'Запчастини / Фари' },
    { id: 2350, name: 'Крила', path: 'Запчастини / Крила' },
  ])
  olxMocks.attributes
    .mockRejectedValueOnce(new Error('Catalog unavailable'))
    .mockResolvedValue([
      {
        code: 'state',
        label: 'Стан',
        required: true,
        multiple: false,
        values: [{ code: 'used', label: 'Вживане' }],
      },
      {
        code: 'brand',
        label: 'Марка авто',
        multiple: true,
        values: [
          { code: 'vw', label: 'Volkswagen' },
          { code: 'skoda', label: 'Škoda' },
        ],
      },
      { code: 'part_number', label: 'Номер запчастини', values: [] },
    ])
  olxMocks.publication.mockImplementation((id: string) =>
    Promise.resolve({
      partId: id,
      revision: `rev-${id}`,
      state: id === 'part-4' ? 'linked' : 'draft',
      advertId: id === 'part-4' ? '888' : null,
      content: {
        ...batchContent,
        categoryId: id === 'part-2' ? 2350 : 2544,
        attributes:
          id === 'part-1'
            ? { state: ['new'], part_number: ['ABC'] }
            : id === 'part-2'
              ? { panel: ['front'] }
              : { state: ['new'], brand: ['vw'] },
      },
    }),
  )
  olxMocks.saveDraft.mockResolvedValue({ revision: 'next' })

  const user = openOlxCategorySheet()
  await user.click(await screen.findByRole('button', { name: 'Категорія OLX' }))
  await user.click(await screen.findByRole('option', { name: /Фари/ }))
  const retry = await screen.findByRole('button', { name: 'Спробувати ще раз' })
  await user.click(retry)
  await user.click(await screen.findByRole('button', { name: 'Стан' }))
  await user.click(await screen.findByRole('option', { name: 'Вживане' }))
  expect(screen.queryByRole('textbox', { name: 'OEM-код' })).toBeNull()

  await user.click(screen.getByRole('button', { name: 'Категорія OLX' }))
  await user.click(await screen.findByRole('option', { name: /Крила/ }))
  expect(
    await screen.findByRole('button', { name: 'Стан' }),
  ).not.toHaveTextContent('Вживане')
  await user.click(screen.getByRole('button', { name: 'Категорія OLX' }))
  await user.click(await screen.findByRole('option', { name: /Фари/ }))
  await user.click(await screen.findByRole('button', { name: 'Стан' }))
  await user.click(await screen.findByRole('option', { name: 'Вживане' }))
  await user.click(screen.getByRole('button', { name: 'Марка авто' }))
  await user.click(await screen.findByRole('option', { name: 'Volkswagen' }))
  await user.click(await screen.findByRole('option', { name: 'Škoda' }))
  await user.keyboard('{Escape}')
  expect(olxMocks.saveDraft).not.toHaveBeenCalled()

  await user.click(screen.getByRole('button', { name: 'Призначити' }))
  expect(
    await screen.findByRole('region', { name: 'Категорію призначено · 3' }),
  ).toBeVisible()
  expect(olxMocks.saveDraft).toHaveBeenCalledTimes(2)
  expect(olxMocks.saveDraft).toHaveBeenCalledWith(
    'part-1',
    expect.objectContaining({
      attributes: {
        state: ['new'],
        part_number: ['ABC'],
        brand: ['vw', 'skoda'],
      },
      publicDescription: batchContent.publicDescription,
    }),
    'rev-part-1',
    expect.objectContaining({ expectedAccountId: 'seller-1' }),
  )
  expect(olxMocks.saveDraft).toHaveBeenCalledWith(
    'part-2',
    expect.objectContaining({
      categoryId: 2544,
      attributes: { state: ['used'], brand: ['vw', 'skoda'] },
    }),
    'rev-part-2',
    expect.objectContaining({ expectedAccountId: 'seller-1' }),
  )
  expect(olxMocks.publish).not.toHaveBeenCalled()
  expect(olxMocks.startPublicationJob).not.toHaveBeenCalled()
})

it('repairs only the edited OLX rows in a batch of 25 parts', async () => {
  cabinetMock.tenant.accountingCurrency = 'UAH'
  cabinetMock.tenant.currencyLocked = true
  let price: number | null = null
  let coreDescription = 'Короткий опис у картці.'
  const drafts = new Map<
    string,
    { content: typeof batchContent; revision: string }
  >()
  olxMocks.categories.mockResolvedValue([
    { id: 2544, name: 'Фари', path: 'Запчастини / Фари' },
  ])
  olxMocks.attributes.mockResolvedValue([
    {
      code: 'state',
      label: 'Стан',
      values: [{ code: 'used', label: 'Вживане' }],
    },
  ])
  const description =
    'Вживана автомобільна запчастина. Стан і комплектація відповідають фотографіям. Будь ласка, звірте сумісність перед замовленням.'
  const readPart = (id: string) =>
    Promise.resolve({
      id,
      name: id,
      status: 'available',
      desiredSalePrice: price,
      effectiveSalePrice: price,
      publicDescription: id === 'part-3' ? coreDescription : null,
    })
  partMocks.get.mockImplementation(readPart)
  partMocks.update.mockImplementation(
    (id: string, request: UpdatePartRequest) => {
      if (request.publicDescription) coreDescription = request.publicDescription
      if (request.desiredSalePrice.isSet)
        price = request.desiredSalePrice.value ?? null
      return readPart(id)
    },
  )
  olxMocks.publication.mockImplementation((id: string) =>
    Promise.resolve({
      partId: id,
      revision: `rev-${id}`,
      state: id === 'part-4' ? 'linked' : 'draft',
      advertId: id === 'part-4' ? '888' : null,
      content:
        Number(id.slice(5)) > 4
          ? {
              ...batchContent,
              categoryId: null,
              categoryConfirmed: false,
              attributes: {},
            }
          : batchContent,
      ...drafts.get(id),
      canWrite: true,
    }),
  )
  olxMocks.preview.mockImplementation(
    (id: string, content: typeof batchContent) =>
      Promise.resolve({
        part: { title: id, status: 'available', photos: [] },
        issues: [
          ...(!content.categoryConfirmed || !content.attributes.state?.length
            ? [{ field: 'state', code: 'attribute_required' }]
            : []),
          ...(id === 'part-2' && !price
            ? [{ field: 'price', code: 'price_required' }]
            : []),
          ...((id === 'part-2' && content.publicDescription.length < 80) ||
          (id === 'part-3' && coreDescription.length < 80)
            ? [{ field: 'description', code: 'description_length' }]
            : []),
        ],
      }),
  )
  olxMocks.saveDraft.mockImplementation(
    (id: string, content: typeof batchContent) => {
      const draft = { content, revision: `fixed-${id}` }
      drafts.set(id, draft)
      return Promise.resolve(draft)
    },
  )

  const user = openOlxCategorySheet(25)
  await user.click(await screen.findByRole('button', { name: 'Категорія OLX' }))
  await user.click(await screen.findByRole('option', { name: /Фари/ }))
  await user.click(await screen.findByRole('button', { name: 'Стан' }))
  await user.click(await screen.findByRole('option', { name: 'Вживане' }))
  await user.click(screen.getByRole('button', { name: 'Призначити' }))
  await screen.findByRole('region', { name: 'Категорію призначено · 24' })
  expect(drafts.size).toBe(21)
  olxMocks.saveDraft.mockClear()
  await user.click(
    screen.getByRole('button', { name: 'Перейти до публікації' }),
  )
  const fix = (id: string) =>
    screen.findByRole('button', { name: new RegExp(`^${id}\\b`) })
  await screen.findByText('Готові 22 · Очікують даних 2')
  expect(olxMocks.preview).toHaveBeenCalledTimes(24)
  const saves = () =>
    screen.getByRole('button', { name: 'Зберегти й перевірити' })

  await user.click(await fix('part-2'))
  const input = await screen.findByRole('textbox', { name: /^Ціна/ })
  await user.type(input, '1250')
  await user.click(saves())
  // The check runs again and the price no longer shows among the issues.
  await waitFor(() =>
    expect(screen.queryByText('Вкажіть ціну більше нуля.')).toBeNull(),
  )
  expect(screen.getByText('Готові 22 · Очікують даних 2')).toBeVisible()
  expect(partMocks.update).toHaveBeenCalledWith(
    'part-2',
    { desiredSalePrice: { isSet: true, value: 1250 } },
    expect.anything(),
  )

  await user.click(await fix('part-2'))
  const draftDescription = await screen.findByRole('textbox', {
    name: 'Публічний опис',
  })
  await user.clear(draftDescription)
  await user.paste(description)
  await user.click(saves())
  await screen.findByText('Готові 23 · Очікують даних 1')
  // Once part-2 is ready the detail pane moves on to the next part to fix.
  expect(await fix('part-3')).toHaveAttribute('aria-current', 'true')
  expect(
    within(
      screen.getByRole('region', { name: 'Готові до публікації · 23' }),
    ).getByRole('button', { name: /^part-2\b/ }),
  ).not.toHaveAttribute('aria-current')
  expect(olxMocks.saveDraft).toHaveBeenCalledExactlyOnceWith(
    'part-2',
    { ...batchContent, publicDescription: description },
    'rev-part-2',
    expect.objectContaining({ expectedAccountId: 'seller-1' }),
  )

  await user.click(await fix('part-3'))
  const coreField = await screen.findByRole('textbox', {
    name: 'Публічний опис',
  })
  expect(coreField).toHaveValue('Короткий опис у картці.')
  await user.clear(coreField)
  await user.paste(description)
  await user.click(saves())
  const ready = await screen.findByRole('region', {
    name: 'Готові до публікації · 24',
  })
  expect(within(ready).getByText('part-2')).toBeVisible()
  expect(partMocks.update).toHaveBeenLastCalledWith(
    'part-3',
    { desiredSalePrice: { isSet: false }, publicDescription: description },
    expect.anything(),
  )
  expect(
    olxMocks.preview.mock.calls.slice(24).map(([id]) => String(id)),
  ).toEqual(['part-2', 'part-2', 'part-3'])
  expect(olxMocks.startPublicationJob).not.toHaveBeenCalled()
  expect(olxMocks.publish).not.toHaveBeenCalled()
})

it('prepares each OLX batch draft from its own part, retaining manual choices and ambiguous matches', async () => {
  const categories = [
    { id: 10, name: 'Півосі', path: 'Запчастини / Півосі' },
    { id: 20, name: 'Ліхтарі', path: 'Запчастини / Ліхтарі' },
  ]
  const titles: Record<string, string> = {
    'part-1': 'Піввісь ліва LH передня Tesla Model S 2021+ Raven',
    'part-2': 'Задній стоп Tesla MY Juniper',
    'part-3': 'Лайтбар Tesla Y Juniper',
    'part-4': 'Проводка Tesla',
  }
  const manual = { ...batchContent, categoryId: 10, publicDescription: '' }
  olxMocks.publication.mockImplementation((id: string) =>
    Promise.resolve({
      state: 'draft',
      canWrite: true,
      ...(id === 'part-3' && { revision: 'saved', content: manual }),
      ...(id === 'part-2' && {
        revision: 'partial',
        content: {
          ...batchContent,
          categoryId: null,
          categoryConfirmed: false,
          attributes: {},
        },
      }),
    }),
  )
  olxMocks.categories.mockResolvedValue(categories)
  olxMocks.attributes.mockResolvedValue([
    { code: 'state', values: [{ code: 'new' }, { code: 'used' }] },
  ])
  partMocks.categories.mockResolvedValue([
    { id: 1, isLeaf: true, olxCategoryId: 10 },
  ])
  partMocks.get.mockImplementation((id: string) =>
    Promise.resolve({
      name: titles[id],
      categoryId: id === 'part-1' ? 1 : null,
      condition: 'new',
      oemCode: 'OEM-' + id,
      notes: 'private',
      status: 'available',
    }),
  )
  partMocks.compatibilities.mockResolvedValueOnce({
    items: [
      {
        verificationStatus: 'verified',
        makeName: 'Tesla',
        modelName: 'Model S',
      },
    ],
  })
  olxMocks.preparation.mockImplementation((id: string) =>
    Promise.resolve({
      part: {
        title: titles[id],
        publicDescription: id === 'part-3' ? 'Опис з картки' : null,
      },
      suggestions: id === 'part-4' ? categories : [categories[1]],
    }),
  )
  olxMocks.preview.mockImplementation((id: string) =>
    Promise.resolve({
      part: { title: titles[id], status: 'available', photos: [] },
      issues:
        id === 'part-4'
          ? [{ code: 'category_required' }, { code: 'description_length' }]
          : [],
    }),
  )
  const user = await openOlxBulkAction('Опублікувати на майданчику…')
  await screen.findByText('Готові 3 · Очікують даних 1')
  const contents = olxMocks.preview.mock.calls.map(
    ([, content]) => content as typeof batchContent,
  )
  expect(contents[0]).toMatchObject({
    categoryId: 10,
    categoryConfirmed: true,
    attributes: { state: ['new'] },
  })
  expect(contents[0]?.publicDescription).toContain(titles['part-1'])
  expect(contents[0]?.publicDescription).toContain('OEM-part-1')
  expect(contents[0]?.publicDescription).toContain('Tesla Model S')
  expect(contents[0]?.publicDescription).toContain('Підтверджена сумісність')
  expect(contents[0]?.publicDescription).not.toContain('private')
  expect(contents[1]).toMatchObject({
    categoryId: 20,
    categoryConfirmed: true,
    publicDescription: batchContent.publicDescription,
  })
  expect(contents[2]).toEqual({ ...manual, publicDescription: 'Опис з картки' })
  expect(contents[3]).toMatchObject({
    categoryId: null,
    categoryConfirmed: false,
  })
  expect(olxMocks.categories).toHaveBeenCalledTimes(1)
  await user.click(screen.getByRole('button', { name: /^Проводка Tesla/ }))
  expect(
    await screen.findByRole('textbox', { name: 'Публічний опис' }),
  ).toHaveValue(contents[3]?.publicDescription)
  expect(partMocks.get).toHaveBeenCalledTimes(4)
  expect(olxMocks.publication).toHaveBeenCalledTimes(4)
  expect(olxMocks.attributes).toHaveBeenCalledTimes(2)
  expect(olxMocks.saveDraft).not.toHaveBeenCalled()
  expect(olxMocks.startPublicationJob).not.toHaveBeenCalled()
})

it('lists unchecked parts and a card skeleton while the OLX check runs', async () => {
  olxMocks.city.mockResolvedValue({ id: 1, name: 'Київ' })
  let releaseFirst: () => void = () => undefined
  const first = new Promise<void>((resolve) => {
    releaseFirst = resolve
  })
  olxMocks.publication.mockImplementation(async (id: string) => {
    if (id === 'part-1') await first
    return {
      state: 'draft',
      revision: `rev-${id}`,
      content: batchContent,
      canWrite: true,
    }
  })
  partMocks.get.mockImplementation((id: string) =>
    Promise.resolve({
      id,
      name: `Картка ${id}`,
      oemCode: `OEM-${id}`,
      status: 'available',
      desiredSalePrice: 1200,
      effectiveSalePrice: 1200,
      publicDescription: null,
    }),
  )
  olxMocks.preview.mockImplementation((id: string) =>
    Promise.resolve({
      part: {
        title: `Оголошення ${id}`,
        status: 'available',
        photos: [],
        price: 1200,
        currency: 'UAH',
        publicDescription: `Опис ${id}`,
      },
      category: {
        id: 10,
        name: 'Кузов',
        path: 'Запчастини / Кузов',
        photosLimit: 8,
      },
      issues: [],
    }),
  )
  const user = await openOlxBulkAction('Опублікувати на майданчику…')
  const waiting = await screen.findByRole('region', {
    name: 'Ще перевіряємо · 4',
  })
  expect(within(waiting).getByText('Крило')).toBeVisible()
  expect(
    screen.getByText('Картка з’явиться, щойно перевіримо першу запчастину.'),
  ).toBeVisible()
  expect(
    screen.getByRole('progressbar', { name: 'Перевіряємо запчастини…' }),
  ).toHaveAttribute('aria-valuenow', '0')

  releaseFirst()
  await screen.findByText('Готові 4 · Очікують даних 0')
  expect(
    screen.queryByRole('region', { name: /^Ще перевіряємо/ }),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByText('Картка з’явиться, щойно перевіримо першу запчастину.'),
  ).not.toBeInTheDocument()
  // A ready part shows the advert it becomes, with its price and description
  // editable in place.
  const advert = await screen.findByRole('article', {
    name: 'Як виглядатиме на OLX',
  })
  expect(within(advert).getByText('Запчастини → Кузов')).toBeVisible()
  expect(within(advert).getByText(/1[\s\u00a0]?200/)).toBeVisible()
  expect(within(advert).getByText(batchContent.publicDescription)).toBeVisible()
  const sheet = screen.getByRole('dialog', {
    name: 'Опублікувати на майданчику',
  })
  expect(
    within(sheet).getByRole('button', { name: 'Редагувати' }),
  ).toBeEnabled()
  for (const id of ['part-2', 'part-1']) {
    await user.click(
      within(sheet).getByRole('button', {
        name: new RegExp('Оголошення ' + id),
      }),
    )
    expect(await within(sheet).findByText('Картка ' + id)).toBeVisible()
  }
  expect(partMocks.get).toHaveBeenCalledTimes(2)
  expect(olxMocks.city).toHaveBeenCalledTimes(1)
  expect(olxMocks.attributes).toHaveBeenCalledTimes(1)
})

it('fixes a part that needs data in the drawer, from its name to its seller', async () => {
  const names: Record<string, string> = { 'part-1': 'Цапфа FL' }
  const nameOf = (id: string) => names[id] ?? `Запчастина ${id} Tesla Model 3`
  partMocks.get.mockImplementation((id: string) =>
    Promise.resolve({
      id,
      name: nameOf(id),
      status: 'available',
      desiredSalePrice: 900,
      effectiveSalePrice: 900,
      publicDescription: null,
    }),
  )
  partMocks.update.mockImplementation(
    (id: string, request: UpdatePartRequest) => {
      if (request.name) names[id] = request.name
      return Promise.resolve({ id, name: nameOf(id) })
    },
  )
  olxMocks.saveDraft.mockClear()
  olxMocks.saveDraft.mockImplementation(
    (id: string, content: typeof batchContent) =>
      Promise.resolve({ content, revision: `saved-${id}` }),
  )
  olxMocks.publication.mockImplementation((id: string) =>
    Promise.resolve({
      partId: id,
      state: 'draft',
      revision: `rev-${id}`,
      content: batchContent,
      canWrite: true,
    }),
  )
  olxMocks.preview.mockImplementation((id: string) =>
    Promise.resolve({
      part: {
        title: nameOf(id),
        status: 'available',
        photos: [],
        price: 900,
        currency: 'UAH',
      },
      issues:
        nameOf(id).length < 16
          ? [{ field: 'title', code: 'title_length' }]
          : [],
    }),
  )

  const user = await openOlxBulkAction('Опублікувати на майданчику…')
  await screen.findByText('Готові 3 · Очікують даних 1')
  // A part that needs data opens with the fields the check found missing.
  const name = await screen.findByRole('textbox', { name: /Назва запчастини/ })
  expect(name).toHaveValue('Цапфа FL')
  expect(screen.getByText('Мінімум 16 символів. Бракує ще 8.')).toBeVisible()
  // At first only the missing field shows; «Редагувати» opens every field.
  expect(
    screen.queryByRole('textbox', { name: /Ім’я контактної особи/ }),
  ).toBeNull()
  await user.clear(name)
  await user.type(name, 'Цапфа передня ліва')
  await user.click(screen.getByRole('button', { name: 'Редагувати' }))
  expect(name).toHaveValue('Цапфа передня ліва')
  const contact = screen.getByRole('textbox', { name: /Ім’я контактної особи/ })
  await user.clear(contact)
  await user.type(contact, 'Олег')
  await user.click(
    screen.getByRole('button', { name: 'Зберегти й перевірити' }),
  )

  await screen.findByText('Готові 4 · Очікують даних 0')
  expect(partMocks.update).toHaveBeenCalledWith(
    'part-1',
    { name: 'Цапфа передня ліва', desiredSalePrice: { isSet: false } },
    expect.anything(),
  )
  expect(olxMocks.saveDraft).toHaveBeenCalledExactlyOnceWith(
    'part-1',
    {
      ...batchContent,
      useDraftSellerDetails: true,
      contactName: 'Олег',
      contactPhone: '',
      cityId: 1,
      districtId: null,
    },
    'rev-part-1',
    expect.objectContaining({ expectedAccountId: 'seller-1' }),
  )
  expect(olxMocks.startPublicationJob).not.toHaveBeenCalled()
})

it('queues only checked parts and shows per-part outcomes on manual refresh', async () => {
  cabinetMock.snapshot.permissions.add('olx.integration.manage')
  olxMocks.saveDraft.mockClear()
  olxMocks.publication.mockImplementation((id: string) =>
    Promise.resolve({
      partId: id,
      revision: `rev-${id}`,
      state: id === 'part-4' ? 'linked' : 'draft',
      advertId: id === 'part-4' ? '888' : null,
      content:
        id === 'part-3'
          ? { ...batchContent, advertiserType: '' }
          : batchContent,
      canWrite: true,
    }),
  )
  olxMocks.preview.mockImplementation(
    (id: string, content: { advertiserType: string }) =>
      Promise.resolve({
        part: { title: id, photos: [] },
        issues:
          id === 'part-2'
            ? [{ field: 'price', code: 'price_required' }]
            : !content.advertiserType
              ? [{ field: 'advertiser', code: 'advertiser_required' }]
              : [],
      }),
  )
  olxMocks.saveDraft.mockResolvedValue({ revision: 'reviewed-part-3' })
  olxMocks.publish.mockClear()
  const job = {
    id: 'job-1',
    status: 'queued',
    createdAt: '2026-11-20T12:00:00Z',
    updatedAt: '2026-11-20T12:00:00Z',
    parts: [
      { partId: 'part-1', revision: 'rev-part-1' },
      { partId: 'part-3', revision: 'reviewed-part-3' },
    ],
    partNames: { 'part-1': 'Деталь 1', 'part-3': 'Деталь 3' },
    results: [],
  }
  olxMocks.startPublicationJob.mockClear().mockResolvedValue(job)
  olxMocks.publicationJob
    .mockReset()
    .mockResolvedValueOnce({
      ...job,
      status: 'running',
      results: [
        {
          partId: 'part-1',
          status: 'failed',
          error: 'OLX_WRITE_REJECTED',
          errorFields: [
            'description:contact_links',
            'attributes.compatibility_list:list_required',
            'advert:free_limit',
          ],
        },
      ],
    })
    .mockResolvedValueOnce({
      ...job,
      status: 'completed',
      results: [
        {
          partId: 'part-1',
          status: 'failed',
          error: 'OLX_WRITE_REJECTED',
          errorFields: [
            'description:contact_links',
            'attributes.compatibility_list:list_required',
            'advert:free_limit',
          ],
        },
        { partId: 'part-3', status: 'submitted', advertId: '999' },
      ],
    })

  const user = await openOlxBulkAction('Опублікувати на майданчику…')
  const sheet = await screen.findByRole('dialog', {
    name: 'Опублікувати на майданчику',
  })
  await within(sheet).findByText('Готові 1 · Очікують даних 2')
  await user.click(within(sheet).getByRole('button', { name: 'Бізнес' }))
  await within(sheet).findByText('Готові 2 · Очікують даних 1')
  // Only part-3 has no seller. Do not reload inputs or recheck unrelated rows.
  expect(olxMocks.publication).toHaveBeenCalledTimes(4)
  expect(olxMocks.preview.mock.calls.map(([id]) => String(id))).toEqual([
    'part-1',
    'part-2',
    'part-3',
    'part-3',
  ])
  await user.click(
    within(sheet).getByRole('button', { name: 'Опублікувати · 2' }),
  )
  expect(olxMocks.publish).not.toHaveBeenCalled()
  const confirmation = screen.getByRole('dialog', {
    name: 'Опублікувати готові запчастини на OLX?',
  })
  await user.click(
    within(confirmation).getByRole('button', { name: /^Опублікувати$/ }),
  )

  const result = await screen.findByRole('table', {
    name: 'Результат публікації на OLX',
  })
  expect(
    screen.getByRole('progressbar', { name: 'Опрацьовано 1 з 2' }),
  ).toBeVisible()
  expect(olxMocks.publicationJob).toHaveBeenCalledExactlyOnceWith(
    'job-1',
    expect.any(Object),
  )
  await user.click(
    screen.getByRole('button', { name: 'Оновити стан завдання' }),
  )
  expect(await within(result).findByText('Оголошення № 999')).toBeVisible()
  expect(within(result).getByText(/Опис · Приберіть посилання/)).toBeVisible()
  expect(
    within(result).getByText(
      /Сумісність з авто · OLX вимагає передавати сумісні авто списком/,
    ),
  ).toBeVisible()
  expect(
    within(result).getByText(/Вичерпано ліміт безкоштовних оголошень OLX/),
  ).toBeVisible()
  const missing = screen.getByRole('region', { name: 'Очікують даних · 1' })
  expect(within(missing).getByText('Вкажіть ціну більше нуля.')).toBeVisible()
  expect(
    screen.getByRole('progressbar', { name: 'Опрацьовано 2 з 2' }),
  ).toBeVisible()
  expect(olxMocks.publicationJob).toHaveBeenCalledTimes(2)
  expect(
    screen.getByRole('region', { name: 'Уже пов’язані · 1' }),
  ).toBeVisible()
  expect(olxMocks.saveDraft).toHaveBeenCalledExactlyOnceWith(
    'part-3',
    expect.objectContaining({ advertiserType: 'business' }),
    'rev-part-3',
    expect.objectContaining({ expectedAccountId: 'seller-1' }),
  )
  expect(olxMocks.publish).not.toHaveBeenCalled()
  expect(olxMocks.startPublicationJob).toHaveBeenCalledTimes(1)
  const [request] = olxMocks.startPublicationJob.mock.calls[0] as [
    { operationId: string },
  ]
  expect(typeof request.operationId).toBe('string')
  expect(request).toEqual({
    operationId: request.operationId,
    accountId: 'seller-1',
    parts: job.parts,
  })
})

it('explains a persistent OLX preview failure without restarting the batch or publishing', async () => {
  olxMocks.publication.mockResolvedValue({
    state: 'draft',
    content: batchContent,
    canWrite: true,
  })
  olxMocks.attributes.mockResolvedValue([])
  olxMocks.preview.mockRejectedValue({
    kind: 'validation',
    code: 'OLX_INVALID_RESPONSE',
    status: 400,
    message: 'OLX connection could not be verified.',
  })
  const user = await openOlxBulkAction('Опублікувати на майданчику…')
  const sheet = await screen.findByRole('dialog', {
    name: 'Опублікувати на майданчику',
  })
  await within(sheet).findByRole(
    'region',
    { name: 'Помилки · 4' },
    { timeout: 8000 },
  )
  expect(sheet).toHaveTextContent('OLX повернув некоректну відповідь.')
  expect(sheet).not.toHaveTextContent('Не вдалося завантажити дані для OLX.')
  expect(olxMocks.preview.mock.calls.map(([id]) => String(id))).toEqual([
    'part-1',
    'part-1',
    'part-1',
    'part-2',
    'part-3',
    'part-4',
  ])
  expect(olxMocks.publication).toHaveBeenCalledTimes(4)
  expect(olxMocks.saveDraft).not.toHaveBeenCalled()
  expect(olxMocks.startPublicationJob).not.toHaveBeenCalled()
  await user.click(within(sheet).getByRole('button', { name: 'Скасувати' }))
}, 12000)

it('closes the group sheet and cancels the read-only OLX check', async () => {
  let checking: AbortSignal | undefined
  olxMocks.publication.mockImplementation(
    (_id: string, { signal }: { signal: AbortSignal }) => {
      checking = signal
      return new Promise((_resolve, reject) =>
        signal.addEventListener(
          'abort',
          () => reject(new DOMException('Check cancelled', 'AbortError')),
          {
            once: true,
          },
        ),
      )
    },
  )
  const user = await openOlxBulkAction('Опублікувати на майданчику…')
  const sheet = await screen.findByRole('dialog', {
    name: 'Опублікувати на майданчику',
  })
  await vi.waitFor(() => expect(checking).toBeDefined())
  await user.click(within(sheet).getByRole('button', { name: 'Скасувати' }))
  expect(sheet).not.toBeInTheDocument()
  expect(checking?.aborted).toBe(true)
  expect(olxMocks.publish).not.toHaveBeenCalled()
})

function mockOlxPreparation() {
  olxMocks.categories.mockResolvedValue([])
  olxMocks.preparation.mockResolvedValue({
    part: { title: 'Фара', status: 'available', photos: [] },
    suggestions: [],
  })
}

it('opens the OLX page from the part tabs without starting publication', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  olxMocks.connection.mockResolvedValue(connectedOlx)
  olxMocks.publication.mockResolvedValue({ state: 'draft', canWrite: true })
  mockOlxPreparation()
  openPartWithNotes()
  const tabs = within(
    await screen.findByRole('navigation', {
      name: 'Розділи картки запчастини',
    }),
  )
  expect(tabs.getByRole('link', { name: 'Огляд' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  const open = tabs.getByRole('link', { name: 'OLX' })
  expect(open).toHaveAttribute('href', '/app/yard/parts/part-1/olx')
  expect(olxMocks.preparation).not.toHaveBeenCalled()
  await userEvent.click(open)
  const publication = await screen.findByRole('region', {
    name: 'Публікація OLX',
  })
  expect(
    await within(publication).findByLabelText(/Публічний опис/),
  ).toBeEnabled()
  expect(
    within(publication).getByRole('button', { name: 'Категорія OLX' }),
  ).toHaveAccessibleDescription(/Для цієї назви немає підказок OLX/)
  expect(screen.getByRole('heading', { name: 'Фара', level: 1 })).toBeVisible()
  expect(screen.getByRole('link', { name: 'OLX' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(olxMocks.preparation).toHaveBeenCalledWith('part-1', expect.anything())
  expect(olxMocks.publish).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('link', { name: 'Огляд' }))
  expect(await screen.findByRole('region', { name: 'Нотатки' })).toBeVisible()
})

async function openOlxDetails() {
  openPartWithNotes(undefined, true)
  return within(await screen.findByRole('region', { name: 'Публікація OLX' }))
}

it('checks a completed OLX draft on publish and requires confirmation after each edit', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  olxMocks.connection.mockResolvedValue({
    ...connectedOlx,
    accountId: 'seller-1',
  })
  const part = {
    title: 'Задній стоп Tesla MY Juniper',
    status: 'available',
    photos: [],
    price: 1200,
    currency: 'UAH',
  }
  olxMocks.publication.mockResolvedValue({
    state: 'draft',
    canWrite: true,
    content: batchContent,
  })
  olxMocks.preparation.mockResolvedValue({ part, suggestions: [] })
  olxMocks.categories.mockResolvedValue([
    { id: 2544, name: 'Ліхтарі', path: 'Запчастини / Ліхтарі' },
  ])
  olxMocks.attributes.mockResolvedValue([])
  olxMocks.city.mockResolvedValue({ id: 1, name: 'Львів' })
  olxMocks.districts.mockResolvedValue([])
  olxMocks.preview
    .mockResolvedValueOnce({
      part,
      issues: [{ field: 'description', code: 'description_length' }],
    })
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValue({ part, issues: [] })
  const user = userEvent.setup()
  const page = await openOlxDetails()
  const input = await page.findByRole('textbox', { name: 'Публічний опис' })
  const status = within(
    page.getByRole('region', { name: 'Статус оголошення OLX' }),
  )
  const publish = status.getByRole('button', { name: 'Опублікувати на OLX' })
  expect(publish).toBeDisabled()
  fireEvent.change(input, { target: { value: 'а'.repeat(80) } })
  await vi.waitFor(() => expect(publish).toBeEnabled())
  expect(olxMocks.preview).not.toHaveBeenCalled()
  await user.click(publish)
  expect(
    await status.findByText('Опис має містити 80–9000 символів.'),
  ).toBeVisible()
  expect(screen.queryByRole('dialog')).toBeNull()
  const text =
    'Оригінальний задній ліхтар Tesla Model Y Juniper. Перед замовленням звірте номер запчастини.'
  fireEvent.change(input, { target: { value: text } })
  await user.click(publish)
  expect(await status.findByText(/Не вдалося перевірити дані/)).toBeVisible()
  expect(screen.queryByRole('dialog')).toBeNull()
  await user.click(publish)
  const confirmation = { name: 'Створити оголошення в OLX' }
  expect(await screen.findByRole('dialog', confirmation)).toHaveTextContent(
    part.title,
  )
  expect(olxMocks.preview).toHaveBeenLastCalledWith(
    'part-1',
    expect.objectContaining({ publicDescription: text }),
    expect.anything(),
  )
  await user.keyboard('{Escape}')
  fireEvent.change(input, { target: { value: text + ' OEM 2004604-00-B' } })
  await user.click(publish)
  expect(await screen.findByRole('dialog', confirmation)).toBeVisible()
  expect(olxMocks.preview).toHaveBeenCalledTimes(4)
  expect(olxMocks.saveDraft).not.toHaveBeenCalled()
  expect(olxMocks.publish).not.toHaveBeenCalled()
})

it('lets the part OLX draft override the shared contact and location', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  olxMocks.connection.mockResolvedValue({
    ...connectedOlx,
    accountId: 'seller-1',
  })
  olxMocks.publication.mockResolvedValue({
    state: 'draft',
    canWrite: true,
    content: null,
  })
  olxMocks.categories.mockResolvedValue([])
  olxMocks.preparation.mockResolvedValue({
    part: { title: 'Передня фара Volkswagen', status: 'available', photos: [] },
    suggestions: [],
    listingSettings: {
      contactName: 'Спільний контакт',
      contactPhone: '+380500000000',
      cityId: 1,
      districtId: 11,
    },
  })
  olxMocks.city.mockResolvedValue({
    id: 1,
    name: 'Львів',
    region: 'Львівська область',
  })
  olxMocks.cities.mockResolvedValue([
    { id: 2, name: 'Київ', region: 'Київська область' },
  ])
  olxMocks.districts.mockImplementation((id: number) =>
    Promise.resolve(
      id === 1
        ? [{ id: 11, name: 'Личаківський' }]
        : [{ id: 22, name: 'Подільський' }],
    ),
  )
  olxMocks.saveDraft.mockResolvedValue({
    state: 'draft',
    canWrite: true,
    revision: 'saved',
  })

  const page = await openOlxDetails()
  const user = userEvent.setup()
  const contact = await page.findByRole('textbox', {
    name: 'Ім’я контактної особи',
  })
  const phone = page.getByRole('textbox', { name: 'Телефон (необов’язково)' })
  expect(contact).toHaveValue('Спільний контакт')
  expect(phone).toHaveValue('+380500000000')
  expect(
    await page.findByRole('button', { name: 'Район міста' }),
  ).toHaveTextContent('Личаківський')
  await user.clear(contact)
  await user.type(contact, 'Контакт оголошення')
  await user.clear(phone)
  await user.click(page.getByRole('button', { name: 'Місто OLX' }))
  fireEvent.change(await screen.findByRole('searchbox'), {
    target: { value: 'Ки' },
  })
  await user.click(await screen.findByRole('option', { name: /Київ/ }))
  const district = await page.findByRole('button', { name: 'Район міста' })
  expect(district).not.toHaveTextContent('Личаківський')
  await user.click(district)
  await user.click(await screen.findByRole('option', { name: 'Подільський' }))
  const check = page.getByRole('button', { name: 'Перевірити дані' })
  const save = page.getByRole('button', { name: 'Зберегти чернетку' })
  expect(check.compareDocumentPosition(save)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  )
  await user.click(save)

  expect(olxMocks.saveDraft).toHaveBeenCalledWith(
    'part-1',
    expect.objectContaining({
      useDraftSellerDetails: true,
      contactName: 'Контакт оголошення',
      contactPhone: '',
      cityId: 2,
      districtId: 22,
    }),
    null,
    expect.anything(),
  )
})

it('keeps the OLX draft open while the category catalogue is unavailable', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  olxMocks.connection.mockResolvedValue(connectedOlx)
  olxMocks.publication.mockResolvedValue({ state: 'draft', canWrite: true })
  olxMocks.preparation.mockResolvedValue({
    part: { title: 'Скло лобове Model Y', status: 'available', photos: [] },
    suggestions: [],
  })
  const catalogue = [
    {
      id: 3987,
      name: 'Скло вітрове (лобове)',
      path: 'Автоскло / Скло вітрове (лобове)',
    },
  ]
  olxMocks.categories
    .mockRejectedValueOnce(new Error('Catalogue unavailable'))
    .mockResolvedValue(catalogue)
  olxMocks.attributes.mockResolvedValue([])
  openPartWithNotes(undefined, true, undefined, { name: 'Скло лобове Model Y' })

  const draft = within(
    await screen.findByRole('region', { name: 'Чернетка оголошення' }),
  )
  const description = draft.getByLabelText(/Публічний опис/)
  expect(description).toBeEnabled()
  fireEvent.change(description, { target: { value: 'Змінений опис' } })
  const category = within(
    screen.getByRole('region', { name: 'Категорія та характеристики' }),
  )
  expect(category.getByRole('button', { name: 'Категорія OLX' })).toBeDisabled()
  expect(
    category.getByText('Не вдалося завантажити каталог категорій OLX.'),
  ).toBeVisible()
  await userEvent.click(
    category.getByRole('button', { name: 'Спробувати ще раз' }),
  )

  await vi.waitFor(() =>
    expect(
      category.getByRole('button', { name: 'Категорія OLX' }),
    ).toHaveTextContent(catalogue[0]!.name),
  )
  expect(screen.getByLabelText(/Публічний опис/)).toHaveValue('Змінений опис')
  expect(olxMocks.preparation).toHaveBeenCalledOnce()
  expect(olxMocks.categories).toHaveBeenCalledTimes(2)
})

it.each([
  ['Скло лобове Model Y вертикальний обігрів', true],
  ['Кріплення лобового скла Model Y', false],
] as const)(
  'uses an exact OLX catalogue match for %s',
  async (name, exactMatch) => {
    cabinetMock.snapshot.permissions.add('olx.publications.manage')
    olxMocks.connection.mockResolvedValue(connectedOlx)
    olxMocks.publication.mockResolvedValue({ state: 'draft', canWrite: true })
    const windshield = {
      id: 3987,
      name: 'Скло вітрове (лобове)',
      path: 'Запчастини / Автозапчастини / Деталі кузова / Скло вітрове (лобове)',
    }
    const suggestions = [
      {
        id: 1,
        name: 'Інші автоаксесуари',
        path: 'Запчастини / Аксесуари для авто',
      },
      { id: 2, name: 'Запчастини для вантажівок', path: 'Запчастини' },
    ]
    olxMocks.categories.mockResolvedValue([...suggestions, windshield])
    olxMocks.preparation.mockResolvedValue({
      part: { title: name, status: 'available', photos: [] },
      suggestions,
    })
    olxMocks.attributes.mockResolvedValue([
      {
        code: 'glass_color',
        label: 'Колір скла',
        values: [{ code: 'clear', label: 'Прозоре' }],
      },
      {
        code: 'stripe_color',
        label: 'Колір смуги',
        values: [{ code: 'grey', label: 'Сірий' }],
      },
      { code: 'part_number', label: 'Номер запчастини', values: [] },
      { code: 'compatibility_list', label: 'Список сумісності', values: [] },
    ])
    openPartWithNotes(undefined, true, undefined, { name, categoryId: null })

    const category = await screen.findByRole('button', {
      name: 'Категорія OLX',
    })
    expect(category).toHaveTextContent(
      exactMatch ? windshield.name : 'Оберіть зі списку',
    )
    if (exactMatch) {
      expect(category).toHaveAccessibleDescription(windshield.path)
      expect(
        screen.queryByRole('button', { name: /Інші автоаксесуари/ }),
      ).toBeNull()
      await vi.waitFor(() =>
        expect(olxMocks.attributes).toHaveBeenCalledWith(
          windshield.id,
          expect.anything(),
        ),
      )
      const oem = await screen.findByRole('textbox', { name: 'OEM-код' })
      const model = screen.getByRole('button', { name: 'Модель та покоління' })
      const glass = screen.getByRole('button', { name: 'Колір скла' })
      const stripe = screen.getByRole('button', { name: 'Колір смуги' })
      expect(oem.compareDocumentPosition(model)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
      expect(model.compareDocumentPosition(glass)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
      expect(glass.compareDocumentPosition(stripe)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    } else {
      expect(olxMocks.attributes).not.toHaveBeenCalled()
      const suggestion = screen.getByRole('button', {
        name: /Інші автоаксесуари/,
      })
      await userEvent.click(suggestion)
      expect(category).toHaveTextContent('Інші автоаксесуари')
      expect(suggestion).not.toBeInTheDocument()
    }
  },
)

it.each([
  { hasDraft: false, quantityAvailable: 1, partType: null },
  { hasDraft: true, quantityAvailable: 1, partType: null },
  { hasDraft: false, quantityAvailable: 0, partType: 'analog' },
])(
  'fills the OLX tab with stock $quantityAvailable and saved draft $hasDraft',
  async ({ hasDraft, quantityAvailable, partType }) => {
    cabinetMock.snapshot.permissions.add('olx.publications.manage')
    olxMocks.connection.mockResolvedValue({
      ...connectedOlx,
      accountId: 'seller-1',
    })
    const lights = { id: 2544, name: 'Фари', path: 'Запчастини / Фари' }
    const mirrors = {
      id: 2545,
      name: 'Дзеркала',
      path: 'Запчастини / Дзеркала',
    }
    const existing = hasDraft
      ? {
          ...batchContent,
          publicDescription: 'Мій збережений опис',
          advertiserType: 'private',
          categoryId: mirrors.id,
          cityId: null,
          attributes: {
            state: ['used'],
            part_number: ['MANUAL-001'],
            parts_type: ['analog'],
          },
        }
      : null
    partMocks.categories.mockResolvedValueOnce([
      { id: 7, olxCategoryId: lights.id, name: 'Фари', isLeaf: true },
    ])
    olxMocks.categories.mockResolvedValue([lights, mirrors])
    olxMocks.publication.mockResolvedValue({
      state: 'draft',
      canWrite: true,
      content: existing,
    })
    const status = quantityAvailable > 0 ? 'available' : 'reserved'
    const part = { title: 'Фара передня Volkswagen', status, photos: [] }
    const vehicle =
      quantityAvailable === 0
        ? {
            code: 'orn:olxua:vehicleparts:model:3e7036dc-c4ff-4d5b-84ce-f3ebbecd30e8',
            label: 'Rivian R1S',
            make: 'Rivian',
          }
        : {
            code: 'orn:olxua:vehicleparts:model:7a6abc2c-b7ff-4fa9-93f0-036d681d4460',
            label: 'Volkswagen ID.4',
            make: 'Volkswagen',
          }
    olxMocks.preparation.mockResolvedValue({
      part,
      suggestions: [mirrors],
      suggestedAdvertiserType: 'business',
      suggestedVehicle: vehicle,
    })
    olxMocks.attributes.mockResolvedValue([
      {
        code: 'state',
        label: 'Стан OLX',
        values: [
          { code: 'used', label: 'Вживане' },
          { code: 'new', label: 'Нове' },
        ],
      },
      { code: 'part_number', label: 'Номер запчастини', values: [] },
      { code: 'part_num', label: 'Код запчастини', values: [] },
      {
        code: 'parts_type',
        label: 'Тип запчастини',
        values: [
          { code: 'original', label: 'Оригінал' },
          { code: 'analog', label: 'Аналог' },
        ],
      },
      {
        code: 'car_brand',
        label: 'Підходить для авто',
        multiple: true,
        values: [
          { code: 'volkswagen', label: 'Volkswagen' },
          { code: 'other', label: 'Інша марка' },
          { code: 'bmw', label: 'BMW' },
        ],
      },
      { code: 'compatibility_list', label: 'Список сумісності', values: [] },
    ])

    openPartWithNotes(undefined, true, undefined, {
      categoryId: 7,
      condition: 'new',
      oemCode: 'VW-001',
      externalCode: 'RZ-001',
      carBrand: vehicle.make,
      partType,
      quantityAvailable,
      status,
    })
    const page = within(
      await screen.findByRole('region', { name: 'Публікація OLX' }),
    )
    expect(
      await page.findByRole('button', { name: 'Стан OLX' }),
    ).toHaveTextContent(hasDraft ? 'Вживане' : 'Нове')
    expect(
      page.getByRole('button', { name: 'Категорія OLX' }),
    ).toHaveTextContent(hasDraft ? 'Дзеркала' : 'Фари')
    const manufacturerPartNumber = page.getByRole('textbox', {
      name: 'OEM-код',
    })
    expect(manufacturerPartNumber).toHaveAccessibleDescription(
      'Шукайте на деталі або в каталозі виробника.',
    )
    expect(manufacturerPartNumber).toHaveValue(
      hasDraft ? 'MANUAL-001' : 'VW-001',
    )
    expect(
      page.getByRole('button', { name: 'Тип продавця' }),
    ).toHaveTextContent(hasDraft ? 'Приватна особа' : 'Бізнес')
    expect(
      page.getByRole('button', { name: 'Тип запчастини' }),
    ).toHaveTextContent(hasDraft || partType ? 'Аналог' : 'Оригінал')
    expect(
      await page.findByRole('button', { name: `Видалити ${vehicle.label}` }),
    ).toBeVisible()
    const description =
      page.getByLabelText<HTMLTextAreaElement>(/Публічний опис/).value
    if (!hasDraft) {
      expect(
        page.getByRole('button', { name: 'Підходить для авто' }),
      ).toHaveTextContent(quantityAvailable === 0 ? 'Rivian' : 'Volkswagen')
      const stockReference = page.getByRole('textbox', {
        name: 'Складський артикул',
      })
      expect(stockReference).toHaveAccessibleDescription(
        'Ваш код для обліку деталі, наприклад RZ-001.',
      )
      expect(stockReference).toHaveValue('RZ-001')
      expect(description).not.toContain('напишіть у чат OLX')
    }
    expect(description).toContain(hasDraft ? 'Мій збережений опис' : 'VW-001')
    expect(olxMocks.saveDraft).not.toHaveBeenCalled()
    expect(olxMocks.publish).not.toHaveBeenCalled()
    if (quantityAvailable === 0) {
      expect(page.getByText(/Доступний залишок — 0/)).toBeVisible()
      expect(page.getByLabelText(/Публічний опис/)).toBeEnabled()
      expect(page.getByRole('button', { name: 'Категорія OLX' })).toBeEnabled()
      const generation = {
        code: 'orn:olxua:vehicleparts:model:19e77057-4cd7-4a85-b77f-977486294cc0',
        label: 'BMW Seria 3 F30/F31 (2012–2020)',
        make: 'BMW',
      }
      olxMocks.preview.mockResolvedValue({ part, issues: [] })
      await userEvent.click(
        page.getByRole('button', { name: 'Перевірити дані' }),
      )
      expect(olxMocks.preview).toHaveBeenCalledWith(
        'part-1',
        expect.anything(),
        expect.anything(),
      )
      expect(olxMocks.preview.mock.calls[0]?.[1]).toHaveProperty(
        'attributes',
        expect.objectContaining({
          car_brand: ['other'],
          compatibility_list: [vehicle.code],
        }),
      )
      await userEvent.click(
        page.getByRole('button', { name: 'Підходить для авто' }),
      )
      await userEvent.click(await screen.findByRole('option', { name: 'BMW' }))
      expect(
        page.getByRole('button', { name: `Видалити ${vehicle.label}` }),
      ).toBeVisible()
      olxMocks.compatibilityModels.mockResolvedValue([generation])
      await userEvent.click(
        page.getByRole('button', { name: 'Модель та покоління' }),
      )
      fireEvent.change(await screen.findByRole('searchbox'), {
        target: { value: 'BMW F30' },
      })
      await userEvent.click(
        await screen.findByRole('option', { name: generation.label }),
      )
      await userEvent.click(screen.getByRole('button', { name: 'Застосувати' }))
      expect(page.getByText(generation.label)).toBeVisible()
      expect(
        page.getByRole('button', { name: `Видалити ${vehicle.label}` }),
      ).toBeVisible()
      expect(
        page.getByRole('button', { name: 'Підходить для авто' }),
      ).toHaveTextContent('BMW')
      olxMocks.preview.mockResolvedValue({ part, issues: [] })
      await userEvent.click(
        page.getByRole('button', { name: 'Перевірити дані' }),
      )
      await vi.waitFor(() => expect(olxMocks.preview).toHaveBeenCalled())
      expect(
        page.getByRole('button', { name: 'Опублікувати на OLX' }),
      ).toBeDisabled()
      olxMocks.saveDraft.mockResolvedValue({
        state: 'draft',
        canWrite: true,
        revision: 'saved',
      })
      await userEvent.click(
        page.getByRole('button', { name: 'Зберегти чернетку' }),
      )
      expect(olxMocks.saveDraft).toHaveBeenCalledOnce()
      expect(olxMocks.saveDraft).toHaveBeenCalledWith(
        'part-1',
        expect.anything(),
        null,
        expect.anything(),
      )
      expect(olxMocks.saveDraft.mock.calls[0]?.[1]).toHaveProperty(
        'attributes',
        expect.objectContaining({
          car_brand: ['other', 'bmw'],
          compatibility_list: [vehicle.code, generation.code],
        }),
      )
      expect(olxMocks.publish).not.toHaveBeenCalled()
    }
  },
)

it('lets a manager grant publication access while the part form is still loading', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  cabinetMock.snapshot.permissions.add('olx.integration.manage')
  const account = { ...connectedOlx, scope: 'v2 read' }
  let resolveConnection!: (value: typeof account) => void
  const connection = new Promise<typeof account>((resolve) => {
    resolveConnection = resolve
  })
  olxMocks.connection.mockReturnValue(connection)
  olxMocks.preparation.mockReturnValue(new Promise(() => undefined))
  const start = {
    launchUrl: 'https://api.example.test/api/v1/integrations/olx/oauth/launch',
    ticket: 'part-write-upgrade',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
  }
  olxMocks.startWriteOAuth.mockResolvedValue(start)

  openPartWithNotes(undefined, true)
  const connectionLoading = await screen.findByRole('region', {
    name: 'Завантажуємо стан OLX…',
  })
  expect(connectionLoading).toHaveAttribute('aria-busy', 'true')
  expect(
    within(connectionLoading).getByText('Чернетка оголошення'),
  ).toBeVisible()
  resolveConnection(account)
  const grant = await screen.findByRole('button', {
    name: 'Дозволити публікацію в OLX',
  })
  const publication = within(
    screen.getByRole('region', { name: 'Публікація OLX' }),
  )
  const formLoading = publication.getByRole('region', {
    name: 'Завантажуємо форму публікації OLX',
  })
  expect(formLoading).toHaveAttribute('aria-busy', 'true')
  expect(within(formLoading).getByText('З картки запчастини')).toBeVisible()
  expect(publication.queryByLabelText(/Публічний опис/)).toBeNull()
  expect(olxMocks.startWriteOAuth).not.toHaveBeenCalled()
  await userEvent.click(grant)
  expect(olxMocks.startWriteOAuth).toHaveBeenCalledTimes(1)
  expect(olxMocks.launchOAuth).toHaveBeenCalledWith(start)
  expect(olxMocks.publish).not.toHaveBeenCalled()
})

it('links an older account advert found by exact number without publishing a duplicate', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  cabinetMock.snapshot.permissions.delete('parts.manage')
  olxMocks.connection.mockResolvedValue(connectedOlx)
  mockOlxPreparation()
  olxMocks.publication.mockResolvedValue({
    state: 'draft',
    canWrite: true,
    canLinkExisting: true,
    revision: 'draft-1',
  })
  olxMocks.adverts
    .mockResolvedValueOnce({
      page: 1,
      hasMore: false,
      items: [
        {
          id: '456',
          title: 'Прив’язана фара',
          status: 'active',
          linkedPart: { partId: 'another-part', partName: 'Фара права' },
        },
      ],
    })
    .mockResolvedValue({
      page: 1,
      hasMore: false,
      items: [
        { id: '922092133', title: 'Фара з кабінету OLX', status: 'active' },
      ],
    })
  const linked = {
    state: 'update_pending',
    advertId: '922092133',
    canWrite: true,
    canLinkExisting: false,
    revision: 'revision-2',
  }
  olxMocks.link.mockImplementation(() => {
    olxMocks.publication.mockResolvedValue(linked)
    return Promise.resolve(linked)
  })

  const user = userEvent.setup()
  const card = await openOlxDetails()
  const open = await card.findByRole('button', {
    name: 'Прив’язати оголошення OLX',
  })
  expect(olxMocks.adverts).not.toHaveBeenCalled()
  await user.click(open)
  const sheet = within(
    await screen.findByRole('dialog', { name: 'Прив’язати оголошення OLX' }),
  )
  const confirm = await sheet.findByRole('button', {
    name: 'Підтвердити прив’язування',
  })
  expect(confirm.closest('.rz-sheet__foot')).not.toBeNull()
  expect(confirm).toBeDisabled()
  expect(
    await sheet.findByRole('radio', { name: /Прив’язана фара/ }),
  ).toBeDisabled()
  fireEvent.change(sheet.getByRole('searchbox'), {
    target: { value: 'Оголошення № 922092133' },
  })
  await user.click(
    await sheet.findByRole('radio', { name: /Фара з кабінету OLX/ }),
  )
  expect(olxMocks.adverts).toHaveBeenCalledWith(
    1,
    expect.objectContaining({ advertId: '922092133' }),
  )
  expect(sheet.getByText(/Телефон і місто/)).toBeVisible()
  expect(olxMocks.link).not.toHaveBeenCalled()
  await user.click(confirm)
  expect(await card.findByText('№ 922092133')).toBeVisible()
  expect(olxMocks.link).toHaveBeenCalledExactlyOnceWith(
    'part-1',
    '922092133',
    'draft-1',
    expect.anything(),
  )
  expect(olxMocks.publish).not.toHaveBeenCalled()
  expect(
    card.queryByRole('button', { name: 'Прив’язати оголошення OLX' }),
  ).toBeNull()
  expect(card.getByText('Очікує оновлення OLX')).toBeVisible()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it.each([
  { observedStatus: 'limited', label: 'Обмежене' },
  { observedStatus: 'future_status', label: 'Невідомий статус' },
])(
  'confirms a linked OLX advert with $observedStatus when writing is disabled',
  async ({ observedStatus, label }) => {
    cabinetMock.snapshot.permissions.add('olx.publications.manage')
    olxMocks.connection.mockResolvedValue({
      ...connectedOlx,
      scope: 'v2 read',
      writesAvailable: false,
    })
    mockOlxPreparation()
    olxMocks.publication.mockResolvedValue({
      state: 'linked',
      advertId: '123',
      observedStatus,
      canWrite: false,
    })

    const page = await openOlxDetails()
    expect(
      await page.findByText(
        'Оголошення прив’язано до запчастини. Зміни в OLX через Розбірку зараз недоступні.',
      ),
    ).toBeVisible()
    expect(page.getByText('№ 123')).toBeVisible()
    expect(page.getByText(label, { exact: true })).toBeVisible()
    expect(page.queryByText(observedStatus, { exact: true })).toBeNull()
  },
)

it.each([
  {
    fields: ['images:image_unavailable'],
    reason: 'OLX не зміг завантажити фото',
  },
  {
    fields: ['advert:free_limit'],
    reason: 'Вичерпано ліміт безкоштовних оголошень OLX',
  },
  { fields: ['description:contact_links'], reason: 'Приберіть посилання' },
  { fields: [], reason: 'Причину не вдалося визначити' },
])(
  'distinguishes active status from a rejected update with $fields',
  async ({ fields, reason }) => {
    cabinetMock.snapshot.permissions.add('olx.publications.manage')
    cabinetMock.snapshot.permissions.add('olx.integration.manage')
    olxMocks.connection.mockResolvedValue(connectedOlx)
    olxMocks.categories.mockResolvedValue([])
    olxMocks.preparation.mockResolvedValue({
      part: {
        title: 'Фара тестова',
        status: 'available',
        photos: ['https://images.example.test/broken.jpg'],
      },
      suggestions: [],
    })
    olxMocks.publication.mockResolvedValue({
      state: 'linked',
      advertId: '123',
      observedStatus: 'active',
      error: 'OLX_WRITE_REJECTED',
      errorFields: fields,
      canWrite: true,
    })
    const card = await openOlxDetails()
    const status = within(
      await card.findByRole('region', { name: 'Статус оголошення OLX' }),
    )
    expect(status.getByText('Активне')).toBeVisible()
    const alert = status
      .getByText('Оголошення активне, але OLX відхилив останні зміни.')
      .closest('[role="alert"]')
    expect(alert).toHaveTextContent(reason)
    fireEvent.error(await card.findByAltText('Фара тестова'))
    if (fields.length) {
      expect(alert).not.toHaveTextContent('Причину не вдалося визначити')
      expect(alert).not.toHaveTextContent(
        'У картці запчастини не завантажилися',
      )
    } else {
      expect(alert).toHaveTextContent('У картці запчастини не завантажилися')
      expect(alert).not.toHaveTextContent('OLX не зміг завантажити фото')
    }
    expect(olxMocks.publish).not.toHaveBeenCalled()
  },
)

it('shows moderation and validation reasons and refreshes payment status on demand', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  cabinetMock.snapshot.permissions.add('olx.integration.manage')
  olxMocks.connection.mockResolvedValue(connectedOlx)
  mockOlxPreparation()
  olxMocks.publication.mockResolvedValue({
    state: 'linked',
    advertId: '123',
    observedStatus: 'moderated',
    moderationReason: 'OLX просить вибрати правильну категорію.',
    error: 'OLX_WRITE_REJECTED',
    errorFields: ['images'],
    canWrite: true,
  })
  olxMocks.refreshPublication.mockResolvedValue({
    state: 'linked',
    advertId: '123',
    observedStatus: 'unpaid',
    canWrite: true,
  })

  const card = await openOlxDetails()
  expect(await card.findByText('Відхилено модерацією')).toBeVisible()
  expect(
    card.getByText('OLX просить вибрати правильну категорію.'),
  ).toBeVisible()
  expect(card.getByText('Фото', { selector: 'li' })).toBeVisible()
  expect(olxMocks.refreshPublication).not.toHaveBeenCalled()
  await userEvent.click(card.getByRole('button', { name: 'Оновити статус' }))
  expect(await card.findByText(/Оплатити можна в кабінеті OLX/)).toBeVisible()
  expect(
    await card.findByRole('button', { name: 'Категорія OLX' }),
  ).toBeEnabled()
  expect(card.getByLabelText(/Ім’я контактної особи/)).toBeEnabled()
  expect(
    card.queryByText('OLX просить вибрати правильну категорію.'),
  ).toBeNull()
  expect(olxMocks.refreshPublication).toHaveBeenCalledTimes(1)
})

it('shows only the fact of moderation to a publication manager and keeps status refresh available', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  olxMocks.connection.mockResolvedValue(connectedOlx)
  mockOlxPreparation()
  olxMocks.publication.mockResolvedValue({
    state: 'linked',
    advertId: '123',
    observedStatus: 'moderated',
    moderationReason: 'Деталі модерації OLX',
    error: 'OLX_WRITE_REJECTED',
    errorFields: ['description:contact_links'],
    canWrite: true,
  })
  const page = await openOlxDetails()
  expect(await page.findByText('Відхилено модерацією')).toBeVisible()
  expect(page.getByText(/Причину бачить працівник/)).toBeVisible()
  expect(page.queryByText('Деталі модерації OLX')).toBeNull()
  expect(page.queryByText(/Приберіть посилання/)).toBeNull()
  expect(page.getByRole('button', { name: 'Оновити статус' })).toBeEnabled()
})

it('asks for confirmation before restoring the same inactive OLX advert', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  olxMocks.connection.mockResolvedValue({
    ...connectedOlx,
    accountId: 'seller-1',
  })
  mockOlxPreparation()
  const removed = {
    state: 'removed',
    advertId: '123',
    observedStatus: 'removed_by_user',
    removeRequested: true,
    canWrite: true,
    canRestore: true,
    requiresManualRestore: true,
  }
  olxMocks.publication.mockResolvedValue(removed)
  olxMocks.restore.mockResolvedValue({
    ...removed,
    state: 'linked',
    observedStatus: 'active',
    removeRequested: false,
    canRestore: false,
    requiresManualRestore: false,
  })
  const user = userEvent.setup()
  const card = await openOlxDetails()
  expect(
    await card.findByText('Потрібне ручне відновлення оголошення.'),
  ).toBeVisible()
  await user.click(card.getByRole('button', { name: 'Відновити на OLX' }))
  expect(olxMocks.restore).not.toHaveBeenCalled()
  const dialog = within(
    await screen.findByRole('dialog', {
      name: 'Відновити оголошення OLX',
    }),
  )
  await user.click(dialog.getByRole('button', { name: 'Відновити на OLX' }))
  expect(await card.findByText('Активне')).toBeVisible()
  expect(card.getByText('№ 123')).toBeVisible()
  expect(olxMocks.restore).toHaveBeenCalledExactlyOnceWith(
    'part-1',
    expect.objectContaining({
      expectedAccountId: 'seller-1',
      expectedAdvertId: '123',
    }),
  )
  expect(olxMocks.publish).not.toHaveBeenCalled()
})

it('refreshes the linked advert explicitly and uses its withdrawal confirmation from the part card', async () => {
  olxMocks.refreshPublication.mockClear()
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  cabinetMock.snapshot.permissions.delete('parts.manage')
  olxMocks.connection.mockResolvedValue({
    ...connectedOlx,
    accountId: 'seller-1',
  })
  mockOlxPreparation()
  const linked = {
    state: 'linked',
    canWrite: true,
    advertId: '123',
    observedStatus: 'new',
    url: 'https://www.olx.ua/d/uk/obyavlenie/example.html',
    checkedAt: '2026-11-19T10:42:00Z',
    content: {
      categoryId: 17,
      categoryConfirmed: true,
      publicDescription: '',
      attributes: {},
      advertiserType: 'business',
      contactName: '',
      contactPhone: '',
      cityId: null,
      districtId: null,
    },
  }
  olxMocks.publication.mockResolvedValue(linked)
  olxMocks.categories.mockResolvedValue([
    { id: 17, name: 'Фари', path: 'Фари' },
  ])
  olxMocks.attributes.mockResolvedValue([])
  olxMocks.refreshPublication
    .mockRejectedValueOnce(new Error('Status unavailable'))
    .mockResolvedValue({
      ...linked,
      observedStatus: 'active',
      checkedAt: '2026-11-19T10:50:00Z',
    })
  olxMocks.remove.mockResolvedValue({
    ...linked,
    state: 'remove_pending',
    removeRequested: true,
  })
  const card = await openOlxDetails()
  const status = within(
    await card.findByRole('region', { name: 'Статус оголошення OLX' }),
  )
  expect(status.getByText('На модерації')).toBeVisible()
  const lastCheck = status.getByText('Остання перевірка').parentElement
  expect(lastCheck?.querySelector('time')).toHaveAttribute(
    'datetime',
    linked.checkedAt,
  )
  expect(await status.findByText('Фари')).toBeVisible()
  expect(card.getByText('№ 123')).toBeVisible()
  expect(card.getByRole('link', { name: 'Відкрити на OLX' })).toHaveAttribute(
    'href',
    linked.url,
  )
  expect(
    card.queryByRole('button', { name: 'Редагувати оголошення' }),
  ).toBeNull()
  expect(olxMocks.refreshPublication).not.toHaveBeenCalled()
  const refresh = status.getByRole('button', { name: 'Оновити статус' })
  await userEvent.click(refresh)
  expect(await card.findByText(/Не вдалося оновити статус/)).toBeVisible()
  expect(status.getByText('На модерації')).toBeVisible()
  expect(lastCheck?.querySelector('time')).toHaveAttribute(
    'datetime',
    linked.checkedAt,
  )
  await userEvent.click(refresh)
  expect(await status.findByText('Активне')).toBeVisible()
  expect(lastCheck?.querySelector('time')).toHaveAttribute(
    'datetime',
    '2026-11-19T10:50:00Z',
  )
  expect(olxMocks.refreshPublication).toHaveBeenCalledTimes(2)
  expect(olxMocks.refreshPublication).toHaveBeenLastCalledWith(
    'part-1',
    expect.objectContaining({
      expectedAccountId: 'seller-1',
      expectedAdvertId: '123',
    }),
  )
  await userEvent.click(
    status.getByRole('button', { name: 'Зняти з публікації' }),
  )
  const confirmation = await screen.findByRole('dialog', {
    name: 'Зняти оголошення з OLX',
  })
  expect(olxMocks.remove).not.toHaveBeenCalled()
  await userEvent.click(
    within(confirmation).getByRole('button', { name: 'Зняти з публікації' }),
  )
  expect(await card.findByText('Зняття очікує підтвердження OLX')).toBeVisible()
  expect(olxMocks.remove).toHaveBeenCalledExactlyOnceWith(
    'part-1',
    expect.anything(),
  )
})

it('keeps the linked advert status usable when the OLX category catalogue fails', async () => {
  cabinetMock.snapshot.permissions.add('olx.publications.manage')
  olxMocks.connection.mockResolvedValue(connectedOlx)
  mockOlxPreparation()
  olxMocks.categories.mockRejectedValue(new Error('Catalogue unavailable'))
  const advert = {
    state: 'linked',
    canWrite: true,
    advertId: '123',
    observedStatus: 'new',
  }
  olxMocks.publication.mockResolvedValue(advert)
  olxMocks.refreshPublication.mockResolvedValue({
    ...advert,
    observedStatus: 'active',
  })
  const publication = await openOlxDetails()
  expect(await publication.findByText('На модерації')).toBeVisible()
  expect(publication.getByText('№ 123')).toBeVisible()
  await userEvent.click(
    publication.getByRole('button', { name: 'Оновити статус' }),
  )
  expect(await publication.findByText('Активне')).toBeVisible()
  expect(olxMocks.refreshPublication).toHaveBeenCalledOnce()
})

it('does not expose inline note editing without parts.manage', async () => {
  cabinetMock.snapshot.permissions.delete('parts.manage')
  openPartWithNotes()
  const region = await screen.findByRole('region', { name: 'Нотатки' })
  expect(
    within(region).queryByRole('button', { name: 'Редагувати' }),
  ).toBeNull()
  expect(region).toHaveTextContent('Стара нотатка')
})

it.each([
  { sectionName: 'Секція A01', sectionId: 's1' },
  {
    sectionName: 'Секція A01',
    sectionId: 's1',
    shelfName: 'Полиця Фари',
    shelfId: 'p1',
  },
])(
  'shows the actual section and shelf in the part location',
  async (placement) => {
    cabinetMock.snapshot.permissions.add('inventory.view')
    inventoryMocks.getPartZones.mockResolvedValue([
      {
        ...placement,
        isSystemUnassigned: false,
        warehouseId: 'w1',
        warehouseName: 'Основний склад',
        zoneId: 'z1',
        zoneName: 'Зона A',
        zoneCode: 'A',
        zoneQrCode: 'QR',
      },
    ])
    openPartWithNotes()
    const region = await screen.findByRole('region', {
      name: 'Місце на складі',
    })
    expect(await within(region).findByText('Секція A01')).toBeVisible()
    if ('shelfName' in placement)
      expect(within(region).getByText('Полиця Фари')).toBeVisible()
    expect(region).toHaveTextContent('Основний склад')
    expect(region).toHaveTextContent('Зона A')
  },
)

it('adds a first note and prevents duplicate saves while pending', async () => {
  const user = userEvent.setup()
  const part = openPartWithNotes(null)
  let finish: ((value: unknown) => void) | undefined
  partMocks.update.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  const region = await screen.findByRole('region', { name: 'Нотатки' })
  await user.click(within(region).getByRole('button', { name: 'Редагувати' }))
  await user.type(
    within(region).getByRole('textbox', { name: 'Нотатки' }),
    'Перша нотатка',
  )
  const form = region.querySelector('form')!
  fireEvent.submit(form)
  fireEvent.submit(form)
  expect(partMocks.update).toHaveBeenCalledOnce()
  expect(within(region).getByRole('textbox')).toBeDisabled()
  partMocks.get.mockResolvedValue({ ...part, notes: 'Перша нотатка' })
  await act(async () => {
    finish?.({ ...part, notes: 'Перша нотатка' })
    await Promise.resolve()
  })
  expect(within(region).queryByRole('textbox')).toBeNull()
  expect(region).toHaveTextContent('Перша нотатка')
})

it('accepts a lost note save only when the readback matches it', async () => {
  const user = userEvent.setup()
  const part = openPartWithNotes()
  partMocks.update.mockRejectedValueOnce({
    kind: 'network',
    message: 'offline',
  })
  const region = await screen.findByRole('region', { name: 'Нотатки' })
  await user.click(within(region).getByRole('button', { name: 'Редагувати' }))
  const input = within(region).getByRole('textbox')
  await user.clear(input)
  await user.type(input, 'Збережена нотатка')
  partMocks.get.mockResolvedValue({ ...part, notes: 'Збережена нотатка' })
  await user.click(within(region).getByRole('button', { name: 'Зберегти' }))
  expect(
    await screen.findByText('Збережено', { selector: '.rz-toast__msg' }),
  ).toBeVisible()
  expect(within(region).queryByText('Збережено')).toBeNull()
  expect(within(region).queryByRole('textbox')).toBeNull()
  expect(region).toHaveTextContent('Збережена нотатка')
})

it('rechecks permission before saving inline notes', async () => {
  const user = userEvent.setup()
  openPartWithNotes()
  const region = await screen.findByRole('region', { name: 'Нотатки' })
  await user.click(within(region).getByRole('button', { name: 'Редагувати' }))
  await user.type(within(region).getByRole('textbox'), ' чернетка')
  cabinetMock.snapshot.permissions.delete('parts.manage')
  await user.click(within(region).getByRole('button', { name: 'Зберегти' }))
  expect(await within(region).findByRole('alert')).toBeVisible()
  expect(partMocks.update).not.toHaveBeenCalled()
})

it('shows a location load failure and retries instead of claiming the part is unplaced', async () => {
  const user = userEvent.setup()
  cabinetMock.snapshot.permissions.add('inventory.view')
  inventoryMocks.getPartZones.mockRejectedValueOnce(new Error('offline'))
  openPartWithNotes()
  const region = await screen.findByRole('region', { name: 'Місце на складі' })
  expect(await within(region).findByRole('alert')).toHaveTextContent(
    'Не вдалося завантажити місце на складі.',
  )
  expect(within(region).queryByText('Не розміщена')).toBeNull()
  await user.click(
    within(region).getByRole('button', { name: 'Спробувати ще раз' }),
  )
  expect(await within(region).findByText('Склад А')).toBeVisible()
})

function reservationNavigationRouter() {
  partMocks.get.mockResolvedValue({
    id: 'part-1',
    name: 'Деталь у резерві',
    condition: 'fair',
    status: 'reserved',
    source: 'free',
    quantityTotal: 1,
    quantityAvailable: 0,
    quantityReserved: 1,
    quantitySoldTotal: 0,
    oemCode: null,
    effectiveSalePrice: 100,
    desiredSalePrice: 100,
    photos: [],
    order: null,
    soldOrders: null,
    reservations: [
      {
        orderId: 'order-1042',
        orderNumber: 1042,
        quantity: 1,
        customerName: 'Клієнт резерву',
      },
    ],
    createdByName: 'Олена',
    createdAt: '2026-08-28T12:00:00Z',
  })
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant/parts/:partId',
        element: <PartsScreen definition={partsDefinition as never} />,
      },
      {
        path: '/app/:tenant/orders/:orderId',
        element: <p>Картка замовлення</p>,
      },
    ],
    { initialEntries: ['/app/yard/parts/part-1'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

it.each(['badge', 'space', 'number', 'keyboard'])(
  'opens the reserved order by %s without duplicate navigation',
  async (target) => {
    const user = userEvent.setup()
    const router = reservationNavigationRouter()
    const sales = await screen.findByRole('region', { name: 'Продажі' })
    const row = within(sales)
      .getByRole('rowheader', { name: /1042/ })
      .closest('tr')!
    if (target === 'badge') await user.click(within(row).getByText('Резерв'))
    else if (target === 'space') await user.click(row)
    else if (target === 'number')
      await user.click(within(row).getByRole('link', { name: '№ 1042' }))
    else {
      within(row).getByRole('link', { name: 'Резерв · № 1042' }).focus()
      await user.keyboard('{Enter}')
    }
    expect(router.state.location.pathname).toBe('/app/yard/orders/order-1042')
    await act(async () => {
      await router.navigate(-1)
    })
    expect(router.state.location.pathname).toBe('/app/yard/parts/part-1')
  },
)

it('keeps reservation rows non-navigable without access to orders', async () => {
  cabinetMock.snapshot.permissions.delete('orders.view')
  const user = userEvent.setup()
  const router = reservationNavigationRouter()
  const sales = await screen.findByRole('region', { name: 'Продажі' })
  const row = within(sales)
    .getByRole('rowheader', { name: /1042/ })
    .closest('tr')!
  await user.click(within(row).getByText('Резерв'))
  await user.click(row)
  expect(within(row).queryByRole('link')).not.toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/app/yard/parts/part-1')
})

it.each(['/app/yard/parts', '/app/yard/parts/new'])(
  'opens a standalone part form from %s without rendering its directory',
  async (entry) => {
    partMocks.search.mockResolvedValue({
      items: pickableRows,
      page: 1,
      pageSize: 30,
      total: 2,
      totalPages: 1,
    })
    const router = createMemoryRouter(
      ['/app/:tenant/parts', '/app/:tenant/parts/new'].map((path) => ({
        path,
        element: <PartsScreen definition={partsDefinition as never} />,
      })),
      { initialEntries: [entry] },
    )
    const user = userEvent.setup()
    render(<RouterProvider router={router} />)
    if (!entry.endsWith('/new')) {
      await screen.findByRole('link', { name: 'Фара ліва' })
      await user.click(screen.getByRole('link', { name: 'Додати деталь' }))
    }
    const drawer = await screen.findByRole('region', { name: 'Нова деталь' })
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/app/yard/parts/new')
    expect(partMocks.get).not.toHaveBeenCalled()
    await user.click(within(drawer).getByRole('button', { name: 'Скасувати' }))
    expect(router.state.location.pathname).toBe('/app/yard/parts')
    expect(
      screen.queryByRole('region', { name: 'Нова деталь' }),
    ).not.toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Фара ліва' })).toBeVisible()
    expect(partMocks.create).not.toHaveBeenCalled()
  },
)

it.each(['empty', 'failed', 'loading'] as const)(
  'opens the part page without fetching the directory when its request would be %s',
  async (state) => {
    if (state === 'failed')
      partMocks.search.mockRejectedValueOnce({ kind: 'network' })
    else if (state === 'loading')
      partMocks.search.mockReturnValueOnce(
        new Promise(() => {
          // Keep the background loading while the drawer remains editable.
        }),
      )
    else
      partMocks.search.mockResolvedValueOnce({
        items: [],
        page: 1,
        pageSize: 30,
        total: 0,
        totalPages: 0,
      })
    render(
      <MemoryRouter initialEntries={['/app/yard/parts/new']}>
        <Routes>
          <Route
            path="/app/:tenant/parts/new"
            element={<PartsScreen definition={partsDefinition as never} />}
          />
        </Routes>
      </MemoryRouter>,
    )
    const drawer = await screen.findByRole('region', { name: 'Нова деталь' })
    expect(
      screen.getByRole('heading', { level: 1, name: 'Нова деталь' }),
    ).toBeVisible()
    const name = within(drawer).getByRole('textbox', { name: /^Назва/ })
    fireEvent.change(name, { target: { value: 'Нова фара' } })
    expect(name).toHaveValue('Нова фара')
    expect(partMocks.search).not.toHaveBeenCalled()
    expect(partMocks.create).not.toHaveBeenCalled()
  },
)

it('opens a price-only drawer over the part card, saves and refreshes it without navigating', async () => {
  let detail = {
    id: 'part-1',
    name: 'Фара ліва',
    condition: 'good',
    status: 'available',
    source: 'free',
    quantityTotal: 3,
    quantityAvailable: 3,
    quantityReserved: 0,
    quantitySoldTotal: 0,
    effectiveSalePrice: 100,
    desiredSalePrice: 100,
    photos: [],
    reservations: [],
    soldOrders: [],
    oemCode: 'OEM-1',
    notes: 'Зберегти нотатку',
    unit: 'pcs',
    createdAt: '2026-10-23T10:00:00Z',
  }
  partMocks.get.mockImplementation(() => Promise.resolve(detail))
  partMocks.update.mockImplementation(
    (_id: string, request: UpdatePartRequest) => {
      detail = {
        ...detail,
        desiredSalePrice: request.desiredSalePrice.value!,
        effectiveSalePrice: request.desiredSalePrice.value!,
      }
      return Promise.resolve(detail)
    },
  )
  const router = createMemoryRouter(
    [
      {
        path: '/app/:tenant/parts/:partId',
        element: <PartsScreen definition={partsDefinition as never} />,
      },
    ],
    { initialEntries: ['/app/yard/parts/part-1'] },
  )
  const user = userEvent.setup()
  render(<RouterProvider router={router} />)
  const card = await screen.findByRole('region', { name: 'Ціна продажу' })
  await user.click(within(card).getByRole('button', { name: 'Змінити' }))
  const drawer = screen.getByRole('dialog', { name: 'Ціна продажу' })
  expect(card).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/app/yard/parts/part-1')
  expect(within(drawer).queryByLabelText('Кількість')).toBeNull()
  fireEvent.change(
    within(drawer).getByRole('textbox', { name: 'Ціна продажу' }),
    { target: { value: '150.5' } },
  )
  await user.click(within(drawer).getByRole('button', { name: 'Зберегти' }))
  await vi.waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Ціна продажу' })).toBeNull(),
  )
  expect(partMocks.update).toHaveBeenCalledWith(
    'part-1',
    { desiredSalePrice: { isSet: true, value: 150.5 } },
    expect.anything(),
  )
  expect(router.state.location.pathname).toBe('/app/yard/parts/part-1')
  expect(within(card).getByText('150,5')).toBeVisible()
  expect(detail.notes).toBe('Зберегти нотатку')
})

it.each([
  ['reserved', 100],
  ['reserved', null],
  ['sold', 100],
  ['sold', null],
] as const)(
  'disables the part-card price action for %s (price=%s)',
  async (status, price) => {
    partMocks.get.mockResolvedValue({
      id: 'part-1',
      name: 'Фара ліва',
      condition: 'good',
      source: 'free',
      status,
      quantityTotal: status === 'sold' ? 0 : 1,
      quantityAvailable: 0,
      quantityReserved: status === 'reserved' ? 1 : 0,
      quantitySoldTotal: status === 'sold' ? 1 : 0,
      effectiveSalePrice: price,
      desiredSalePrice: price,
      photos: [],
      reservations: [],
      soldOrders: [],
      unit: 'шт',
      createdAt: '2026-10-23T10:00:00Z',
    })
    renderInLocale('uk', '/app/yard/parts/part-1', '/app/:tenant/parts/:partId')
    const card = await screen.findByRole('region', { name: 'Ціна продажу' })
    const action = within(card).getByRole('button', {
      name: price === null ? 'Вказати ціну' : 'Змінити',
    })
    expect(action).toBeDisabled()
    fireEvent.click(action)
    expect(screen.queryByRole('dialog', { name: 'Ціна продажу' })).toBeNull()
    expect(card).toHaveTextContent(
      status === 'reserved'
        ? 'Запчастина у резерві.'
        : 'Запчастину вже продано.',
    )
  },
)

it.each(['reserved', 'sold'])(
  'disables the asking price on the separate edit page for %s',
  async (status) => {
    partMocks.get.mockResolvedValue({
      id: 'part-1',
      name: 'Фара ліва',
      condition: 'good',
      source: 'free',
      status,
      quantityTotal: status === 'sold' ? 0 : 1,
      quantityAvailable: 0,
      quantityReserved: status === 'reserved' ? 1 : 0,
      quantitySoldTotal: status === 'sold' ? 1 : 0,
      desiredSalePrice: 100,
      photos: [],
      unit: 'шт',
    })
    renderInLocale(
      'uk',
      '/app/yard/parts/part-1/edit',
      '/app/:tenant/parts/:partId/edit',
    )
    const input = await screen.findByRole('textbox', { name: 'Бажана ціна' })
    expect(input).toBeDisabled()
    expect(input).toHaveAccessibleDescription(
      status === 'reserved'
        ? 'Запчастина у резерві. Редагування та зміна ціни недоступні.'
        : 'Запчастину вже продано. Редагування та зміна ціни недоступні.',
    )
  },
)

it.each([0, 1])(
  'shows the parts skeleton while clearing filters from an empty result (reset button %s)',
  async (buttonIndex) => {
    partMocks.search.mockReset().mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 30,
      total: 0,
      totalPages: 0,
    })
    partMocks.facets.mockReset().mockResolvedValue({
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
    const { container } = render(
      <MemoryRouter
        initialEntries={['/app/yard/parts?warehouse=wh-1&zone=zone-1']}
      >
        <Routes>
          <Route
            path="/app/:tenant/parts"
            element={<PartsScreen definition={partsDefinition as never} />}
          />
        </Routes>
      </MemoryRouter>,
    )
    await screen.findByText('Нічого не знайдено')
    const nextPage = {
      items: pickableRows,
      page: 1,
      pageSize: 30,
      total: 2,
      totalPages: 1,
    }
    let resolveSearch!: (value: typeof nextPage) => void
    let resolveFacets!: (value: unknown) => void
    const searchReady = new Promise<typeof nextPage>((resolve) => {
      resolveSearch = resolve
    })
    const facetsReady = new Promise<unknown>((resolve) => {
      resolveFacets = resolve
    })
    partMocks.search.mockReturnValueOnce(searchReady)
    partMocks.facets.mockReturnValueOnce(facetsReady)
    await userEvent
      .setup()
      .click(
        screen.getAllByRole('button', { name: 'Скинути фільтри' })[
          buttonIndex
        ]!,
      )
    expect(
      container.querySelector('[data-loading-layout="parts:list"]'),
    ).toBeVisible()
    expect(screen.queryByText('Тут поки порожньо')).toBeNull()
    expect(screen.queryByText('Нічого не знайдено')).toBeNull()
    await act(async () => {
      resolveSearch(nextPage)
      await searchReady
    })
    expect(
      container.querySelector('[data-loading-layout="parts:list"]'),
    ).toBeVisible()
    await act(async () => {
      resolveFacets({
        statuses: [{ id: 'available', name: 'available', count: 2 }],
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
      await facetsReady
    })
    expect(await screen.findByRole('link', { name: 'Фара ліва' })).toBeVisible()
    expect(
      container.querySelector('[data-loading-layout="parts:list"]'),
    ).toBeNull()
    expect(partMocks.search).toHaveBeenLastCalledWith(
      { page: 1, pageSize: 30 },
      expect.anything(),
    )
  },
)

it.each([
  ['sold', 0, 0, false],
  ['available', 0, 0, false],
  ['reserved', 0, 2, true],
  ['available', 2, 0, true],
] as const)(
  'gates part-card movement by physical stock: %s, available=%s reserved=%s',
  async (status, available, reserved, enabled) => {
    const user = userEvent.setup()
    cabinetMock.snapshot.permissions.add('inventory.view')
    partMocks.get.mockResolvedValue({
      id: 'part-1',
      name: 'Фара ліва',
      condition: 'good',
      source: 'free',
      status,
      quantityTotal: available + reserved,
      quantityAvailable: available,
      quantityReserved: reserved,
      quantitySoldTotal: status === 'sold' ? 1 : 0,
      effectiveSalePrice: 100,
      desiredSalePrice: 100,
      photos: [],
      reservations: [],
      soldOrders: [],
      unit: 'шт',
      createdAt: '2026-10-23T10:00:00Z',
    })
    renderInLocale('uk', '/app/yard/parts/part-1', '/app/:tenant/parts/:partId')
    const card = await screen.findByRole('region', { name: 'Місце на складі' })
    const action = within(card).getByRole('button', { name: 'Перемістити' })
    if (enabled) expect(action).toBeEnabled()
    else {
      expect(action).toBeDisabled()
      expect(action).toHaveAttribute(
        'title',
        'Немає залишку на складі. Розміщення недоступне.',
      )
      fireEvent.click(action)
      expect(
        screen.queryByRole('dialog', { name: 'Розміщення на складі' }),
      ).toBeNull()
    }
    await user.click(screen.getByRole('button', { name: 'Інші дії з деталлю' }))
    const move = screen.getByRole('menuitem', { name: 'Перемістити' })
    if (enabled) expect(move).not.toHaveAttribute('aria-disabled', 'true')
    else expect(move).toHaveAttribute('aria-disabled', 'true')
  },
)

it.each(['removed_by_moderator', 'deleted'])(
  'prepares a replacement draft for %s only after confirmation',
  async (observedStatus) => {
    cabinetMock.snapshot.permissions.add('olx.publications.manage')
    cabinetMock.snapshot.permissions.add('parts.manage')
    olxMocks.connection.mockResolvedValue({
      ...connectedOlx,
      accountId: 'seller-1',
    })
    mockOlxPreparation()
    const saved = {
      partId: 'part-1',
      state: 'draft',
      revision: 'next',
      canWrite: true,
      content: batchContent,
      previousAdvertIds: ['123'],
    }
    olxMocks.publication.mockResolvedValue({
      ...saved,
      previousAdvertIds: [],
      state: observedStatus === 'deleted' ? 'deleted' : 'linked',
      observedStatus,
      canReplace: true,
      advertId: '123',
      revision: 'old',
    })
    olxMocks.saveDraft.mockReset().mockResolvedValue(saved)
    olxMocks.publish.mockClear()
    olxMocks.restore.mockClear()
    const user = userEvent.setup()
    const card = await openOlxDetails()
    await user.click(
      await card.findByRole('button', { name: 'Створити нову чернетку' }),
    )
    const dialog = within(
      await screen.findByRole('dialog', { name: /замість оголошення № 123/ }),
    )
    expect(olxMocks.saveDraft).not.toHaveBeenCalled()
    if (observedStatus === 'removed_by_moderator')
      expect(dialog.getByText(/Модератор OLX видалив/)).toBeVisible()
    await user.click(
      dialog.getByRole('button', { name: 'Створити нову чернетку' }),
    )
    expect(await screen.findByText(/Попередні оголошення.*123/)).toBeVisible()
    expect(olxMocks.saveDraft).toHaveBeenCalledExactlyOnceWith(
      'part-1',
      batchContent,
      'old',
      expect.objectContaining({
        expectedAccountId: 'seller-1',
        replaceAdvertId: '123',
      }),
    )
    expect(olxMocks.publish).not.toHaveBeenCalled()
    expect(olxMocks.restore).not.toHaveBeenCalled()
  },
)

it('keeps replacement adverts out of a batch until explicitly prepared and rechecked', async () => {
  olxMocks.categories.mockResolvedValue([])
  let replaced = false
  olxMocks.publication.mockImplementation((id: string) => {
    const old = id === 'part-1'
    const draft = old && replaced
    return Promise.resolve({
      partId: id,
      state: draft ? 'draft' : old ? 'deleted' : 'linked',
      canWrite: true,
      canReplace: old && !draft,
      revision: draft ? 'new' : 'old',
      advertId: draft ? null : old ? '123' : '456',
      observedStatus: draft ? null : old ? 'deleted' : 'active',
      content: batchContent,
    })
  })
  olxMocks.preview.mockResolvedValue({
    part: { title: 'Фара', status: 'available', photos: [] },
    issues: [],
  })
  olxMocks.saveDraft.mockReset().mockImplementation(() => {
    replaced = true
    return Promise.resolve({ revision: 'new', state: 'draft' })
  })
  olxMocks.startPublicationJob.mockClear()
  const user = await openOlxBulkAction('Опублікувати на майданчику…')
  await screen.findByRole('region', { name: 'Повторна публікація · 1' })
  const button = await screen.findByRole('button', {
    name: 'Створити нову чернетку',
  })
  await waitFor(() => expect(button).toBeEnabled())
  await user.click(button)
  const dialog = within(
    await screen.findByRole('dialog', { name: /замість оголошення № 123/ }),
  )
  await user.click(
    dialog.getByRole('button', { name: 'Створити нову чернетку' }),
  )
  expect(
    await screen.findByRole('button', { name: 'Опублікувати · 1' }),
  ).toBeEnabled()
  expect(olxMocks.saveDraft).toHaveBeenCalledTimes(1)
  expect(olxMocks.startPublicationJob).not.toHaveBeenCalled()
})
