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
  importAdvert: vi.fn(),
  startImportJob: vi.fn(),
}))
vi.mock('@/api/olx-live', () => ({
  olxLiveApi: {
    adverts: mocks.adverts,
    importAdvert: mocks.importAdvert,
    startImportJob: mocks.startImportJob,
  },
}))

const advert = {
  id: '941436892',
  title: 'Тестова задня піввісь',
  status: 'active',
  price: 125,
  currency: 'UAH',
}

function show(onImportStarted = vi.fn()) {
  return render(
    <MemoryRouter>
      <OlxLiveWorkspace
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
})

describe('bulk OLX import', () => {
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
