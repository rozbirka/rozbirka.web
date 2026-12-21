import { Check, Trash2 } from 'lucide-react'
import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import {
  olxLiveApi,
  type OlxAttribute,
  type OlxVehicleOption,
} from '@/api/olx-live'
import {
  Button,
  Notice,
  SearchPicker,
  SearchPickerOption,
  SearchPickerOptions,
} from '@/components/app'
import { useT } from '@/i18n'
import { tenantRequestScope } from '../tenant-request-scope'
import { olxLiveMessages } from './olx-live-messages'
import { olxVehicleMakeCode } from './olx-part-autofill'
import { isOlxVehicleCode, vehicleKey } from './olx-prepare-content'

export function OlxCompatibilityPicker({
  value,
  brand,
  brandCode,
  make,
  disabled,
  required,
  error,
  onChange,
}: {
  value: string[]
  brand: OlxAttribute | undefined
  brandCode: string | undefined
  make: string | undefined
  disabled: boolean
  required: boolean
  error: string | undefined
  onChange: (codes: string[], added: OlxVehicleOption[]) => void
}) {
  const t = useT(olxLiveMessages)
  const label = t('compatibilityVehicle')
  const placeholder = make
    ? t('searchBrandModel', { make })
    : t('compatibilityVehicleSearch')
  const minimum = make ? 0 : 2
  const selected = new Set(value.filter(isOlxVehicleCode).map(vehicleKey))
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [search, setSearch] = useState<{
    term: string
    attempt: number
    items: OlxVehicleOption[] | null
  } | null>(null)
  // The text search also matches similar names such as BMW-ALPINA.
  const term = !make ? query.trim() : [make, query.trim()].join(' ').trim()
  const results =
    search?.term === term && search.attempt === attempt
      ? search.items === null
        ? null
        : search.items.filter((option) => {
            if (!brandCode || !brand) return true
            if (make) return option.make === make
            return olxVehicleMakeCode(brand, option.make) === brandCode
          })
      : undefined

  useEffect(() => {
    if (!open || disabled || term.length < minimum) return
    const controller = new AbortController()
    const signal = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    const timer = window.setTimeout(() => {
      if (signal.aborted) return
      void olxLiveApi.compatibilityModels({ q: term }, { signal }).then(
        (items) => {
          if (!signal.aborted) setSearch({ term, attempt, items })
        },
        () => {
          if (!signal.aborted) setSearch({ term, attempt, items: null })
        },
      )
    }, 250)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [attempt, disabled, minimum, open, term])

  function toggle(option: OlxVehicleOption) {
    const key = vehicleKey(option.code)
    const codes = value.filter(isOlxVehicleCode)
    if (selected.has(key)) {
      onChange(
        codes.filter((code) => vehicleKey(code) !== key),
        [],
      )
    } else {
      onChange([...codes, option.code], [option])
    }
  }

  return (
    <SearchPicker
      label={label}
      showLabel
      required={required}
      disabled={disabled}
      error={error}
      placeholder={placeholder}
      resultsLabel={label}
      heading={label}
      count={results?.length ?? '—'}
      hint={t('multipleHint')}
      triggerLabel={
        selected.size
          ? t('selectedVehicles', { count: selected.size })
          : t('choose')
      }
      query={query}
      onQueryChange={setQuery}
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setQuery('')
      }}
      floating
      allowEmptyQuery
    >
      {term.length < minimum ? (
        <p className="rz-caption m-0 p-3">{placeholder}</p>
      ) : results === undefined ? (
        <p className="rz-caption m-0 p-3" role="status">
          {t('loading')}
        </p>
      ) : results === null ? (
        <Notice
          tone="warn"
          action={
            <Button onClick={() => setAttempt((count) => count + 1)}>
              {t('retry')}
            </Button>
          }
        >
          {t('compatibilityVehicleError')}
        </Notice>
      ) : results.length === 0 ? (
        <p className="rz-caption m-0 p-3" role="status">
          {t('noResults')}
        </p>
      ) : (
        <SearchPickerOptions label={label} multiple>
          {results.map((option) => {
            const checked = selected.has(vehicleKey(option.code))
            return (
              <SearchPickerOption
                key={option.code}
                label={option.label}
                selected={checked}
                onSelect={() => toggle(option)}
                aside={
                  checked ? (
                    <Check aria-hidden className="text-app-muted size-4" />
                  ) : null
                }
              >
                {option.label}
              </SearchPickerOption>
            )
          })}
        </SearchPickerOptions>
      )}
    </SearchPicker>
  )
}

export function OlxCompatibilityList({
  value,
  known,
  disabled,
  onChange,
  onResolve,
}: {
  value: string[]
  known: OlxVehicleOption[]
  disabled: boolean
  onChange: (codes: string[]) => void
  onResolve: Dispatch<SetStateAction<OlxVehicleOption[]>>
}) {
  const t = useT(olxLiveMessages)
  if (!value.length) return null

  return (
    <div className="col-span-full grid min-w-0 gap-2">
      {value.length > 1 && (
        <Button
          className="justify-self-end"
          variant="quiet"
          size="sm"
          disabled={disabled}
          onClick={() => onChange([])}
        >
          {t('clearCompatibilityList')} ({value.length})
        </Button>
      )}
      <ul
        aria-label={t('compatibilityVehicle')}
        className="divide-app-line m-0 list-none divide-y rounded-control border border-app-line bg-app-sheet-field p-0"
      >
        {value.map((code, index) => {
          const vehicle = known.find(
            (item) => vehicleKey(item.code) === vehicleKey(code),
          )
          const name = vehicle?.label ?? t('compatibilityVehicleUnknown')
          return (
            <li
              key={code}
              className="flex items-center justify-between gap-2 py-1 pr-1 pl-3"
            >
              {!vehicle && isOlxVehicleCode(code) && (
                <ResolveVehicle code={code} onResolve={onResolve} />
              )}
              <span className="min-w-0 wrap-anywhere">{name}</span>
              <Button
                variant="quiet"
                size="sm"
                disabled={disabled}
                aria-label={t('removeVehicle', { name })}
                onClick={() => onChange(value.filter((_, i) => i !== index))}
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function ResolveVehicle({
  code,
  onResolve,
}: {
  code: string
  onResolve: Dispatch<SetStateAction<OlxVehicleOption[]>>
}) {
  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    void olxLiveApi.compatibilityModels({ code }, { signal }).then(
      (items) => {
        const match = items[0]
        if (!signal.aborted && match)
          onResolve((previous) => [...previous, { ...match, code }])
      },
      () => undefined,
    )
    return () => controller.abort()
  }, [code, onResolve])

  return null
}
