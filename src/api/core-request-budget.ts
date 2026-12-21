// Core's API policy is 100 requests per user per minute. Count interactive
// traffic too, but only make bulk operations wait. Leave room for navigation.
const batchLimit = 80
const windowMs = 60_000

export function waitForDelay(ms: number, signal: AbortSignal) {
  signal.throwIfAborted()
  return new Promise<void>((resolve, reject) => {
    function abort() {
      clearTimeout(timer)
      reject(new DOMException('Request cancelled', 'AbortError'))
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, ms)
    signal.addEventListener('abort', abort, { once: true })
  })
}

export function createCoreRequestBudget(storageKey?: string) {
  const sent: number[] = []
  let resumeAt = 0

  // A browser reload does not reset Core's window. Persist only timestamps
  // for this tab, never identifiers, credentials, URLs or response data.
  if (storageKey && typeof window !== 'undefined') {
    try {
      const raw = window.sessionStorage.getItem(storageKey)
      if (raw) {
        const saved = JSON.parse(raw) as { sent: number[]; resumeAt: number }
        const now = Date.now()
        sent.push(
          ...saved.sent
            .slice(-batchLimit)
            .filter(
              (time) =>
                Number.isFinite(time) && time > now - windowMs && time <= now,
            ),
        )
        if (saved.resumeAt > now && saved.resumeAt <= now + windowMs)
          resumeAt = saved.resumeAt
      }
    } catch {
      // Private browsing or malformed storage: keep counting in memory.
    }
  }

  function persist() {
    if (!storageKey || typeof window === 'undefined') return
    try {
      window.sessionStorage.setItem(
        storageKey,
        JSON.stringify({ sent, resumeAt }),
      )
    } catch {
      // The in-memory budget remains valid.
    }
  }

  function delay(batch: boolean) {
    const now = Date.now()
    while (sent.length && sent[0]! <= now - windowMs) sent.shift()
    if (batch) {
      const next = sent.length >= batchLimit ? sent[0]! + windowMs : 0
      const wait = Math.max(next, resumeAt) - now
      if (wait > 0) return wait
    }
    sent.push(now)
    if (sent.length > batchLimit) sent.shift()
    persist()
    return 0
  }

  return {
    pause(seconds: number) {
      resumeAt = Math.max(resumeAt, Date.now() + seconds * 1000)
      persist()
    },
    record() {
      delay(false)
    },
    async acquire(signal: AbortSignal, onWait: (waiting: boolean) => void) {
      signal.throwIfAborted()
      let ms = delay(true)
      if (!ms) return
      onWait(true)
      try {
        // Other requests can take the available slots while we are asleep.
        while (ms) {
          await waitForDelay(ms, signal)
          signal.throwIfAborted()
          ms = delay(true)
        }
      } finally {
        onWait(false)
      }
    },
  }
}
