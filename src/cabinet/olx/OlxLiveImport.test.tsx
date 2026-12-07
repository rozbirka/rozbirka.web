import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OlxLiveWorkspace } from './OlxLiveWorkspace'

const mocks = vi.hoisted(() => ({
  adverts: vi.fn(),
  advertDetails: vi.fn(),
  importAdvert: vi.fn(),
  startImportJob: vi.fn(),
}))
vi.mock('@/api/olx-live', () => ({
  olxLiveApi: {
    adverts: mocks.adverts,
    advertDetails: mocks.advertDetails,
    importAdvert: mocks.importAdvert,
    startImportJob: mocks.startImportJob,
  },
}))
vi.mock('@/api/inventory', () => ({
  inventoryApi: {
    getWarehouses: () => Promise.resolve([]),
    getZones: () => Promise.resolve([]),
  },
}))

const advert = {
  id: '941436892',
  title: 'Тестова задня піввісь',
  status: 'active',
  price: 125,
  currency: 'UAH',
}

function show(onImportStarted = vi.fn(), currency?: string) {
  return render(
    <MemoryRouter>
      <OlxLiveWorkspace
        {...(currency ? { currency } : {})}
        accountId="seller-42"
        canReadParts
        canImport
        bulkImport={{
          queueHref: '/app/test/olx/queue?view=import',
          onStarted: onImportStarted,
        }}
      />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.adverts.mockResolvedValue({
    items: [advert],
    page: 1,
    hasMore: false,
    checkedAt: '2026-11-28T13:00:00Z',
  })
  mocks.advertDetails.mockResolvedValue({
    advert,
    description: 'Дані для картки запчастини',
    photos: [],
    attributes: [],
  })
})

describe('bulk OLX import', () => {
  it.each(['single', 'bulk'] as const)(
    'shows part and stock data while the %s preview loads',
    async (mode) => {
      mocks.advertDetails.mockReturnValue(new Promise(() => undefined))
      show()

      if (mode === 'single') {
        fireEvent.click(
          await screen.findByRole('button', { name: advert.title }),
        )
      } else {
        fireEvent.click(
          await screen.findByRole('checkbox', {
            name: /Тестова задня піввісь/,
          }),
        )
        fireEvent.click(
          screen.getByRole('button', { name: 'Імпортувати вибрані' }),
        )
      }

      const drawer = within(screen.getByRole('dialog'))
      expect(drawer.getByText('Завантажуємо дані оголошення')).toHaveAttribute(
        'role',
        'status',
      )
      expect(drawer.getByText('Категорія')).toBeVisible()
      expect(drawer.getByText('Стан деталі')).toBeVisible()
      expect(drawer.getByText('Сумісні авто')).toBeVisible()
      expect(drawer.getByText('Склад призначення')).toBeVisible()
      expect(
        drawer.queryByText(/^(Місто|Контактна особа|Створено)$/),
      ).not.toBeInTheDocument()
      const add = drawer.getByRole('button', { name: 'Додати на склад' })
      if (mode === 'single') expect(add).toBeDisabled()
      else expect(add).toBeEnabled()
    },
  )

  it('imports one advert from its drawer in a single step', async () => {
    mocks.importAdvert.mockResolvedValue({
      partId: 'imported-part',
      advertId: advert.id,
      created: true,
    })
    show()
    fireEvent.click(await screen.findByRole('button', { name: advert.title }))
    const drawer = within(screen.getByRole('dialog', { name: advert.title }))
    expect(await drawer.findByText('Дані для картки запчастини')).toBeVisible()
    expect(drawer.getByText('Імпорт з OLX')).toBeVisible()
    expect(drawer.getByRole('heading', { name: 'Склад' })).toBeVisible()
    fireEvent.click(drawer.getByRole('button', { name: 'Більше' }))
    fireEvent.click(drawer.getByRole('button', { name: 'Додати на склад' }))

    expect(
      await drawer.findByText(
        'Запчастину імпортовано з OLX і додано на склад.',
      ),
    ).toBeVisible()
    expect(mocks.importAdvert).toHaveBeenCalledExactlyOnceWith(
      advert.id,
      { expectedAccountId: 'seller-42', quantity: 2 },
      expect.anything(),
    )
    expect(mocks.startImportJob).not.toHaveBeenCalled()
  })

  it('lists many adverts compactly with a total and flags another currency', async () => {
    const foreign = {
      ...advert,
      id: '941436893',
      title: 'Двері з іншою валютою',
      currency: 'PLN',
    }
    mocks.adverts.mockResolvedValue({
      items: [advert, foreign],
      hasMore: false,
    })
    show(vi.fn(), 'UAH')
    fireEvent.click(
      await screen.findByRole('checkbox', { name: /Тестова задня піввісь/ }),
    )
    fireEvent.click(
      screen.getByRole('checkbox', { name: /Двері з іншою валютою/ }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Імпортувати вибрані' }))
    const dialog = within(
      screen.getByRole('dialog', { name: 'Масовий імпорт з OLX' }),
    )
    expect(dialog.getByText('2 оголошення')).toBeVisible()
    expect(dialog.getByText('№ 941436893')).toBeVisible()
    expect(dialog.getByText('Ціну не перенесемо')).toBeVisible()
    const total = () =>
      screen.getByText(/Кількість для імпорту/).querySelector('.rz-mono')
    expect(total()).toHaveTextContent('2')
    fireEvent.click(dialog.getAllByRole('button', { name: 'Більше' })[0]!)
    expect(total()).toHaveTextContent('3')
  })

  it('retains selected adverts across server pages', async () => {
    const second = {
      ...advert,
      id: '941436893',
      title: 'Фара з другої сторінки',
    }
    mocks.adverts.mockImplementation((page: number) =>
      Promise.resolve({
        items: page === 1 ? [advert] : [second],
        hasMore: page === 1,
        checkedAt: '2026-11-28T13:00:00Z',
      }),
    )
    show()
    fireEvent.click(
      await screen.findByRole('checkbox', { name: /Тестова задня піввісь/ }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Далі' }))
    fireEvent.click(
      await screen.findByRole('checkbox', { name: /Фара з другої сторінки/ }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Імпортувати вибрані' }))
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByText(advert.title)).toBeVisible()
    expect(dialog.getByText(second.title)).toBeVisible()
    expect(await dialog.findByText('Дані для картки запчастини')).toBeVisible()
    expect(mocks.startImportJob).not.toHaveBeenCalled()
  })

  it('confirms the selected adverts together and reuses the operation after a lost response', async () => {
    const second = {
      ...advert,
      id: '941436893',
      title: 'Фара для імпорту',
      status: 'unpaid',
    }
    const linked = {
      ...advert,
      id: '941436894',
      title: 'Вже є на складі',
      linkedPart: { partId: 'linked-part' },
    }
    const inactive = {
      ...advert,
      id: '941436895',
      title: 'Зняте оголошення',
      status: 'removed',
    }
    mocks.adverts.mockResolvedValue({
      items: [advert, second, linked, inactive],
      hasMore: false,
    })
    mocks.startImportJob
      .mockRejectedValueOnce(new Error('lost response'))
      .mockResolvedValueOnce({ id: 'import-42' })
    const started = vi.fn()
    show(started)
    const firstPick = await screen.findByRole('checkbox', {
      name: /Тестова задня піввісь/,
    })
    expect(
      screen.queryByRole('checkbox', { name: /Вже є на складі/ }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('checkbox', { name: /Зняте оголошення/ }),
    ).not.toBeInTheDocument()
    fireEvent.click(firstPick)
    fireEvent.click(screen.getByRole('checkbox', { name: /Фара для імпорту/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Імпортувати вибрані' }))
    expect(mocks.startImportJob).not.toHaveBeenCalled()
    const confirm = screen.getByRole('button', { name: 'Додати на склад' })
    const secondQuantity = screen.getByRole('textbox', {
      name: `Кількість · ${second.title}`,
    })
    const firstQuantity = screen.getByRole('textbox', {
      name: `Кількість · ${advert.title}`,
    })
    expect(
      screen.queryByRole('textbox', { name: 'Кількість для всіх запчастин' }),
    ).not.toBeInTheDocument()
    expect(confirm).toBeEnabled()
    expect(firstQuantity).toHaveValue('1')
    expect(secondQuantity).toHaveValue('1')
    fireEvent.change(secondQuantity, { target: { value: '5' } })
    expect(firstQuantity).toHaveValue('1')
    expect(secondQuantity).toHaveValue('5')
    fireEvent.click(confirm)
    await screen.findByText('Не вдалося запустити імпорт. Спробуйте ще раз.')
    fireEvent.click(confirm)
    await waitFor(() =>
      expect(started).toHaveBeenCalledWith({ id: 'import-42' }),
    )
    expect(mocks.startImportJob).toHaveBeenCalledTimes(2)
    const payload = {
      operationId: expect.any(String) as unknown,
      expectedAccountId: 'seller-42',
      items: [
        { advertId: advert.id, quantity: 1 },
        { advertId: second.id, quantity: 5 },
      ],
    }
    expect(mocks.startImportJob).toHaveBeenNthCalledWith(
      1,
      payload,
      expect.anything(),
    )
    expect(mocks.startImportJob.mock.calls[1]?.[0]).toEqual(
      mocks.startImportJob.mock.calls[0]?.[0],
    )
    expect(mocks.importAdvert).not.toHaveBeenCalled()
  })

  it('queues selected linked cards for completion without asking for stock quantity', async () => {
    mocks.adverts.mockResolvedValue({
      items: [
        { ...advert, linkedPart: { partId: 'linked-part' } },
        { ...advert, id: '941436893', title: 'Без прив’язки' },
      ],
      hasMore: false,
    })
    mocks.startImportJob.mockResolvedValue({ id: 'fill-job' })
    const started = vi.fn()
    show(started)

    await screen.findByText('Без прив’язки')
    fireEvent.click(screen.getByRole('button', { name: 'Прив’язані' }))
    expect(screen.queryByText('Без прив’язки')).not.toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('checkbox', { name: /Тестова задня піввісь/ }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Дозаповнити з OLX' }))
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.queryByRole('textbox')).not.toBeInTheDocument()
    fireEvent.click(dialog.getByRole('button', { name: 'Дозаповнити з OLX' }))

    await waitFor(() =>
      expect(started).toHaveBeenCalledWith({ id: 'fill-job' }),
    )
    expect(mocks.startImportJob).toHaveBeenCalledExactlyOnceWith(
      {
        operationId: expect.any(String) as unknown,
        expectedAccountId: 'seller-42',
        items: [{ advertId: advert.id, quantity: 1, fillMissingFields: true }],
      },
      expect.anything(),
    )
    expect(mocks.importAdvert).not.toHaveBeenCalled()
  })
})
