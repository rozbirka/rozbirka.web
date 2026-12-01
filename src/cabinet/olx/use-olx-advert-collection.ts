import { useCallback, useEffect, useRef, useState } from 'react'
import {
  olxLiveApi,
  type OlxAdvert,
  type OlxAdvertPage,
  type OlxLocalAdvert,
  type OlxLocalAdvertPage,
  type OlxLivePublication,
} from '@/api/olx-live'
import { tenantRequestScope } from '../tenant-request-scope'
import { exactOlxAdvertId } from './olx-advert-search'

interface ListingRequest {
  page: number
  all: boolean
  advertId?: string
  allowPartialLocal?: boolean
  refresh?: boolean
}

type ListedAdvert = OlxAdvert & { providerCheckedAt: string }

interface Listing {
  adverts: ListedAdvert[]
  local: OlxLocalAdvert[]
  localFailed: boolean
  hasMore: boolean
  checkedAt: string
  isStale: boolean
}

export function oldestOlxCheck(first: string, second: string) {
  return !first || Date.parse(second) < Date.parse(first) ? second : first
}

export async function readOlxAdvertCollection(
  request: ListingRequest,
  accountId: string | undefined,
  includeLocal: boolean,
  signal: AbortSignal,
): Promise<Listing> {
  const adverts = new Map<string, ListedAdvert>()
  const local = new Map<string, OlxLocalAdvert>()
  let hasRemote = true
  let hasLocal = includeLocal && Boolean(accountId)
  let localFailed = false
  let checkedAt = ''
  let isStale = false

  for (let page = request.page; hasRemote || hasLocal; page++) {
    signal.throwIfAborted()
    const remotePage: Promise<OlxAdvertPage | null> = hasRemote
      ? olxLiveApi.adverts(page, {
          signal,
          ...(accountId ? { expectedAccountId: accountId } : {}),
          ...(request.advertId ? { advertId: request.advertId } : {}),
          ...(request.refresh ? { refresh: true } : {}),
        })
      : Promise.resolve(null)
    const localPage: Promise<OlxLocalAdvertPage | null> =
      hasLocal && accountId
        ? olxLiveApi.localAdverts(page, accountId, { signal })
        : Promise.resolve(null)
    const [remoteResult, localResult]: [
      PromiseSettledResult<OlxAdvertPage | null>,
      PromiseSettledResult<OlxLocalAdvertPage | null>,
    ] = await Promise.allSettled([remotePage, localPage] as const)
    signal.throwIfAborted()
    if (remoteResult.status === 'rejected') throw remoteResult.reason
    const remote: OlxAdvertPage | null = remoteResult.value
    hasRemote = remote?.hasMore ?? false
    if (remote) {
      checkedAt = oldestOlxCheck(checkedAt, remote.checkedAt)
      isStale ||= remote.isStale === true
      const previousCount = adverts.size
      for (const item of remote.items)
        adverts.set(item.id, { ...item, providerCheckedAt: remote.checkedAt })
      if (
        request.all &&
        hasRemote &&
        remote.items.length > 0 &&
        adverts.size === previousCount
      )
        throw new Error('The OLX adverts feed stopped advancing.')
    }
    if (localResult.status === 'rejected') {
      if (request.all && !request.allowPartialLocal) throw localResult.reason
      localFailed = true
      hasLocal = false
    } else {
      hasLocal = localResult.value?.hasMore ?? false
      const previousCount = local.size
      for (const item of localResult.value?.items ?? [])
        local.set(item.partId, item)
      if (request.all && hasLocal && local.size === previousCount)
        throw new Error('The local OLX adverts feed stopped advancing.')
    }
    if (!request.all) break
  }

  return {
    adverts: [...adverts.values()],
    local: [...local.values()],
    localFailed,
    hasMore: hasRemote || hasLocal,
    checkedAt,
    isStale,
  }
}

function updateAdvertStatus<T extends { value: Listing | null }>(
  entry: T | null,
  publication: OlxLivePublication,
): T | null {
  const { advertId, checkedAt, observedStatus } = publication
  const observed = entry?.value?.adverts.find((item) => item.id === advertId)
  if (
    !entry?.value ||
    !checkedAt ||
    !observed ||
    !(Date.parse(checkedAt) >= Date.parse(observed.providerCheckedAt))
  )
    return entry

  return {
    ...entry,
    value: {
      ...entry.value,
      adverts: entry.value.adverts.map((item) => {
        if (item.id !== advertId) return item
        const linkedPart = item.linkedPart
        return {
          ...item,
          status: observedStatus ?? item.status,
          providerCheckedAt: checkedAt,
          ...(linkedPart && {
            linkedPart: {
              ...linkedPart,
              publicationState: publication.state,
              error: publication.error ?? null,
              moderationReason: publication.moderationReason ?? null,
              excluded: publication.excluded ?? linkedPart.excluded ?? false,
            },
          }),
        }
      }),
    },
  }
}

export function useOlxAdvertSearch(
  query: string,
  accountId: string | undefined,
  includeLocal = false,
) {
  const exactId = exactOlxAdvertId(query)
  const lookup = exactId ?? (query.trim() ? 'title' : null)
  const tenantSignal = tenantRequestScope.signal
  const [attempt, setAttempt] = useState(0)
  const refreshTarget = useRef<{
    lookup: string
    accountId: string | undefined
    tenantSignal: AbortSignal
    attempt: number
  } | null>(null)
  const [entry, setEntry] = useState<{
    lookup: string
    accountId: string | undefined
    includeLocal: boolean
    tenantSignal: AbortSignal
    attempt: number
    value: Listing | null
  } | null>(null)
  const current =
    entry?.lookup === lookup &&
    entry.accountId === accountId &&
    entry.includeLocal === includeLocal &&
    entry.tenantSignal === tenantSignal &&
    entry.attempt === attempt
      ? entry.value
      : undefined
  const pending = lookup !== null && current === undefined

  useEffect(() => {
    if (!pending || !lookup) return
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, tenantSignal])
    const timer = window.setTimeout(() => {
      const target = refreshTarget.current
      const refresh =
        target?.lookup === lookup &&
        target.accountId === accountId &&
        target.tenantSignal === tenantSignal &&
        target.attempt === attempt
      refreshTarget.current = null
      void readOlxAdvertCollection(
        {
          page: 1,
          all: true,
          allowPartialLocal: true,
          ...(refresh ? { refresh: true } : {}),
          ...(exactId ? { advertId: exactId } : {}),
        },
        accountId,
        includeLocal,
        signal,
      ).then(
        (value) => {
          if (!signal.aborted)
            setEntry({
              lookup,
              accountId,
              includeLocal,
              tenantSignal,
              attempt,
              value,
            })
        },
        () => {
          if (!signal.aborted)
            setEntry({
              lookup,
              accountId,
              includeLocal,
              tenantSignal,
              attempt,
              value: null,
            })
        },
      )
    }, 300)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [lookup, exactId, accountId, includeLocal, pending, tenantSignal, attempt])

  const recordPublication = useCallback((publication: OlxLivePublication) => {
    setEntry((entry) => updateAdvertStatus(entry, publication))
  }, [])

  return {
    active: lookup !== null,
    exactId,
    current,
    retry: (refresh = true) => {
      if (!lookup) return
      const nextAttempt = attempt + 1
      refreshTarget.current = refresh
        ? { lookup, accountId, tenantSignal, attempt: nextAttempt }
        : null
      setAttempt(nextAttempt)
    },
    recordPublication,
  }
}

export function useOlxAdvertCollection(
  accountId: string | undefined,
  includeLocal: boolean,
) {
  const tenantSignal = tenantRequestScope.signal
  const [request, setRequest] = useState<ListingRequest>({
    page: 1,
    all: false,
  })
  const [entry, setEntry] = useState<{
    request: ListingRequest
    accountId: string | undefined
    includeLocal: boolean
    tenantSignal: AbortSignal
    value: Listing | null
  } | null>(null)
  const current =
    entry?.request === request &&
    entry.accountId === accountId &&
    entry.includeLocal === includeLocal &&
    entry.tenantSignal === tenantSignal
      ? entry.value
      : undefined

  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, tenantSignal])
    void readOlxAdvertCollection(request, accountId, includeLocal, signal).then(
      (value) => {
        if (!signal.aborted)
          setEntry({ request, accountId, includeLocal, tenantSignal, value })
      },
      () => {
        if (!signal.aborted)
          setEntry({
            request,
            accountId,
            includeLocal,
            tenantSignal,
            value: null,
          })
      },
    )
    return () => controller.abort()
  }, [request, accountId, includeLocal, tenantSignal])

  const recordPublication = useCallback((publication: OlxLivePublication) => {
    setEntry((entry) => updateAdvertStatus(entry, publication))
  }, [])

  return {
    request,
    current,
    setRequest,
    recordPublication,
  }
}
