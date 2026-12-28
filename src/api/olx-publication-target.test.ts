import { afterEach, expect, it, vi } from 'vitest'
import { apiClient } from './client'
import { olxLiveApi } from './olx-live'

afterEach(() => vi.restoreAllMocks())

it('sends the selected seller and advert on every existing publication action', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} })
  const del = vi.spyOn(apiClient, 'delete').mockResolvedValue({ data: {} })
  const params = { expectedAccountId: 'seller-1', expectedAdvertId: '123' }
  const signal = new AbortController().signal
  const config = { signal, params, timeout: 100000 }
  const base = '/integrations/olx/live/parts/part-1/'
  for (const [action, path] of [
    ['refreshPublication', 'refresh'],
    ['restore', 'restore'],
    ['remove', 'remove'],
  ] as const) {
    await olxLiveApi[action]('part-1', { ...params, signal })
    expect(post).toHaveBeenLastCalledWith(base + path, {}, config)
  }
  await olxLiveApi.deletePublication('part-1', { ...params, signal })
  expect(del).toHaveBeenCalledWith(base + 'publication', config)
})

it('passes the replacement id only in a deliberate draft replacement', async () => {
  const put = vi.spyOn(apiClient, 'put').mockResolvedValue({ data: {} })
  const content = {
    advertiserType: 'business',
    attributes: {},
    categoryConfirmed: true,
    contactName: 'Seller',
    contactPhone: '',
    publicDescription: 'description',
  }
  await olxLiveApi.saveDraft('p', content, 'r', {
    expectedAccountId: 'a',
    replaceAdvertId: '789',
  })
  expect(put).toHaveBeenCalledWith(
    '/integrations/olx/live/parts/p/draft',
    {
      content,
      expectedRevision: 'r',
      expectedAccountId: 'a',
      replaceAdvertId: '789',
    },
    {},
  )
})
