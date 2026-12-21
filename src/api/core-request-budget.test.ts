import { afterEach, expect, it, vi } from 'vitest'
import { createCoreRequestBudget } from './core-request-budget'

afterEach(() => {
  vi.useRealTimers()
})

it('leaves slots for stock reads even when multiple batch requests are waiting', async () => {
  vi.useFakeTimers()
  const scope = new AbortController()
  const budget = createCoreRequestBudget()
  const wait = vi.fn()
  for (let i = 0; i < 80; i++) await budget.acquire(scope.signal, wait)
  expect(wait).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1000)
  const done = vi.fn()
  const pending = Promise.all(
    [1, 2].map(() => budget.acquire(scope.signal, wait).then(done)),
  )
  budget.record()
  budget.record()
  await vi.advanceTimersByTimeAsync(58_999)
  expect(done).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  await pending
  expect(done).toHaveBeenCalledTimes(2)
  expect(wait.mock.calls).toEqual([[true], [true], [false], [false]])
})

it('cancels a pending batch when its sheet closes during Retry-After', async () => {
  vi.useFakeTimers()
  const scope = new AbortController()
  const budget = createCoreRequestBudget()
  const wait = vi.fn()
  budget.pause(30)
  const pending = budget.acquire(scope.signal, wait)
  scope.abort()
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  expect(wait.mock.calls).toEqual([[true], [false]])
  expect(vi.getTimerCount()).toBe(0)
})

it('keeps the recent traffic across a reload and expires it after a minute', async () => {
  vi.useFakeTimers()
  const key = 'test.coreRequestTimes'
  const before = createCoreRequestBudget(key)
  for (let i = 0; i < 80; i++) before.record()
  await vi.advanceTimersByTimeAsync(50000)
  const wait = vi.fn()
  const after = createCoreRequestBudget(key)
  const pending = after.acquire(new AbortController().signal, wait)
  expect(wait.mock.calls).toEqual([[true]])
  await vi.advanceTimersByTimeAsync(10000)
  await pending
  expect(wait.mock.calls).toEqual([[true], [false]])
  window.sessionStorage.removeItem(key)
})
