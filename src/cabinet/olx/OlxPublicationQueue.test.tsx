import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import type { OlxPublicationJob } from '@/api/olx-live'
import { OlxPublicationQueue } from './OlxPublicationQueue'

const api = vi.hoisted(() => ({
  publicationJob: vi.fn(),
  publicationJobs: vi.fn(),
}))
vi.mock('@/api/olx-live', () => ({ olxLiveApi: api }))

function showQueue(
  results: OlxPublicationJob['results'],
  history = false,
  canSeeDiagnostics = false,
) {
  const job: OlxPublicationJob = {
    id: 'job',
    accountId: 'seller',
    status: 'completed',
    createdAt: '2026-12-18T13:16:00Z',
    updatedAt: '2026-12-18T13:16:05Z',
    parts: results.map(({ partId }) => ({ partId, revision: partId })),
    partNames: {},
    partOems: {},
    results,
  }
  api.publicationJobs.mockResolvedValue([job])
  api.publicationJob.mockResolvedValue(job)
  render(
    <MemoryRouter
      initialEntries={[history ? '/queue?history=1' : '/queue?job=job']}
    >
      <OlxPublicationQueue
        canSeeDiagnostics={canSeeDiagnostics}
        owner="owner"
        queueHref="/queue"
        partsHref="/parts"
      />
    </MemoryRouter>,
  )
}

const restricted = [
  {
    partId: 'right',
    status: 'submitted',
    advertId: '101',
    observedStatus: 'limited',
    error: 'OLX_PAYMENT_REQUIRED',
  },
  {
    partId: 'left',
    status: 'linked',
    advertId: '102',
    observedStatus: 'unpaid',
  },
]

it('counts restricted ads as rejected in history while preserving progress', async () => {
  showQueue(restricted, true)
  const row = await screen.findByRole('row', { name: /2\/2/ })
  expect(
    within(row)
      .getAllByRole('cell')
      .slice(-5, -1)
      .map((cell) => cell.textContent),
  ).toEqual(['2', '0', '2', '2/2'])
  expect(
    within(row).getByText('Завершено · потрібна увага'),
  ).toBeInTheDocument()
})

it('filters by publication outcome without allowing duplicate writes for restricted ads', async () => {
  showQueue([
    ...restricted,
    {
      partId: 'legacy',
      status: 'submitted',
      advertId: '103',
      error: 'OLX_PAYMENT_REQUIRED',
    },
    {
      partId: 'normal',
      status: 'submitted',
      advertId: '104',
      observedStatus: 'active',
    },
    {
      partId: 'blocked',
      status: 'linked',
      advertId: '105',
      observedStatus: 'blocked',
    },
    { partId: 'unknown', status: 'pending', error: 'OLX_PAYMENT_REQUIRED' },
  ])
  fireEvent.click(await screen.findByRole('button', { name: 'Відхилено · 4' }))
  expect(screen.getAllByText('Ліміт або оплата OLX')).toHaveLength(3)
  expect(screen.getByText('Оголошення № 105')).toBeInTheDocument()
  expect(screen.queryByText('Оголошення № 104')).not.toBeInTheDocument()
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Прийнято · 1' }))
  expect(screen.getByText('Оголошення № 104')).toBeInTheDocument()
  expect(screen.queryByText('Оголошення № 101')).not.toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: 'Потрібна звірка · 1' }),
  ).toBeInTheDocument()
})

it('shows an unavailable advert without asking to reconnect the seller account', async () => {
  showQueue(
    [{ partId: 'part', status: 'failed', error: 'OLX_ADVERT_UNAVAILABLE' }],
    false,
    true,
  )
  expect(
    await screen.findByText(
      'Оголошення недоступне в підключеному акаунті OLX.',
    ),
  ).toBeVisible()
  expect(screen.queryByText(/перепідключити акаунт/i)).not.toBeInTheDocument()
})
