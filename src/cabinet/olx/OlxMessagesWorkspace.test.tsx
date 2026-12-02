import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import type { olxLiveApi } from '@/api/olx-live'
import type { olxMessagesApi } from '@/api/olx-messages'
import { OlxMessagesWorkspace } from './OlxMessagesWorkspace'

const { adverts, publication, history, threads } = vi.hoisted(() => ({
  adverts: vi.fn<typeof olxLiveApi.adverts>(),
  publication: vi.fn<typeof olxLiveApi.publication>(),
  history: vi.fn<typeof olxMessagesApi.history>(),
  threads: vi.fn<typeof olxMessagesApi.threads>(),
}))

vi.mock('@/api/olx-messages', () => ({ olxMessagesApi: { history, threads } }))
vi.mock('@/api/olx-live', () => ({ olxLiveApi: { adverts, publication } }))

function renderWorkspace(canReadParts: boolean) {
  return render(
    <MemoryRouter>
      <OlxMessagesWorkspace
        accountId="seller-1"
        accountHref="/olx/settings"
        canManageConnection={false}
        canReadParts={canReadParts}
        partsHref="/parts"
      />
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('links to the selected chat’s exact OLX listing and keeps its number when no link is available', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const shared = { unreadCount: 0, createdAt: '2026-11-30T12:00:00Z' }
  threads.mockResolvedValue({
    page: 1,
    hasMore: false,
    canReply: false,
    items: [
      {
        ...shared,
        id: 'thread-1',
        advertId: '42',
        advertTitle: 'Оригінальна фара',
        interlocutorId: '17',
        interlocutorName: 'Олена',
      },
      {
        ...shared,
        id: 'thread-2',
        advertId: '277',
        interlocutorId: '28',
        interlocutorName: 'Іван',
      },
    ],
  })
  history.mockResolvedValue({ messages: [], canReply: false })
  const url = 'https://www.olx.ua/d/uk/obyavlenie/fara-ID42.html'
  const unrelated = {
    id: '999',
    title: 'Інше оголошення',
    status: 'active',
    url: 'https://www.olx.ua/d/uk/obyavlenie/other-ID999.html',
  }
  adverts.mockImplementation((_page, options) =>
    Promise.resolve({
      page: 1,
      hasMore: false,
      checkedAt: shared.createdAt,
      items:
        options?.advertId === '42'
          ? [
              unrelated,
              { id: '42', title: 'Оригінальна фара', status: 'active', url },
            ]
          : [unrelated],
    }),
  )
  renderWorkspace(false)

  const titled = await screen.findByText('Оригінальна фара')
  const numbered = screen.getByText('Оголошення № 277')
  expect(titled).toBeVisible()
  expect(numbered).toBeVisible()
  await userEvent.click(titled)
  expect(
    await screen.findByRole('heading', { name: /Оригінальна фара/ }),
  ).toBeVisible()
  const listing = await screen.findByRole('link', { name: 'Відкрити на OLX' })
  expect(listing).toHaveAttribute('href', url)
  expect(listing).toHaveAttribute('target', '_blank')
  expect(adverts).toHaveBeenCalledWith(
    1,
    expect.objectContaining({ advertId: '42', expectedAccountId: 'seller-1' }),
  )
  await userEvent.click(numbered)
  expect(
    await screen.findByRole('heading', { name: /Оголошення № 277/ }),
  ).toBeVisible()
  expect(adverts).toHaveBeenCalledWith(
    1,
    expect.objectContaining({ advertId: '277', expectedAccountId: 'seller-1' }),
  )
  expect(
    screen.queryByRole('link', { name: 'Відкрити на OLX' }),
  ).not.toBeInTheDocument()
})

it.each([
  { savedId: '42', state: 'linked', liveStatus: 'active', expected: 'saved' },
  { savedId: '277', state: 'linked', liveStatus: 'active', expected: 'live' },
  { savedId: '42', state: 'deleted', liveStatus: 'active', expected: 'live' },
  { savedId: '42', state: 'linked', liveStatus: 'deleted', expected: 'none' },
])(
  'checks the saved publication before looking up the chat advert ($savedId, $state, $liveStatus)',
  async ({ savedId, state, liveStatus, expected }) => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const createdAt = '2026-11-24T16:39:00Z'
    const savedUrl = 'https://www.olx.ua/d/uk/obyavlenie/saved-ID42.html'
    const liveUrl = 'https://www.olx.ua/d/uk/obyavlenie/current-ID42.html'
    threads.mockResolvedValue({
      page: 1,
      hasMore: false,
      canReply: false,
      items: [
        {
          id: 'thread-1',
          advertId: '42',
          interlocutorId: '17',
          unreadCount: 0,
          createdAt,
          linkedPart: { id: 'part-1', name: 'Оригінальна фара' },
        },
      ],
    })
    history.mockResolvedValue({ messages: [], canReply: false })
    publication.mockResolvedValue({
      partId: 'part-1',
      state,
      observedStatus: liveStatus,
      advertId: savedId,
      url: savedUrl,
      canLinkExisting: false,
      canWrite: true,
      excluded: false,
      removeRequested: false,
    })
    adverts.mockResolvedValue({
      page: 1,
      hasMore: false,
      checkedAt: createdAt,
      items: [
        {
          id: '42',
          title: 'Оригінальна фара',
          status: liveStatus,
          url: liveUrl,
        },
      ],
    })
    renderWorkspace(true)
    await userEvent.click(await screen.findByText('Оголошення № 42'))
    if (expected === 'none') {
      await waitFor(() => expect(adverts).toHaveBeenCalled())
      expect(
        screen.queryByRole('link', { name: 'Відкрити на OLX' }),
      ).not.toBeInTheDocument()
    } else {
      const link = await screen.findByRole('link', { name: 'Відкрити на OLX' })
      expect(link).toHaveAttribute(
        'href',
        expected === 'saved' ? savedUrl : liveUrl,
      )
    }
    expect(publication.mock.calls[0]?.[0]).toBe('part-1')
    expect(publication.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal)
    if (expected === 'saved') expect(adverts).not.toHaveBeenCalled()
  },
)
