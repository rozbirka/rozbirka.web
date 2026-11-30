import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import type { olxMessagesApi } from '@/api/olx-messages'
import { OlxMessagesWorkspace } from './OlxMessagesWorkspace'

const { history, threads } = vi.hoisted(() => ({
  history: vi.fn<typeof olxMessagesApi.history>(),
  threads: vi.fn<typeof olxMessagesApi.threads>(),
}))

vi.mock('@/api/olx-messages', () => ({ olxMessagesApi: { history, threads } }))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('shows the OLX advert title in the list and chat header, with the number as fallback', async () => {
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
  render(
    <MemoryRouter>
      <OlxMessagesWorkspace
        accountId="seller-1"
        accountHref="/olx/settings"
        canManageConnection={false}
        canReadParts={false}
        partsHref="/parts"
      />
    </MemoryRouter>,
  )

  const titled = await screen.findByText('Оригінальна фара')
  const numbered = screen.getByText('Оголошення № 277')
  expect(titled).toBeVisible()
  expect(numbered).toBeVisible()
  await userEvent.click(titled)
  expect(
    await screen.findByRole('heading', { name: /Оригінальна фара/ }),
  ).toBeVisible()
  await userEvent.click(numbered)
  expect(
    await screen.findByRole('heading', { name: /Оголошення № 277/ }),
  ).toBeVisible()
})
