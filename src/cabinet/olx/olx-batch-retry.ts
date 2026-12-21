import type { ApiProblem } from '@/api/contracts'
import { waitForDelay } from '@/api/core-request-budget'
import { normalizeApiProblem } from '@/api/errors'

// Core reports failed OLX catalogue reads as domain errors (HTTP 400).
// Never retry arbitrary validation errors, account changes or quota limits.
export function transientReadMessage(problem: ApiProblem) {
  switch (problem.code) {
    case 'OLX_INVALID_RESPONSE':
      return 'invalidOlxResponse'
    case 'OLX_CATALOG_UNAVAILABLE':
      return 'catalogUnavailable'
    case 'OLX_UNAVAILABLE':
      return 'olxUnavailable'
    case undefined:
      if (problem.kind === 'timeout') return 'readTimeout'
      if (problem.kind === 'network') return 'readNetwork'
      if (
        problem.status === 502 ||
        problem.status === 503 ||
        problem.status === 504
      )
        return 'serviceUnavailable'
  }
}

// One allowance per endpoint in a review. During an outage, subsequent rows
// still get checked once, without multiplying retries by the selection size.
export function retryOlxRead<Args extends unknown[], T>(
  signal: AbortSignal,
  read: (...args: Args) => Promise<T>,
) {
  const delays = [1000, 3000]
  let retries = 0
  return async (...args: Args) => {
    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted()
      try {
        const result = await read(...args)
        retries = 0
        return result
      } catch (error) {
        signal.throwIfAborted()
        const delay = delays[Math.max(retries, attempt)]
        if (!delay || !transientReadMessage(normalizeApiProblem(error)))
          throw error
        retries++
        await waitForDelay(delay, signal)
      }
    }
  }
}
