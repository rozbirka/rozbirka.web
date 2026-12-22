import { afterEach, expect, it, vi } from 'vitest'
import { apiClient } from './client'
import { launchOlxOAuth } from './olx'
import { olxLiveApi, type OlxLivePublication } from './olx-live'

afterEach(() => vi.restoreAllMocks())

it('posts the single-use launch ticket to the callback host without putting it in a URL', () => {
  const submit = vi
    .spyOn(HTMLFormElement.prototype, 'submit')
    .mockImplementation(function (this: HTMLFormElement) {
      expect(this.method).toBe('post')
      expect(this.action).toBe(
        'https://api.example.test/api/v1/integrations/olx/oauth/launch',
      )
      expect(new FormData(this).get('ticket')).toBe('ephemeral-ticket')
      expect(this.action).not.toContain('ephemeral-ticket')
    })
  launchOlxOAuth({
    expiresAt: '2026-11-17T18:00:00Z',
    launchUrl: 'https://api.example.test/api/v1/integrations/olx/oauth/launch',
    ticket: 'ephemeral-ticket',
  })
  expect(submit).toHaveBeenCalledTimes(1)
  expect(document.querySelector('form')).toBeNull()
})

it.each([
  'https://attacker.example/other-path',
  'javascript:alert(1)',
  'http://api.example.test/api/v1/integrations/olx/oauth/launch',
])('rejects an invalid launch destination %s', (launchUrl) => {
  const submit = vi.spyOn(HTMLFormElement.prototype, 'submit')
  expect(() =>
    launchOlxOAuth({
      launchUrl,
      ticket: 'ephemeral-ticket',
      expiresAt: '2026-11-17T18:00:00Z',
    }),
  ).toThrow()
  expect(submit).not.toHaveBeenCalled()
})

it('sends the expected account and revision when publishing an OLX advert', async () => {
  const publication = {
    partId: 'part/1',
    state: 'published',
    revision: 'r2',
    canLinkExisting: false,
    canWrite: true,
    excluded: false,
    removeRequested: false,
  } satisfies OlxLivePublication
  const post = vi
    .spyOn(apiClient, 'post')
    .mockResolvedValue({ data: publication })
  const signal = new AbortController().signal

  const result = await olxLiveApi.publish(publication.partId, 'r1', {
    expectedAccountId: 'account-1',
    signal,
  })

  expect(post).toHaveBeenCalledWith(
    '/integrations/olx/live/parts/part%2F1/publish',
    { expectedAccountId: 'account-1', expectedRevision: 'r1' },
    expect.objectContaining({ signal }),
  )
  expect(result).toEqual(publication)
})

it('loads OLX compatibility makes independently of category attributes', async () => {
  const get = vi
    .spyOn(apiClient, 'get')
    .mockResolvedValue({ data: ['BMW', 'Rivian'] })
  const signal = new AbortController().signal
  expect(await olxLiveApi.compatibilityMakes({ signal })).toEqual([
    'BMW',
    'Rivian',
  ])
  expect(get).toHaveBeenCalledWith(
    '/integrations/olx/live/compatibility-makes',
    { signal },
  )
})

it('fetches readiness for only the visible OLX catalog parts in one request', async () => {
  const partIds = ['first', 'second']
  const page = {
    items: [
      { partId: 'second', publicationState: 'draft', draftReadiness: 'ready' },
    ],
    page: 1,
    hasMore: false,
  }
  const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: page })
  const signal = new AbortController().signal
  const result = await olxLiveApi.localAdverts(1, 'seller', { partIds, signal })
  expect(get).toHaveBeenCalledTimes(1)
  expect(get).toHaveBeenCalledWith('/integrations/olx/live/adverts/local', {
    signal,
    params: { page: 1, expectedAccountId: 'seller', partIds },
    paramsSerializer: { indexes: null },
  })
  expect(result.items[0]?.draftReadiness).toBe('ready')
})
