import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OlxReconciliationPanel } from './OlxReconciliationPanel'

const mocks = vi.hoisted(() => ({
  adverts: vi.fn(),
  importAdvert: vi.fn(),
  startImportJob: vi.fn(),
  list: vi.fn(),
}))
vi.mock('@/api/olx-live', () => ({
  olxLiveApi: {
    adverts: mocks.adverts,
    importAdvert: mocks.importAdvert,
    startImportJob: mocks.startImportJob,
  },
}))
vi.mock('@/api/intakes', () => ({ intakesApi: { list: mocks.list } }))
vi.mock('../CabinetContext', () => ({
  useCabinet: () => ({ targetTenant: null }),
}))

const advert = {
  id: '941436892',
  title: 'Тестова задня піввісь',
  status: 'active',
  price: 125,
  currency: 'UAH',
}

function show(canImport = true, onImportStarted = vi.fn()) {
  return render(
    <MemoryRouter>
      <OlxReconciliationPanel
        accountId="seller-42"
        initialCompletedAt={null}
        canManage
        canReadParts
        canImport={canImport}
        onImportStarted={onImportStarted}
        canWrite={false}
        partsHref="/app/test/parts"
        tabs={null}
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
})

describe('single OLX import in reconciliation', () => {
  it.each([
    ['active', true],
    ['active', false],
    ['unpaid', true],
    ['limited', true],
  ] as const)(
    'records the existing ID and result (%s, created: %s)',
    async (status, created) => {
      mocks.adverts.mockResolvedValue({
        items: [{ ...advert, status }],
        hasMore: false,
      })
      mocks.importAdvert.mockResolvedValue({
        partId: 'part-123',
        advertId: advert.id,
        created,
      })
      show()
      fireEvent.click(
        await screen.findByRole('button', { name: /Тестова задня піввісь/ }),
      )
      fireEvent.click(
        screen.getByRole('button', { name: 'Створити картку зі списку OLX' }),
      )
      const confirmation = screen.getByRole('button', {
        name: 'Додати на склад',
      })
      expect(confirmation).toBeEnabled()
      expect(
        screen.queryByRole('button', { name: /Партія на складі/ }),
      ).not.toBeInTheDocument()
      expect(mocks.list).not.toHaveBeenCalled()
      expect(mocks.importAdvert).not.toHaveBeenCalled()

      expect(
        screen.getByRole('textbox', { name: 'Кількість на складі' }),
      ).toHaveValue('1')
      expect(screen.getByRole('button', { name: 'Менше' })).toBeDisabled()
      fireEvent.click(screen.getByRole('button', { name: 'Більше' }))
      expect(confirmation).toBeEnabled()
      fireEvent.click(confirmation)

      await waitFor(() =>
        expect(mocks.importAdvert).toHaveBeenCalledExactlyOnceWith(
          advert.id,
          { expectedAccountId: 'seller-42', quantity: 2 },
          expect.anything(),
        ),
      )
      expect(
        await screen.findByText(
          created
            ? 'Запчастину імпортовано й прив’язано до OLX.'
            : 'Це оголошення вже прив’язано до запчастини.',
        ),
      ).toBeVisible()
      expect(
        screen.getByRole('link', { name: 'Відкрити запчастину' }),
      ).toHaveAttribute('href', '/app/test/parts/part-123')
      expect(screen.getByText('Прив’язано')).toBeVisible()
      expect(
        screen.queryByRole('button', { name: /Тестова задня піввісь/ }),
      ).not.toBeInTheDocument()
    },
  )

  it('leaves the advert read-only for someone without import or write access', async () => {
    show(false)
    expect(await screen.findByText(advert.title)).toBeVisible()
    expect(
      screen.queryByRole('button', { name: /Тестова задня піввісь/ }),
    ).not.toBeInTheDocument()
    expect(mocks.importAdvert).not.toHaveBeenCalled()
  })

  it('keeps the single import open while a bulk selection exists', async () => {
    let release:
      | ((result: {
          partId: string
          advertId: string
          created: boolean
        }) => void)
      | undefined
    mocks.importAdvert.mockReturnValue(
      new Promise((resolve) => {
        release = resolve
      }),
    )
    show()
    fireEvent.click(
      await screen.findByRole('checkbox', { name: /Тестова задня піввісь/ }),
    )
    fireEvent.click(
      screen.getByRole('button', { name: /Тестова задня піввісь/ }),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Створити картку зі списку OLX' }),
    )
    const submit = screen.getByRole('button', { name: 'Додати на склад' })
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Кількість на складі' }),
      {
        target: { value: '2' },
      },
    )
    fireEvent.click(submit)
    expect(submit).toBeDisabled()
    expect(
      screen.queryByRole('button', { name: 'Імпортувати вибрані' }),
    ).not.toBeInTheDocument()
    release?.({ partId: 'part-123', advertId: advert.id, created: true })
    expect(
      await screen.findByRole('link', { name: 'Відкрити запчастину' }),
    ).toBeVisible()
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
    show(true, started)
    const firstPick = await screen.findByRole('checkbox', {
      name: /Тестова задня піввісь/,
    })
    expect(
      screen.getByRole('checkbox', { name: /Вже є на складі/ }),
    ).toBeDisabled()
    expect(
      screen.getByRole('checkbox', { name: /Зняте оголошення/ }),
    ).toBeDisabled()
    fireEvent.click(firstPick)
    fireEvent.click(screen.getByRole('checkbox', { name: /Фара для імпорту/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Імпортувати вибрані' }))
    expect(mocks.startImportJob).not.toHaveBeenCalled()
    expect(mocks.list).not.toHaveBeenCalled()
    const confirm = screen.getByRole('button', { name: 'Додати на склад' })
    const secondStepper = within(
      screen.getByRole('group', {
        name: 'Кількість для оголошення № 941436893',
      }),
    )
    const firstStepper = within(
      screen.getByRole('group', {
        name: 'Кількість для оголошення № 941436892',
      }),
    )
    const sharedQuantity = screen.getByRole('textbox', {
      name: 'Кількість для всіх запчастин',
    })
    expect(confirm).toBeEnabled()
    expect(firstStepper.getByRole('textbox')).toHaveValue('1')
    expect(secondStepper.getByRole('textbox')).toHaveValue('1')
    fireEvent.change(sharedQuantity, { target: { value: '4' } })
    expect(secondStepper.getByRole('textbox')).toHaveValue('4')
    fireEvent.click(secondStepper.getByRole('button', { name: 'Більше' }))
    fireEvent.change(sharedQuantity, { target: { value: '3' } })
    expect(firstStepper.getByRole('textbox')).toHaveValue('3')
    expect(secondStepper.getByRole('textbox')).toHaveValue('5')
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
        { advertId: advert.id, quantity: 3 },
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
    show(true, started)

    await screen.findByText(advert.title)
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
