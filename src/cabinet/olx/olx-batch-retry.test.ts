import { afterEach, expect, it, vi } from 'vitest'
import { retryOlxRead } from './olx-batch-retry'

const failed = {
  isAxiosError: true,
  response: {
    status: 400,
    data: { error: { code: 'OLX_INVALID_RESPONSE' } },
  },
}

afterEach(() => {
  vi.useRealTimers()
})

it('backs off on invalid OLX responses and reuses the exact preview input', async () => {
  vi.useFakeTimers()
  const read = vi
    .fn()
    .mockRejectedValueOnce(failed)
    .mockRejectedValueOnce(failed)
    .mockResolvedValue('checked')
  const preview = retryOlxRead(new AbortController().signal, read)
  const draft = { categoryId: 10 }
  const result = preview('part', draft)
  await vi.advanceTimersByTimeAsync(999)
  expect(read).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(3000)
  expect(read).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(1)
  await expect(result).resolves.toBe('checked')
  expect(read.mock.calls).toEqual(Array(3).fill(['part', draft]))
})

it('bounds retries across four parts during an outage and recovers after success', async () => {
  vi.useFakeTimers()
  const read = vi.fn().mockRejectedValue(failed)
  const preview = retryOlxRead(new AbortController().signal, read)
  for (const id of [1, 2, 3, 4]) {
    const result = expect(preview(id)).rejects.toBe(failed)
    await vi.runAllTimersAsync()
    await result
  }
  expect(read.mock.calls.flat()).toEqual([1, 1, 1, 2, 3, 4])
  read.mockResolvedValueOnce('ok')
  await expect(preview(5)).resolves.toBe('ok')
  read.mockRejectedValueOnce(failed).mockResolvedValueOnce('ok')
  const result = preview(6)
  await vi.runAllTimersAsync()
  await expect(result).resolves.toBe('ok')
})

it.each([
  'OLX_RECONNECT_REQUIRED',
  'OLX_RATE_LIMITED',
  'RATE_LIMIT_EXCEEDED',
  'OLX_CONTENT_INVALID',
  'OLX_PAYMENT_REQUIRED',
])('does not repeat %s', async (code) => {
  const failure = { kind: 'validation', code, message: 'Rejected' }
  const read = vi.fn().mockRejectedValue(failure)
  await expect(retryOlxRead(new AbortController().signal, read)()).rejects.toBe(
    failure,
  )
  expect(read).toHaveBeenCalledTimes(1)
})

it('cancels a scheduled retry on close or tenant change', async () => {
  vi.useFakeTimers()
  const scope = new AbortController()
  const read = vi.fn().mockRejectedValue(failed)
  const result = retryOlxRead(scope.signal, read)()
  await vi.advanceTimersByTimeAsync(500)
  scope.abort()
  await expect(result).rejects.toMatchObject({ name: 'AbortError' })
  expect(vi.getTimerCount()).toBe(0)
  expect(read).toHaveBeenCalledTimes(1)
})
