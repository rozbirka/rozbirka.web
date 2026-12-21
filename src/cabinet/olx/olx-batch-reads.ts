import { olxListingSettingsApi } from '@/api/olx-listing-settings'
import {
  olxLiveApi,
  type OlxPrepareContent,
  type OlxVehicleOption,
} from '@/api/olx-live'
import { partsApi } from '@/api/parts'
import { retryOlxRead } from './olx-batch-retry'
import { vehicleKey } from './olx-prepare-content'

// Share both completed and in-flight reads inside one check only. Failed
// requests are evicted so the detail pane's retry always goes to Core.
function memoize<K, V>(read: (key: K) => Promise<V>) {
  const cache = new Map<K, Promise<V>>()
  function get(key: K) {
    const cached = cache.get(key)
    if (cached) return cached
    const pending = read(key)
    cache.set(key, pending)
    void pending.catch(() => {
      if (cache.get(key) === pending) cache.delete(key)
    })
    return pending
  }
  return { get, cache }
}

export function createBatchReads(
  signal: AbortSignal,
  onBatchWait: (waiting: boolean) => void,
) {
  const options = { signal, onBatchWait }
  const parts = memoize((id: string) => partsApi.get(id, options))
  const publications = memoize(
    retryOlxRead(signal, (id: string) => olxLiveApi.publication(id, options)),
  )
  const attributes = memoize(
    retryOlxRead(signal, (id: number) => olxLiveApi.attributes(id, options)),
  )
  const cities = memoize((id: number) => olxLiveApi.city(id, options))
  const districts = memoize((id: number) => olxLiveApi.districts(id, options))
  const catalogue = memoize(
    retryOlxRead(signal, (_: 'all') => olxLiveApi.categories(options)),
  )
  // Account-wide seller defaults: one read for the whole check.
  const settings = memoize((_: 'account') => olxListingSettingsApi.get(options))
  const vehicles = memoize(
    async (code: string) =>
      (await olxLiveApi.compatibilityModels({ code }, options))[0] ?? null,
  )
  return {
    options,
    part: parts.get,
    publication: publications.get,
    preparation: retryOlxRead(signal, (id: string) =>
      olxLiveApi.preparation(id, { ...options, includeSellerType: true }),
    ),
    // POST /preview only validates the supplied snapshot. No draft or job is written.
    preview: retryOlxRead(signal, (id: string, content: OlxPrepareContent) =>
      olxLiveApi.preview(id, content, options),
    ),
    attributes: attributes.get,
    city: cities.get,
    districts: districts.get,
    listingSettings: () => settings.get('account'),
    categories: () => catalogue.get('all'),
    vehicle: (code: string) => vehicles.get(vehicleKey(code)),
    rememberVehicles(items: readonly OlxVehicleOption[]) {
      for (const item of items)
        vehicles.cache.set(vehicleKey(item.code), Promise.resolve(item))
    },
    invalidate(id: string) {
      parts.cache.delete(id)
      publications.cache.delete(id)
    },
  }
}

export type BatchReads = ReturnType<typeof createBatchReads>
