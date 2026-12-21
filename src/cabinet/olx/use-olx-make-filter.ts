import { useEffect, useMemo, useState } from 'react'
import {
  olxLiveApi,
  type OlxAttribute,
  type OlxPrepareContent,
  type OlxVehicleOption,
} from '@/api/olx-live'
import { tenantRequestScope } from '../tenant-request-scope'
import { olxVehicleMakeCode } from './olx-part-autofill'
import { vehicleKey } from './olx-prepare-content'

// One catalogue read across parts in the same cabinet session. A failed read is retryable.
const catalogues = new WeakMap<AbortSignal, Promise<string[]>>()
function readMakes(signal: AbortSignal) {
  const cached = catalogues.get(signal)
  if (cached) return cached
  const pending = olxLiveApi.compatibilityMakes({ signal })
  catalogues.set(signal, pending)
  void pending.catch(() => catalogues.delete(signal))
  return pending
}

function makeOptions(brand: OlxAttribute, names: string[]) {
  const values = new Map(
    brand.values.map((option) => [option.code, option.label]),
  )
  const makes = new Map<string, string>()
  for (const name of names) {
    const code = olxVehicleMakeCode(brand, name)
    // A category may collapse many different makes into "other". Keep those
    // filters distinct, and translate back only when building the draft.
    const key =
      code && code !== 'other' && !makes.has(code) ? code : 'make:' + name
    makes.set(key, name)
    if (!values.has(key)) values.set(key, name)
  }
  const options = Array.from(values, ([code, label]) => ({ code, label }))
  options.sort((a, b) => a.label.localeCompare(b.label, 'uk'))
  return { attribute: { ...brand, values: options }, makes }
}

export function useOlxMakeFilter(
  brand: OlxAttribute | undefined,
  attributes: OlxPrepareContent['attributes'],
  vehicles: readonly OlxVehicleOption[],
) {
  const [filter, setFilter] = useState<string | null>(null)
  const [names, setNames] = useState<string[] | null>([])
  const [attempt, setAttempt] = useState(0)
  const enabled = Boolean(brand)
  const signal = tenantRequestScope.signal
  useEffect(() => {
    if (!enabled) return
    let active = true
    void readMakes(signal).then(
      (items) => {
        if (active && !signal.aborted) setNames(items)
      },
      () => {
        if (active && !signal.aborted) setNames(null)
      },
    )
    return () => {
      active = false
    }
  }, [enabled, signal, attempt])
  const options = useMemo(
    () => brand && makeOptions(brand, names ?? []),
    [brand, names],
  )
  const codes = attributes['car_brand'] ?? []
  const selected = new Set(
    (attributes['compatibility_list'] ?? []).map(vehicleKey),
  )
  const savedMakes = new Set(
    vehicles.filter((v) => selected.has(vehicleKey(v.code))).map((v) => v.make),
  )
  const saved = savedMakes.size === 1 ? [...savedMakes][0] : undefined
  const savedKey =
    saved && options
      ? [...options.makes].find(([, name]) => name === saved)?.[0]
      : undefined
  const key = filter ?? savedKey ?? (codes.length === 1 ? codes[0] : undefined)
  const make =
    key && key !== 'other'
      ? (options?.makes.get(key) ??
        brand?.values.find((v) => v.code === key)?.label)
      : undefined
  function select(value: string[]) {
    const choice = value[0] ?? ''
    setFilter(choice)
    const name = options?.makes.get(choice)
    const code = name && brand ? olxVehicleMakeCode(brand, name) : choice
    return code ? [code] : []
  }
  return {
    key,
    make,
    attribute: options?.attribute,
    select,
    setFilter,
    failed: names === null,
    retry: () => setAttempt((n) => n + 1),
  }
}
