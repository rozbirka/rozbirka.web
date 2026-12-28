import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { LocaleProvider } from '@/i18n'
import { OlxLiveWorkspace } from './OlxLiveWorkspace'
import { createBatchAutofill } from './olx-draft-autofill'
import { emptyOlxContent } from './olx-prepare-content'

const api = vi.hoisted(() => ({
  publication: vi.fn(),
  saveDraft: vi.fn(),
  publish: vi.fn(),
  refreshPublication: vi.fn(),
  remove: vi.fn(),
  city: vi.fn(),
  adverts: vi.fn(),
  advertDetails: vi.fn(),
  importAdvert: vi.fn(),
  localAdverts: vi.fn(),
  setExclusion: vi.fn(),
  preparation: vi.fn(),
  categories: vi.fn(),
  attributes: vi.fn(),
  compatibilityMakes: vi.fn(),
  compatibilityModels: vi.fn(),
  cities: vi.fn(),
  districts: vi.fn(),
  preview: vi.fn(),
}))
vi.mock('@/api/olx-live', () => ({ olxLiveApi: api }))
const account = vi.hoisted(() => ({ connection: vi.fn() }))
vi.mock('@/api/olx', () => ({ olxApi: account }))
const coreParts = vi.hoisted(() => ({
  get: vi.fn(),
  categories: vi.fn(),
  compatibilities: vi.fn(),
}))
vi.mock('@/api/parts', () => ({ partsApi: coreParts }))
const inventory = vi.hoisted(() => ({
  getWarehouses: vi.fn(),
  getZones: vi.fn(),
}))
vi.mock('@/api/inventory', () => ({ inventoryApi: inventory }))
vi.mock('@/components/parts/PartSearchPicker', () => ({
  PartSearchPicker: ({
    onSelect,
  }: {
    onSelect: (v: { id: string; name: string }) => void
  }) => (
    <button onClick={() => onSelect({ id: 'part-1', name: 'Фара' })}>
      Вибрати фару
    </button>
  ),
}))
const part = {
  partId: 'part-1',
  title: 'Передня фара Volkswagen Golf',
  status: 'available',
  price: 1200,
  currency: 'UAH',
  photos: ['https://images.example.test/a.jpg'],
}
const catalogueVehicle = {
  code: 'orn:olxua:vehicleparts:model:7a6abc2c-b7ff-4fa9-93f0-036d681d4460',
  label: 'Volkswagen ID.4',
  make: 'Volkswagen',
}
const compatibilityAttribute = {
  code: 'compatibility_list',
  label: 'Список сумісності',
  required: false,
  numeric: false,
  multiple: false,
  values: [],
}
beforeEach(() => {
  vi.resetAllMocks()
  coreParts.get.mockResolvedValue(null)
  coreParts.categories.mockResolvedValue([])
  coreParts.compatibilities.mockResolvedValue({ items: [] })
  inventory.getWarehouses.mockResolvedValue([])
  inventory.getZones.mockResolvedValue([])
  account.connection.mockResolvedValue({
    available: true,
    connected: true,
    mode: 'oauth',
    accountId: 'seller-1',
    scope: 'v2 read write',
    writesAvailable: true,
  })
  api.publication.mockResolvedValue({
    partId: 'part-1',
    revision: null,
    state: 'draft',
    advertId: null,
    observedStatus: null,
    error: null,
    removeRequested: false,
    content: emptyOlxContent,
    canWrite: true,
  })
  api.adverts.mockResolvedValue({
    items: [
      {
        id: '123',
        title: 'Фара на OLX',
        status: 'new',
        url: 'https://www.olx.ua/d/uk/obyavlenie/test.html',
        price: 1200,
        currency: 'UAH',
      },
    ],
    page: 1,
    hasMore: false,
    checkedAt: '2026-11-18T12:00:00Z',
  })
  api.advertDetails.mockResolvedValue({
    advert: { id: '123', status: 'new', title: 'Фара на OLX' },
    photos: [],
    attributes: [],
  })
  api.localAdverts.mockResolvedValue({ items: [], hasMore: false })
  api.preparation.mockResolvedValue({
    part,
    suggestions: [
      { id: 2544, name: 'Фари', path: 'Запчастини / Фари', photosLimit: 13 },
    ],
  })
  api.categories.mockResolvedValue([
    { id: 2544, name: 'Фари', path: 'Запчастини / Фари', photosLimit: 13 },
  ])
  api.attributes.mockResolvedValue([
    {
      code: 'state',
      label: 'Стан',
      required: true,
      numeric: false,
      multiple: false,
      values: [{ code: 'used', label: 'Вживане' }],
    },
  ])
  api.preview.mockResolvedValue({
    part,
    category: null,
    issues: [{ field: 'category', code: 'category_required' }],
  })
  api.compatibilityMakes.mockResolvedValue(['Tesla', 'Audi', 'Rivian', 'BMW'])
  api.compatibilityModels.mockResolvedValue([catalogueVehicle])
})

it('searches the whole account automatically and excludes the selected part without removing its advert', async () => {
  const checkedAt = '2026-11-23T12:30:00Z'
  const second = {
    id: '456',
    title: 'Бампер на OLX',
    status: 'limited',
    price: 800,
    currency: 'UAH',
    linkedPart: {
      partId: 'part-2',
      partName: 'Бампер задній',
      quantityAvailable: 2,
      oemCode: '5G6807421',
      excluded: false,
    },
  }
  api.adverts.mockImplementation((page: number) =>
    Promise.resolve({
      page,
      checkedAt,
      hasMore: page === 1,
      items:
        page === 1
          ? [{ id: '123', title: 'Фара на OLX', status: 'active' }]
          : [second],
    }),
  )
  api.localAdverts.mockResolvedValue({
    page: 1,
    hasMore: false,
    items: [
      {
        partId: 'draft-1',
        partName: 'Деталь без категорії',
        publicationState: 'draft',
        requiresData: true,
        excluded: false,
        quantityAvailable: 1,
      },
    ],
  })
  api.setExclusion.mockResolvedValue({ partId: 'part-2', excluded: true })

  render(
    <MemoryRouter>
      <OlxLiveWorkspace
        canReadParts
        canEditParts
        accountId="seller-1"
        canWrite
        partsHref="/app/koval/parts"
      />
    </MemoryRouter>,
  )
  await screen.findByText('Деталь без категорії')
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: '5G6807421' },
  })
  expect(api.adverts).toHaveBeenCalledTimes(1)
  const row = await screen.findByRole('row', { name: /Бампер задній/ })
  expect(row).toHaveTextContent('5G6807421')
  expect(within(row).getByText('Обмежене', { exact: true })).toBeVisible()
  expect(within(row).queryByText('Потрібна оплата на OLX')).toBeNull()
  expect(within(row).getByText('2', { exact: true })).toBeVisible()
  fireEvent.click(within(row).getByRole('checkbox'))
  fireEvent.click(
    screen.getByRole('button', { name: 'Виключити з публікації' }),
  )
  const dialog = await screen.findByRole('dialog', {
    name: 'Виключити з публікації',
  })
  const submit = within(dialog).getByRole('button', {
    name: 'Виключити з публікації',
  })
  await waitFor(() => expect(submit).toBeEnabled())
  fireEvent.click(submit)
  await waitFor(() =>
    expect(api.setExclusion).toHaveBeenCalledWith(
      'part-2',
      { expectedAccountId: 'seller-1', excluded: true },
      expect.anything(),
    ),
  )
  expect(api.remove).not.toHaveBeenCalled()
})
it('opens the publication review for selected drafts only, without assigning a category or submitting', async () => {
  const items = [
    { partId: 'one', partName: 'Піввісь RL ID4', publicationState: 'draft' },
    {
      partId: 'two',
      partName: 'Піввісь RR ID4',
      publicationState: 'draft',
      requiresData: true,
    },
    {
      partId: 'excluded',
      partName: 'Стійка',
      publicationState: 'draft',
      excluded: true,
    },
    { partId: 'pending', partName: 'Бампер', publicationState: 'unknown' },
  ]
  api.localAdverts.mockResolvedValue({ items, page: 1, hasMore: false })
  const onJobStarted = vi.fn()
  render(
    <MemoryRouter>
      <OlxLiveWorkspace
        canReadParts
        canEditParts
        accountId="seller-1"
        canWrite
        partsHref="/app/koval/parts"
        onJobStarted={onJobStarted}
      />
    </MemoryRouter>,
  )
  for (const { partName } of items) {
    const row = await screen.findByRole('row', { name: new RegExp(partName) })
    fireEvent.click(within(row).getByRole('checkbox'))
  }
  expect(
    screen.queryByRole('button', { name: /Призначити категорію/ }),
  ).toBeNull()
  fireEvent.click(
    screen.getByRole('button', { name: 'Опублікувати на OLX… (2)' }),
  )
  const dialog = await screen.findByRole('dialog', {
    name: 'Опублікувати на майданчику',
  })
  expect(
    await within(dialog).findByText('Готові 0 · Очікують даних 2'),
  ).toBeVisible()
  expect(api.publication.mock.calls).toEqual([
    ['one', expect.anything()],
    ['two', expect.anything()],
  ])
  expect(api.preview).toHaveBeenCalledTimes(2)
  expect(api.saveDraft).not.toHaveBeenCalled()
  expect(api.publish).not.toHaveBeenCalled()
  expect(onJobStarted).not.toHaveBeenCalled()
})

it('reads real adverts on opening and refreshes only after an explicit action', async () => {
  render(<OlxLiveWorkspace canReadParts={false} />)
  expect(await screen.findByRole('link', { name: '№ 123' })).toHaveAttribute(
    'href',
    'https://www.olx.ua/d/uk/obyavlenie/test.html',
  )
  expect(screen.getByText('На модерації')).toBeInTheDocument()
  expect(api.adverts).toHaveBeenCalledTimes(1)
  expect(api.adverts.mock.calls[0]?.[1]).not.toHaveProperty('refresh')
  fireEvent.click(screen.getByRole('button', { name: 'Оновити оголошення' }))
  await waitFor(() => expect(api.adverts).toHaveBeenCalledTimes(2))
  expect(api.adverts).toHaveBeenLastCalledWith(
    1,
    expect.objectContaining({ refresh: true }),
  )
  expect(api.preparation).not.toHaveBeenCalled()
  expect(
    screen.queryByRole('button', { name: 'Опублікувати' }),
  ).not.toBeInTheDocument()
})

it('loads the selected OLX advert details even when it is not linked to a part', async () => {
  api.advertDetails.mockResolvedValueOnce({
    advert: {
      id: '123',
      status: 'active',
      title: 'Фара на OLX',
      price: 1200,
      currency: 'UAH',
    },
    description: 'Фара з цілими кріпленнями.',
    cityName: 'Львів',
    categoryName: 'Запчастини / Фари',
    photos: ['https://ireland.apollo.olxcdn.com/advert.jpg'],
    attributes: [
      { code: 'state', label: 'state', values: ['used'] },
      { code: 'parts_type', label: 'parts_type', values: ['original'] },
      { code: 'part_number', label: 'part_number', values: ['1EA915684D'] },
      {
        code: 'compatibility_list',
        label: 'Список сумісності',
        values: [
          'Volkswagen ID.4',
          'orn:olxua:vehicleparts:model:7a6abc2c-b7ff-4fa9-93f0-036d681d4460',
          'urn:olxua:vehicleparts:model:example',
        ],
      },
    ],
  })

  render(<OlxLiveWorkspace canReadParts={false} accountId="seller-1" />)
  const advert = await screen.findByRole('button', { name: 'Фара на OLX' })
  expect(api.advertDetails).not.toHaveBeenCalled()
  fireEvent.click(advert)

  const drawer = within(screen.getByRole('dialog'))
  expect(await drawer.findByText('Фара з цілими кріпленнями.')).toBeVisible()
  expect(drawer.getByText('Запчастини / Фари')).toBeVisible()
  expect(drawer.getByText('Львів')).toBeVisible()
  expect(drawer.getByText('Стан деталі')).toBeVisible()
  expect(drawer.getByText('Вживана')).toBeVisible()
  expect(drawer.getByText('Тип запчастини')).toBeVisible()
  expect(drawer.getByText('Оригінал')).toBeVisible()
  expect(drawer.getByText('OEM-код')).toBeVisible()
  expect(drawer.getByText('1EA915684D')).toBeVisible()
  expect(
    drawer.queryByText(/^(state|used|parts_type|original|part_number)$/),
  ).toBeNull()
  expect(drawer.getByText('Сумісні авто')).toBeVisible()
  expect(drawer.getByText('Volkswagen ID.4')).toBeVisible()
  expect(drawer.getByText('Деякі назви моделей недоступні')).toBeVisible()
  expect(
    drawer.queryByText(/[ou]rn:olxua:vehicleparts:/),
  ).not.toBeInTheDocument()
  expect(drawer.getByRole('list', { name: 'Фото з OLX' })).toBeVisible()
  expect(api.advertDetails).toHaveBeenCalledWith(
    '123',
    'seller-1',
    expect.anything(),
  )
  expect(api.advertDetails.mock.calls[0]?.[2]).toHaveProperty(
    'signal',
    expect.any(AbortSignal),
  )
})

it.each(['active', 'unpaid', 'limited'])(
  'imports a %s advert directly from its details',
  async (status) => {
    const advert = { id: '123', title: 'Фара на OLX', status }
    api.adverts.mockResolvedValue({
      items: [advert],
      hasMore: false,
    })
    api.advertDetails.mockResolvedValue({
      advert,
      description: 'Фара з цілими кріпленнями.',
      categoryName: 'Запчастини / Фари',
      photos: ['https://ireland.apollo.olxcdn.com/advert.jpg'],
      attributes: [
        { code: 'state', label: 'Стан', values: ['new'] },
        {
          code: 'compatibility_list',
          label: 'Сумісність',
          values: ['Volkswagen ID.4'],
        },
      ],
    })
    inventory.getWarehouses.mockResolvedValue([
      { id: 'default', isActive: true, isSystemDefault: true },
    ])
    inventory.getZones.mockResolvedValue([
      {
        id: '1',
        warehouseId: 'other',
        warehouseName: 'Інший склад',
        isActive: true,
        isSystemUnassigned: true,
      },
      {
        id: '2',
        warehouseId: 'default',
        warehouseName: 'Основний склад',
        isActive: true,
        isSystemUnassigned: true,
      },
    ])
    api.importAdvert.mockResolvedValue({
      partId: 'imported-part',
      advertId: '123',
      created: true,
    })
    render(
      <MemoryRouter>
        <OlxLiveWorkspace
          canReadParts
          canImport
          accountId="seller-1"
          partsHref="/app/test/parts"
        />
      </MemoryRouter>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Фара на OLX' }))
    const drawer = within(screen.getByRole('dialog'))
    fireEvent.click(drawer.getByRole('button', { name: 'Додати на склад' }))
    expect(api.importAdvert).not.toHaveBeenCalled()
    expect(await drawer.findByText('Фара з цілими кріпленнями.')).toBeVisible()
    expect(drawer.getByText('Фари')).toHaveAttribute(
      'title',
      'Запчастини / Фари',
    )
    expect(drawer.getByText('Нова')).toBeVisible()
    expect(drawer.getByText('Volkswagen ID.4')).toBeVisible()
    expect(drawer.getByRole('heading', { name: 'Склад' })).toBeVisible()
    expect(await drawer.findByText('Основний склад')).toBeVisible()
    expect(drawer.getByText('Без зони')).toBeVisible()
    expect(
      drawer.getByRole('region', { name: 'Фото запчастини' }),
    ).toBeVisible()
    expect(api.advertDetails).toHaveBeenCalledTimes(1)
    expect(
      drawer.getByRole('textbox', { name: 'Кількість на складі' }),
    ).toHaveValue('1')
    fireEvent.click(drawer.getByRole('button', { name: 'Більше' }))
    fireEvent.click(drawer.getByRole('button', { name: 'Додати на склад' }))

    expect(
      await drawer.findByText(
        'Запчастину імпортовано з OLX і додано на склад.',
      ),
    ).toBeVisible()
    expect(
      drawer.getByRole('link', { name: 'Відкрити запчастину' }),
    ).toHaveAttribute('href', '/app/test/parts/imported-part')
    expect(drawer.queryByRole('button', { name: 'Додати на склад' })).toBeNull()
    expect(api.importAdvert).toHaveBeenCalledExactlyOnceWith(
      '123',
      { expectedAccountId: 'seller-1', quantity: 2 },
      expect.anything(),
    )
  },
)

it('does not show import in advert details without import permission', async () => {
  api.adverts.mockResolvedValue({
    items: [{ id: '123', title: 'Фара на OLX', status: 'active' }],
    hasMore: false,
  })
  render(<OlxLiveWorkspace canReadParts accountId="seller-1" />)
  fireEvent.click(await screen.findByRole('button', { name: 'Фара на OLX' }))
  await waitFor(() => expect(api.advertDetails).toHaveBeenCalled())
  expect(screen.queryByRole('button', { name: 'Додати на склад' })).toBeNull()
})

it('loads exact OLX numbers directly, then filters the full account by title and status', async () => {
  const front = {
    id: '88124502',
    title: 'Фара Volkswagen',
    linkedPart: { partId: 'part-1', partName: 'Фара передня ліва' },
    status: 'active',
    price: 1200,
    currency: 'UAH',
  }
  const first = {
    items: [front, { id: '88124519', title: 'Бампер', status: 'unpaid' }],
    page: 1,
    hasMore: true,
    checkedAt: '2026-11-18T12:00:00Z',
  }
  api.adverts.mockImplementation(
    (page: number, options: { advertId?: string } = {}) =>
      Promise.resolve(
        options.advertId
          ? { ...first, items: [front], hasMore: false }
          : page === 1
            ? first
            : {
                ...first,
                items: [{ id: '88124526', title: 'Фара права', status: 'new' }],
                page,
                hasMore: false,
              },
      ),
  )
  render(<OlxLiveWorkspace canReadParts={false} />)

  expect(
    await screen.findByRole('rowheader', { name: /Фара передня ліва/ }),
  ).toBeInTheDocument()
  const search = screen.getByRole('searchbox', { name: 'Пошук оголошень OLX' })

  fireEvent.change(search, { target: { value: 'Оголошення № 8812 4502' } })
  expect(
    await screen.findByRole('rowheader', { name: /Фара передня ліва/ }),
  ).toBeVisible()
  expect(api.adverts).toHaveBeenCalledWith(
    1,
    expect.objectContaining({ advertId: '88124502' }),
  )
  expect(screen.queryByText('Фара права')).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('radio', { name: 'Потребують уваги' }))
  expect(screen.getByText('В акаунті збігів немає')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Далі' })).toBeNull()

  fireEvent.change(search, { target: { value: '' } })
  expect(screen.getByRole('rowheader', { name: /Бампер/ })).toBeVisible()
  expect(screen.queryByText('На модерації')).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('radio', { name: 'Активні' }))
  fireEvent.change(search, { target: { value: 'ПЕРЕДНЯ' } })
  expect(
    await screen.findByRole('rowheader', { name: /Фара передня ліва/ }),
  ).toBeVisible()
  expect(api.adverts).toHaveBeenCalledWith(2, expect.anything())
})

it('accepts an advert number copied from the localised link', async () => {
  render(
    <LocaleProvider locale="en-GB" syncDocumentLang={false}>
      <OlxLiveWorkspace canReadParts={false} />
    </LocaleProvider>,
  )
  await screen.findByRole('link', { name: 'No. 123' })
  fireEvent.change(
    screen.getByRole('searchbox', { name: 'Search OLX adverts' }),
    {
      target: { value: 'No. 123' },
    },
  )
  expect(await screen.findByRole('link', { name: 'No. 123' })).toBeVisible()
  expect(api.adverts).toHaveBeenCalledWith(
    1,
    expect.objectContaining({ advertId: '123' }),
  )
})

function choosePartToPrepare() {
  fireEvent.click(
    screen.getByRole('button', { name: 'Підготувати публікацію' }),
  )
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Вибрати фару',
    }),
  )
}

function savedDraft() {
  api.publication.mockResolvedValue({
    partId: part.partId,
    revision: 'saved',
    state: 'draft',
    canWrite: true,
    content: {
      ...emptyOlxContent,
      categoryId: 2544,
      categoryConfirmed: true,
      attributes: { state: ['used'] },
      cityId: 1,
      contactName: 'Продавець',
      advertiserType: 'business',
      publicDescription: 'Опис запчастини. '.repeat(8),
    },
  })
  api.city.mockResolvedValue({ id: 1, name: 'Київ' })
  api.districts.mockResolvedValue([])
}

it('checks the OLX draft automatically and replaces the result after editing without submitting', async () => {
  savedDraft()
  api.preview.mockResolvedValueOnce({ part, category: null, issues: [] })
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  const description = await screen.findByRole('textbox', {
    name: 'Публічний опис',
  })
  expect(await screen.findByText('Структурна перевірка пройшла')).toBeVisible()
  fireEvent.change(description, {
    target: { value: 'Зміна опису. '.repeat(9) },
  })
  expect(screen.queryByText('Структурна перевірка пройшла')).toBeNull()
  await waitFor(() => expect(api.preview).toHaveBeenCalledTimes(2))
  expect(api.preview.mock.calls[1]?.[1]).toMatchObject({
    publicDescription: 'Зміна опису. '.repeat(9),
  })
  expect(screen.queryByText('Структурна перевірка пройшла')).toBeNull()
  expect(api.saveDraft).not.toHaveBeenCalled()
  expect(api.publish).not.toHaveBeenCalled()
})

it('ignores a delayed successful check after the OLX draft is changed', async () => {
  savedDraft()
  let finish!: (value: unknown) => void
  api.preview.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve
    }),
  )
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  const description = await screen.findByRole('textbox', {
    name: 'Публічний опис',
  })
  await waitFor(() => expect(api.preview).toHaveBeenCalledTimes(1))
  fireEvent.change(description, { target: { value: 'Новий опис. '.repeat(9) } })
  expect(api.preview.mock.calls[0]?.[2]).toMatchObject({
    signal: { aborted: true },
  })
  await waitFor(() => expect(api.preview).toHaveBeenCalledTimes(2))
  await act(async () => {
    finish({ part, category: null, issues: [] })
    await Promise.resolve()
  })
  expect(screen.queryByText('Структурна перевірка пройшла')).toBeNull()
  expect(api.publish).not.toHaveBeenCalled()
})

it('fills an editable OLX description from actual part fields and verified fitment', async () => {
  coreParts.get.mockResolvedValue({
    name: part.title,
    condition: 'good',
    oemCode: '5G1941006',
    notes: 'Внутрішня нотатка складу',
  })
  coreParts.compatibilities.mockResolvedValue({
    items: [
      {
        makeName: 'Volkswagen',
        modelName: 'Golf',
        generationName: 'VII',
        yearFrom: 2013,
        yearTo: 2019,
        verificationStatus: 'Verified',
      },
      { makeName: 'Audi', modelName: 'A3', verificationStatus: 'Unverified' },
    ],
  })
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  const description = await screen.findByRole('textbox', {
    name: 'Публічний опис',
  })
  const fill = screen.getByRole('button', { name: 'Заповнити з картки' })
  expect(coreParts.compatibilities).not.toHaveBeenCalled()
  fireEvent.click(fill)
  await waitFor(() =>
    expect(description).toHaveValue(
      [
        part.title,
        'Стан — Хороший.',
        'OEM 5G1941006',
        '',
        'Підтверджена сумісність',
        'Volkswagen Golf VII (2013 – 2019)',
      ].join('\n'),
    ),
  )
  expect(description).toHaveFocus()
  expect(
    screen.queryByRole('button', { name: 'Заповнити з картки' }),
  ).toBeNull()
  fireEvent.change(description, { target: { value: 'Уточнений опис' } })
  expect(description).toHaveValue('Уточнений опис')
  expect(api.saveDraft).not.toHaveBeenCalled()
  expect(api.publish).not.toHaveBeenCalled()
})

it('keeps a description typed while the part details are loading', async () => {
  let complete!: (value: { items: [] }) => void
  const pending = new Promise<{ items: [] }>((resolve) => {
    complete = resolve
  })
  coreParts.get.mockResolvedValue({ condition: 'good', oemCode: null })
  coreParts.compatibilities.mockReturnValue(pending)
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  const description = await screen.findByRole('textbox', {
    name: 'Публічний опис',
  })
  fireEvent.click(screen.getByRole('button', { name: 'Заповнити з картки' }))
  fireEvent.change(description, { target: { value: 'Ввів власний опис' } })
  await act(() => {
    complete({ items: [] })
    return pending
  })
  expect(description).toHaveValue('Ввів власний опис')
})

it('shows remaining publication fields and moves focus to the matching control', async () => {
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  const checklist = within(
    await screen.findByRole('region', { name: 'Залишилося заповнити' }),
  )
  fireEvent.click(checklist.getByRole('button', { name: 'Оберіть категорію' }))
  expect(screen.getByRole('button', { name: 'Категорія OLX' })).toHaveFocus()
  fireEvent.click(screen.getByRole('button', { name: /^Фари.*Запчастини/ }))

  const condition = await checklist.findByRole('button', {
    name: 'Оберіть стан',
  })
  expect(
    checklist.queryByRole('button', { name: 'Оберіть категорію' }),
  ).toBeNull()
  fireEvent.click(condition)
  const state = screen.getByRole('button', { name: 'Стан' })
  expect(state).toHaveFocus()
  fireEvent.click(state)
  fireEvent.click(await screen.findByRole('option', { name: 'Вживане' }))
  expect(checklist.queryByRole('button', { name: 'Оберіть стан' })).toBeNull()

  fireEvent.click(checklist.getByRole('button', { name: 'Заповніть опис' }))
  const description = screen.getByRole('textbox', { name: 'Публічний опис' })
  expect(description).toHaveFocus()
  fireEvent.change(description, {
    target: { value: 'Вживана оригінальна фара. '.repeat(4) },
  })
  expect(checklist.queryByRole('button', { name: /опис/ })).toBeNull()
  expect(api.preview).not.toHaveBeenCalled()
})

it('replaces saved free-text compatibility with a model from the catalogue', async () => {
  api.publication.mockResolvedValue({
    partId: 'part-1',
    revision: 'draft-1',
    state: 'draft',
    advertId: null,
    canWrite: true,
    content: {
      publicDescription: '',
      categoryId: 2544,
      categoryConfirmed: true,
      attributes: { compatibility_list: ['ID 4'] },
      advertiserType: '',
      contactName: '',
      contactPhone: '',
      cityId: null,
      districtId: null,
    },
  })
  api.attributes.mockResolvedValue([compatibilityAttribute])
  api.saveDraft.mockResolvedValue({ state: 'draft', revision: 'draft-2' })
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()

  const field = await screen.findByRole('button', {
    name: 'Модель та покоління',
  })
  const preview = screen.getByRole('button', { name: 'Перевірити дані' })
  expect(preview).toBeDisabled()
  expect(api.preview).not.toHaveBeenCalled()

  fireEvent.click(field)
  fireEvent.change(await screen.findByRole('searchbox'), {
    target: { value: 'ID.4' },
  })
  fireEvent.click(
    await screen.findByRole('option', { name: catalogueVehicle.label }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }))
  expect(field).toHaveTextContent(catalogueVehicle.label)
  expect(
    screen.getByRole('button', { name: 'Видалити Volkswagen ID.4' }),
  ).toBeVisible()
  expect(preview).toBeEnabled()
  fireEvent.click(preview)
  await waitFor(() =>
    expect(api.preview.mock.calls[0]?.[1]).toMatchObject({
      attributes: { compatibility_list: [catalogueVehicle.code] },
    }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Зберегти чернетку' }))
  await waitFor(() =>
    expect(api.saveDraft.mock.calls[0]?.[1]).toMatchObject({
      attributes: { compatibility_list: [catalogueVehicle.code] },
    }),
  )
})

const anotherVehicle = {
  ...catalogueVehicle,
  label: 'Volkswagen Golf VII',
  code: 'orn:olxua:vehicleparts:model:19e77057-4cd7-4a85-b77f-977486294cc0',
}

const brandAttribute = {
  ...compatibilityAttribute,
  code: 'car_brand',
  label: 'Підходить для авто',
  multiple: true,
  values: [
    { code: 'tesla', label: 'Tesla' },
    { code: 'audi', label: 'Audi' },
  ],
}
const tesla = { ...catalogueVehicle, label: 'Tesla Model Y', make: 'Tesla' }
const audi = { ...anotherVehicle, label: 'Audi A3 Limousine', make: 'Audi' }

it('filters by exact catalogue make and submits only supported category codes', async () => {
  api.publication.mockResolvedValue({
    state: 'draft',
    content: null,
    canWrite: true,
  })
  api.attributes.mockResolvedValue([
    {
      ...brandAttribute,
      values: [
        { code: 'other', label: 'Інша марка' },
        { code: 'bmw', label: 'BMW' },
      ],
    },
    compatibilityAttribute,
  ])
  const rivian = { ...tesla, make: 'Rivian', label: 'Rivian R1S' }
  const bmw = { ...audi, make: 'BMW', label: 'BMW X6 G06' }
  api.compatibilityModels.mockResolvedValue([
    rivian,
    bmw,
    { ...tesla, make: 'Lucid', label: 'Lucid Air' },
    { ...audi, make: 'BMW-ALPINA', label: 'BMW-ALPINA B3' },
  ])
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  const make = await screen.findByRole('button', { name: brandAttribute.label })
  for (const vehicle of [rivian, bmw]) {
    fireEvent.click(make)
    fireEvent.click(await screen.findByRole('option', { name: vehicle.make }))
    fireEvent.click(screen.getByRole('button', { name: 'Модель та покоління' }))
    const list = await screen.findByRole('listbox', {
      name: 'Модель та покоління',
    })
    expect(within(list).getAllByRole('option')).toHaveLength(1)
    expect(api.compatibilityModels).toHaveBeenLastCalledWith(
      { q: vehicle.make },
      expect.anything(),
    )
    fireEvent.click(within(list).getByRole('option', { name: vehicle.label }))
    fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }))
  }
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити дані' }))
  await waitFor(() =>
    expect(api.preview.mock.calls[0]?.[1]).toMatchObject({
      attributes: {
        car_brand: ['other', 'bmw'],
        compatibility_list: [rivian.code, bmw.code],
      },
    }),
  )
})

it('toggles multiple generations without closing the model picker or losing the query', async () => {
  api.publication.mockResolvedValue({
    state: 'draft',
    content: null,
    canWrite: true,
  })
  api.preparation.mockResolvedValue({
    part,
    suggestions: [{ id: 2544, name: 'Фари' }],
  })
  api.attributes.mockResolvedValue([brandAttribute, compatibilityAttribute])
  const second = { ...tesla, label: 'Tesla Model 3', code: anotherVehicle.code }
  api.compatibilityModels.mockResolvedValue([
    tesla,
    second,
    { ...audi, label: 'Audi A4' },
  ])
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  fireEvent.click(
    await screen.findByRole('button', { name: brandAttribute.label }),
  )
  fireEvent.click(await screen.findByRole('option', { name: 'Tesla' }))
  const picker = screen.getByRole('button', { name: 'Модель та покоління' })
  fireEvent.click(picker)
  const search = await screen.findByRole('searchbox')
  fireEvent.change(search, { target: { value: 'Model' } })
  const list = await screen.findByRole('listbox', {
    name: 'Модель та покоління',
  })
  expect(list).toHaveAttribute('aria-multiselectable', 'true')
  expect(within(list).queryByRole('option', { name: 'Audi A4' })).toBeNull()
  const first = within(list).getByRole('option', { name: tesla.label })
  const other = within(list).getByRole('option', { name: second.label })
  fireEvent.click(first)
  fireEvent.click(other)
  expect(first).toHaveAttribute('aria-selected', 'true')
  expect(other).toHaveAttribute('aria-selected', 'true')
  expect(picker).toHaveTextContent('Оберіть зі списку')
  expect(screen.queryByRole('list', { name: 'Модель та покоління' })).toBeNull()
  fireEvent.click(first)
  expect(first).toHaveAttribute('aria-selected', 'false')
  expect(other).toHaveAttribute('aria-selected', 'true')
  fireEvent.click(other)
  expect(list).toBeVisible()
  expect(search).toHaveValue('Model')
  fireEvent.click(first)
  fireEvent.click(other)
  fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }))
  expect(screen.queryByRole('listbox')).toBeNull()
  expect(picker).toHaveFocus()
  expect(picker).toHaveTextContent('Model Y, Model 3')
  fireEvent.click(picker)
  fireEvent.click(await screen.findByRole('option', { name: tesla.label }))
  fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' })
  expect(picker).toHaveTextContent('Model Y, Model 3')
  expect(
    screen.getByRole('button', { name: 'Видалити Tesla Model Y' }),
  ).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити дані' }))
  await waitFor(() =>
    expect(api.preview.mock.calls[0]?.[1]).toMatchObject({
      attributes: {
        car_brand: ['tesla'],
        compatibility_list: [tesla.code, second.code],
      },
    }),
  )
})

it('filters by one brand without losing selected vehicles when switching or closing', async () => {
  api.publication.mockResolvedValue({
    state: 'draft',
    content: null,
    canWrite: true,
  })
  api.preparation.mockResolvedValue({
    part,
    suggestions: [{ id: 2544, name: 'Фари' }],
    suggestedVehicles: [tesla],
  })
  api.attributes.mockResolvedValue([
    brandAttribute,
    { code: 'part_number', label: 'Номер запчастини', values: [] },
    compatibilityAttribute,
  ])
  api.compatibilityModels.mockResolvedValue([audi, tesla])
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  const brand = await screen.findByRole('button', {
    name: brandAttribute.label,
  })
  expect(brand).toHaveTextContent('Tesla')
  const model = screen.getByRole('button', { name: 'Модель та покоління' })
  const vehicleFields = brand.closest('[data-olx-field]')?.parentElement
  expect(vehicleFields).toContainElement(model)
  const selectedVehicles = screen.getByRole('list', {
    name: 'Модель та покоління',
  })
  expect(model.closest('[data-olx-field]')).toContainElement(selectedVehicles)
  expect(brand.closest('[data-olx-field]')).not.toContainElement(
    selectedVehicles,
  )
  expect(selectedVehicles).toHaveTextContent(tesla.label)
  expect(vehicleFields).not.toContainElement(
    screen.getByRole('textbox', { name: 'OEM-код' }),
  )
  fireEvent.click(model)
  fireEvent.change(await screen.findByRole('searchbox'), {
    target: { value: 'mo' },
  })
  expect(await screen.findByRole('option', { name: tesla.label })).toBeVisible()
  expect(api.compatibilityModels).toHaveBeenCalledWith(
    { q: 'Tesla mo' },
    expect.anything(),
  )
  expect(screen.queryByRole('option', { name: audi.label })).toBeNull()
  fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' })
  fireEvent.click(brand)
  fireEvent.click(await screen.findByRole('option', { name: 'Audi' }))
  expect(brand).toHaveTextContent('Audi')
  expect(brand).not.toHaveTextContent('Tesla')
  expect(within(selectedVehicles).getByText(tesla.label)).toBeVisible()
  expect(screen.queryByRole('button', { name: 'За OEM-кодом' })).toBeNull()
  const add = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Модель та покоління' }))
  add()
  fireEvent.keyDown(await screen.findByRole('searchbox'), { key: 'Escape' })
  expect(within(selectedVehicles).getByText(tesla.label)).toBeVisible()
  add()
  const match = await screen.findByRole('option', { name: audi.label })
  expect(screen.queryByRole('option', { name: tesla.label })).toBeNull()
  fireEvent.click(match)
  fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }))
  fireEvent.click(brand)
  fireEvent.click(await screen.findByRole('option', { name: '—' }))
  expect(within(selectedVehicles).getByText(tesla.label)).toBeVisible()
  expect(within(selectedVehicles).getByText(audi.label)).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити дані' }))
  await waitFor(() =>
    expect(api.preview.mock.calls[0]?.[1]).toMatchObject({
      attributes: {
        car_brand: ['tesla', 'audi'],
        compatibility_list: [tesla.code, audi.code],
      },
    }),
  )
  fireEvent.click(
    screen.getByRole('button', { name: 'Видалити Tesla Model Y' }),
  )
  expect(
    screen.getByRole('button', { name: 'Видалити Audi A3 Limousine' }),
  ).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити дані' }))
  await waitFor(() =>
    expect(api.preview.mock.calls[1]?.[1]).toMatchObject({
      attributes: { car_brand: ['audi'], compatibility_list: [audi.code] },
    }),
  )
})

it('retains multiple makes on batch autofill and when reopening a draft', async () => {
  const attributes = {
    car_brand: ['audi', 'tesla'],
    compatibility_list: [audi.code, tesla.code],
  }
  api.preparation.mockResolvedValue({
    part,
    suggestions: [],
    suggestedVehicles: [audi, tesla],
  })
  api.attributes.mockResolvedValue([brandAttribute, compatibilityAttribute])
  const fill = createBatchAutofill(new AbortController().signal, 'uk')
  const draft = {
    ...emptyOlxContent,
    categoryId: 2544,
    publicDescription: 'Опис',
  }
  expect((await fill('a', draft)).attributes).toEqual(attributes)
  api.publication.mockResolvedValue({
    state: 'draft',
    content: { ...draft, attributes },
    canWrite: true,
  })
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  expect(
    await screen.findByRole('button', { name: 'Видалити Tesla Model Y' }),
  ).toBeVisible()
  expect(
    screen.getByRole('button', { name: 'Видалити Audi A3 Limousine' }),
  ).toBeVisible()
  expect(
    screen.getByRole('button', { name: 'Модель та покоління' }),
  ).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Перевірити дані' })).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: 'Очистити список' }))
  expect(screen.queryByRole('list', { name: 'Модель та покоління' })).toBeNull()
  expect(
    screen.getByRole('button', { name: 'Модель та покоління' }),
  ).toHaveTextContent('Оберіть зі списку')
})

it('limits batch autofill to one brand already chosen for the draft', async () => {
  api.preparation.mockResolvedValue({
    part,
    suggestions: [],
    suggestedVehicles: [audi, tesla],
  })
  api.attributes.mockResolvedValue([brandAttribute, compatibilityAttribute])
  const fill = createBatchAutofill(new AbortController().signal, 'uk')
  const draft = {
    ...emptyOlxContent,
    categoryId: 2544,
    publicDescription: 'Опис',
    attributes: { car_brand: ['tesla'] },
  }
  expect((await fill('a', draft)).attributes).toEqual({
    car_brand: ['tesla'],
    compatibility_list: [tesla.code],
  })
})

it('fills all supported vehicles in batch drafts and respects an explicit clear', async () => {
  api.preparation.mockResolvedValue({
    part,
    suggestions: [],
    suggestedVehicles: [catalogueVehicle, anotherVehicle],
  })
  api.attributes.mockResolvedValue([compatibilityAttribute])
  const fill = createBatchAutofill(new AbortController().signal, 'uk')
  const draft = {
    ...emptyOlxContent,
    categoryId: 2544,
    publicDescription: 'Опис',
  }
  expect((await fill('a', draft)).attributes).toEqual({
    compatibility_list: [catalogueVehicle.code, anotherVehicle.code],
  })
  const cleared = { ...draft, attributes: { compatibility_list: [] } }
  expect(await fill('b', cleared)).toEqual(cleared)
  expect(api.preparation).toHaveBeenCalledTimes(1)
})

it('lists all suggested models, removes one and adds it back by model name', async () => {
  api.publication.mockResolvedValue({
    state: 'draft',
    content: null,
    canWrite: true,
  })
  api.preparation.mockResolvedValue({
    part,
    suggestions: [{ id: 2544, name: 'Фари' }],
    suggestedVehicles: [catalogueVehicle, anotherVehicle],
  })
  api.attributes.mockResolvedValue([compatibilityAttribute])
  api.compatibilityModels.mockResolvedValue([anotherVehicle])
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  fireEvent.click(
    await screen.findByRole('button', { name: 'Видалити Volkswagen Golf VII' }),
  )
  expect(screen.queryByText(anotherVehicle.label)).toBeNull()
  expect(
    screen.getByRole('button', { name: 'Видалити Volkswagen ID.4' }),
  ).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Модель та покоління' }))
  fireEvent.change(await screen.findByRole('searchbox'), {
    target: { value: 'Golf VII' },
  })
  fireEvent.click(
    await screen.findByRole('option', { name: anotherVehicle.label }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }))
  expect(api.compatibilityModels).toHaveBeenCalledWith(
    { q: 'Golf VII' },
    expect.anything(),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити дані' }))
  await waitFor(() =>
    expect(api.preview.mock.calls[0]?.[1]).toMatchObject({
      attributes: {
        compatibility_list: [catalogueVehicle.code, anotherVehicle.code],
      },
    }),
  )
})

it('fills a fresh drawer like the part OLX page and keeps its defaults editable', async () => {
  api.publication.mockResolvedValue({
    state: 'draft',
    content: null,
    canWrite: true,
  })
  coreParts.get.mockResolvedValue({
    name: part.title,
    categoryId: 'headlights',
    condition: 'good',
  })
  coreParts.categories.mockResolvedValue([
    { id: 'headlights', isLeaf: true, olxCategoryId: 2544 },
  ])
  api.preparation.mockResolvedValue({
    part,
    suggestions: [],
    suggestedVehicle: catalogueVehicle,
    suggestedAdvertiserType: 'business',
    listingSettings: {
      contactName: 'Спільний контакт',
      contactPhone: '+380000000000',
      cityId: 1,
    },
  })
  api.city.mockResolvedValue({
    id: 1,
    name: 'Львів',
    region: 'Львівська область',
  })
  api.districts.mockResolvedValue([])
  api.attributes.mockResolvedValue([
    {
      ...compatibilityAttribute,
      code: 'state',
      label: 'Стан',
      values: [{ code: 'used', label: 'Вживане' }],
    },
    compatibilityAttribute,
    {
      ...compatibilityAttribute,
      code: 'car_brand',
      label: 'Підходить для авто',
      values: [{ code: 'volkswagen', label: 'Volkswagen' }],
    },
  ])
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()

  const field = await screen.findByRole('button', {
    name: 'Модель та покоління',
  })
  expect(
    screen.getByRole('button', { name: 'Видалити Volkswagen ID.4' }),
  ).toBeVisible()
  expect(
    screen.getByRole('button', { name: 'Підходить для авто' }),
  ).toHaveTextContent('Volkswagen')
  expect(api.preparation.mock.calls[0]?.[1]).toMatchObject({
    includeSellerType: true,
  })
  expect(api.compatibilityModels).not.toHaveBeenCalled()
  expect(
    screen.getByRole('button', { name: 'Категорія OLX' }),
  ).toHaveTextContent('Фари')
  expect(screen.getByRole('button', { name: 'Стан' })).toHaveTextContent(
    'Вживане',
  )
  expect(
    screen.getByRole('button', { name: 'Тип продавця' }),
  ).toHaveTextContent('Бізнес')
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Місто OLX' })).toHaveTextContent(
      'Львів',
    ),
  )
  expect(screen.getByRole('button', { name: 'Місто OLX' })).toBeEnabled()
  const contact = screen.getByRole('textbox', { name: 'Ім’я контактної особи' })
  expect(contact).toHaveValue('Спільний контакт')
  expect(contact).not.toHaveAttribute('readonly')
  fireEvent.change(contact, { target: { value: 'Інший контакт' } })
  const description = screen.getByRole('textbox', { name: 'Публічний опис' })
  expect(description).toHaveValue(`${part.title}\nСтан — Хороший.`)
  fireEvent.change(description, { target: { value: 'Уточнений опис' } })

  expect(field).toBeEnabled()
  fireEvent.click(
    screen.getByRole('button', { name: 'Видалити Volkswagen ID.4' }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити дані' }))
  await waitFor(() =>
    expect(api.preview.mock.calls[0]?.[1]).toMatchObject({
      categoryId: 2544,
      advertiserType: 'business',
      useDraftSellerDetails: true,
      contactName: 'Інший контакт',
      publicDescription: 'Уточнений опис',
      attributes: { compatibility_list: [] },
    }),
  )
})

it('prepares a Core part, requires an explicit category choice and shows server preview issues', async () => {
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  choosePartToPrepare()
  expect(await screen.findByText(part.title)).toBeInTheDocument()
  expect(api.attributes).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: /^Фари.*Запчастини/ }))
  expect(
    await screen.findByRole('button', { name: /^Стан$/ }),
  ).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити дані' }))
  await waitFor(() => expect(api.preview).toHaveBeenCalled())
  expect(api.preview.mock.calls[0]?.[1]).toMatchObject({
    categoryId: 2544,
    categoryConfirmed: true,
    publicDescription: '',
    attributes: {},
  })
  expect(await screen.findByText('Оберіть категорію OLX.')).toBeInTheDocument()
  expect(screen.getByText(/Збережіть чернетку/)).toBeInTheDocument()
})
it('shows a retryable error and never treats a failed read as an empty seller account', async () => {
  api.adverts.mockRejectedValueOnce(new Error('network'))
  render(<OlxLiveWorkspace canReadParts={false} />)
  expect(
    await screen.findByText('Не вдалося завантажити оголошення'),
  ).toBeInTheDocument()
  expect(screen.queryByText('Оголошень поки немає')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Спробувати ще раз' }))
  expect(await screen.findByRole('link', { name: '№ 123' })).toBeInTheDocument()
})

it('retries failed attributes without clearing the selected category or entered description', async () => {
  api.attributes.mockRejectedValueOnce(new Error('network'))
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  fireEvent.click(
    await screen.findByRole('button', { name: /^Фари.*Запчастини/ }),
  )
  await screen.findByText(/Не вдалося завантажити характеристики/)
  fireEvent.change(screen.getByLabelText(/Публічний опис/), {
    target: { value: 'Збережений опис' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Спробувати ще раз' }))
  expect(
    await screen.findByRole('button', { name: /^Стан$/ }),
  ).toBeInTheDocument()
  expect(screen.getByLabelText(/Публічний опис/)).toHaveValue('Збережений опис')
  expect(api.attributes).toHaveBeenCalledTimes(2)
})

it('preserves every value of a free-text multi-value attribute', async () => {
  api.attributes.mockResolvedValue([
    {
      code: 'part_num',
      label: 'Оригінальні номери',
      required: false,
      numeric: false,
      multiple: true,
      values: [],
    },
  ])
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  fireEvent.click(
    await screen.findByRole('button', { name: /^Фари.*Запчастини/ }),
  )
  const field = await screen.findByLabelText('Оригінальні номери')
  expect(field.tagName).toBe('TEXTAREA')
  fireEvent.change(field, { target: { value: 'ABC123\nDEF456' } })
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити дані' }))
  await waitFor(() => expect(api.preview).toHaveBeenCalled())
  expect(api.preview.mock.calls[0]?.[1]).toMatchObject({
    attributes: { part_num: ['ABC123', 'DEF456'] },
  })
})

it('confirms a real publish, saves one revision and keeps moderation withdrawal pending until confirmed', async () => {
  api.preview.mockResolvedValue({
    part,
    category: {
      id: 2544,
      name: 'Фари',
      path: 'Запчастини / Фари',
      photosLimit: 13,
    },
    issues: [],
  })
  const saved = {
    partId: 'part-1',
    revision: 'draft-revision',
    state: 'draft',
    advertId: null,
    observedStatus: null,
    error: null,
    removeRequested: false,
    content: null,
    canWrite: true,
  }
  api.saveDraft.mockResolvedValue(saved)
  api.publish.mockResolvedValue({
    ...saved,
    revision: 'created-revision',
    state: 'linked',
    advertId: '999',
    observedStatus: 'new',
  })
  api.remove.mockResolvedValue({
    ...saved,
    revision: 'pending-revision',
    state: 'remove_pending',
    advertId: '999',
    observedStatus: 'new',
    removeRequested: true,
  })
  api.refreshPublication.mockResolvedValue({
    ...saved,
    revision: 'removed-revision',
    state: 'removed',
    advertId: '999',
    observedStatus: 'removed_by_user',
    removeRequested: true,
  })
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  fireEvent.click(
    await screen.findByRole('button', { name: /^Фари.*Запчастини/ }),
  )
  await screen.findByRole('button', { name: /^Стан$/ })
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити дані' }))
  await screen.findByText('Структурна перевірка пройшла')
  fireEvent.click(screen.getByRole('button', { name: 'Опублікувати на OLX' }))
  expect(api.publish).not.toHaveBeenCalled()
  const dialog = screen.getByRole('dialog')
  expect(dialog).toHaveTextContent(part.title)
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Опублікувати на OLX' }),
  )
  await waitFor(() =>
    expect(api.publish).toHaveBeenCalledWith(
      'part-1',
      'draft-revision',
      expect.anything(),
    ),
  )
  fireEvent.keyDown(
    await screen.findByRole('button', { name: 'Інші дії з оголошенням OLX' }),
    { key: 'Enter' },
  )
  fireEvent.click(
    await screen.findByRole('menuitem', { name: 'Зняти з публікації' }),
  )
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Зняти з публікації',
    }),
  )
  expect(
    await screen.findByText('Зняття очікує підтвердження OLX'),
  ).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Оновити статус' }))
  expect(await screen.findByText('Знято з публікації')).toBeInTheDocument()
  expect(api.publish).toHaveBeenCalledTimes(1)
})

it('shows the provider reason against the affected fields and clears only the field edited', async () => {
  api.preview.mockResolvedValue({ part, category: null, issues: [] })
  const saved = {
    partId: 'part-1',
    revision: 'draft-revision',
    state: 'draft',
    advertId: null,
    error: null,
    canWrite: true,
  }
  api.saveDraft.mockResolvedValue(saved)
  api.publish.mockResolvedValue({
    ...saved,
    state: 'rejected',
    error: 'OLX_WRITE_REJECTED',
    errorFields: [
      'attributes.state:invalid',
      'description:contact_links',
      'images:image_unavailable',
      'advert:free_limit',
    ],
  })

  render(<OlxLiveWorkspace canReadParts canEditParts canSeeDiagnostics />)
  choosePartToPrepare()
  fireEvent.click(
    await screen.findByRole('button', { name: /^Фари.*Запчастини/ }),
  )
  const state = await screen.findByRole('button', { name: /^Стан$/ })
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити дані' }))
  await screen.findByText('Структурна перевірка пройшла')
  fireEvent.click(screen.getByRole('button', { name: 'Опублікувати на OLX' }))
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Опублікувати на OLX',
    }),
  )

  const description = await waitFor(() => {
    const field = screen.getByRole('textbox', { name: 'Публічний опис' })
    expect(field).toHaveAttribute('aria-invalid', 'true')
    return field
  })
  expect(description).toHaveAccessibleDescription(/посилання й адреси/)
  expect(state).toHaveAccessibleDescription(/OLX не прийняв це значення/)
  expect(screen.getByText(/OLX не зміг завантажити фото/)).toBeVisible()
  expect(
    screen.getByText(/Вичерпано ліміт безкоштовних оголошень OLX/),
  ).toBeVisible()

  fireEvent.change(description, { target: { value: 'Виправлений опис.' } })
  expect(description).not.toHaveAttribute('aria-invalid')
  expect(state).toHaveAttribute('aria-invalid', 'true')
  expect(api.publish).toHaveBeenCalledTimes(1)
})

it('recovers a lost publish response by reading saved state without sending another create', async () => {
  api.preview.mockResolvedValue({
    part,
    category: {
      id: 2544,
      name: 'Фари',
      path: 'Запчастини / Фари',
      photosLimit: 13,
    },
    issues: [],
  })
  api.saveDraft.mockResolvedValue({
    partId: 'part-1',
    revision: 'saved-revision',
    state: 'draft',
    canWrite: true,
  })
  api.publish.mockRejectedValueOnce(new Error('lost response'))
  api.publication
    .mockResolvedValueOnce({
      partId: 'part-1',
      revision: null,
      state: 'draft',
      canWrite: true,
      content: null,
    })
    .mockResolvedValueOnce({
      partId: 'part-1',
      revision: 'created-revision',
      state: 'linked',
      canWrite: true,
      advertId: '999',
      observedStatus: 'new',
    })
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  await screen.findByRole('button', { name: /^Стан$/ })
  expect(
    screen.getByRole('button', { name: 'Категорія OLX' }),
  ).toHaveTextContent('Фари')
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити дані' }))
  await screen.findByText('Структурна перевірка пройшла')
  fireEvent.click(screen.getByRole('button', { name: 'Опублікувати на OLX' }))
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Опублікувати на OLX',
    }),
  )
  expect(
    await screen.findByText('На модерації', {
      exact: true,
      selector: '[role="status"] span',
    }),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Оновити статус' })).toBeEnabled()
  expect(api.publish).toHaveBeenCalledTimes(1)
  expect(api.publication).toHaveBeenCalledTimes(2)
})

it('edits the linked advert with the same revision without creating another advert', async () => {
  const content = {
    publicDescription: 'a'.repeat(80),
    categoryId: 2544,
    categoryConfirmed: true,
    attributes: { state: ['used'] },
    advertiserType: 'business',
    contactName: 'Existing seller',
    contactPhone: '',
    cityId: 1,
    districtId: null,
  }
  const linked = {
    partId: 'part-1',
    revision: 'linked-revision',
    state: 'linked',
    advertId: '123',
    observedStatus: 'limited',
    error: null,
    removeRequested: false,
    content,
    canWrite: true,
  }
  api.publication.mockResolvedValue(linked)
  api.city.mockResolvedValue({ id: 1, name: 'Київ', region: 'Київ' })
  api.districts.mockResolvedValue([])
  api.saveDraft.mockResolvedValue({
    ...linked,
    state: 'update_pending',
    revision: 'new-revision',
    content: {
      ...content,
      contactName: 'Новий продавець',
      publicDescription: 'b'.repeat(80),
    },
  })
  render(<OlxLiveWorkspace canReadParts canEditParts />)
  choosePartToPrepare()
  fireEvent.click(
    await screen.findByRole('button', { name: 'Редагувати оголошення' }),
  )
  const description = await screen.findByLabelText(/Публічний опис/)
  expect(description).toBeEnabled()
  expect(
    await screen.findByRole('button', { name: 'Категорія OLX' }),
  ).toBeEnabled()
  expect(await screen.findByRole('button', { name: 'Стан' })).toBeEnabled()
  fireEvent.change(screen.getByLabelText(/Ім’я контактної особи/), {
    target: { value: 'Новий продавець' },
  })
  fireEvent.change(description, { target: { value: 'b'.repeat(80) } })
  fireEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }))
  await waitFor(() =>
    expect(api.saveDraft).toHaveBeenCalledWith(
      'part-1',
      {
        ...content,
        contactName: 'Новий продавець',
        publicDescription: 'b'.repeat(80),
      },
      'linked-revision',
      expect.anything(),
    ),
  )
  expect(
    await screen.findByText('Зміни збережено й передано на оновлення OLX.'),
  ).toBeInTheDocument()
  expect(api.publish).not.toHaveBeenCalled()
  expect(
    screen.queryByRole('button', { name: 'Опублікувати в OLX' }),
  ).not.toBeInTheDocument()
})

it('switches from a moderator-removed advert to its new draft without a stale selection', async () => {
  api.city.mockResolvedValue({ id: 1, name: 'Київ' })
  api.districts.mockResolvedValue([])
  const status = 'removed_by_moderator'
  const advert = {
    id: '123',
    title: 'Фара на OLX',
    status,
    linkedPart: { partId: 'part-1', partName: 'Фара', quantityAvailable: 1 },
  }
  api.adverts.mockResolvedValue({
    items: [advert],
    hasMore: false,
    checkedAt: '2026-12-10T12:00:00Z',
  })
  api.advertDetails.mockResolvedValue({ advert, photos: [], attributes: [] })
  const content = {
    publicDescription: 'Опис до повторної публікації',
    advertiserType: 'business',
    categoryId: 2544,
    categoryConfirmed: true,
    contactName: 'Продавець',
    contactPhone: '',
    cityId: 1,
    attributes: { state: ['used'] },
  }
  const draft = {
    partId: 'part-1',
    canWrite: true,
    revision: 'next',
    content,
    state: 'draft',
    previousAdvertIds: ['123'],
  }
  api.publication.mockResolvedValue({
    ...draft,
    previousAdvertIds: [],
    revision: 'old',
    state: 'linked',
    canReplace: true,
    observedStatus: status,
    advertId: '123',
  })
  api.saveDraft.mockImplementation(() => {
    api.publication.mockResolvedValue(draft)
    return Promise.resolve(draft)
  })
  render(
    <OlxLiveWorkspace
      canReadParts
      canEditParts
      canSeeDiagnostics
      accountId="seller-1"
    />,
  )
  fireEvent.click(await screen.findByRole('button', { name: /^Фара$/ }))
  fireEvent.click(
    await screen.findByRole('button', { name: 'Створити нову чернетку' }),
  )
  const dialog = within(
    await screen.findByRole('dialog', { name: /замість оголошення № 123/ }),
  )
  fireEvent.click(
    dialog.getByRole('button', { name: 'Створити нову чернетку' }),
  )
  expect(
    await screen.findByDisplayValue(content.publicDescription),
  ).toBeVisible()
  expect(api.publish).not.toHaveBeenCalled()
})
