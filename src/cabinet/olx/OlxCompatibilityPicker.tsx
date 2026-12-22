import { Check, X } from 'lucide-react'
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'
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
  known,
  onResolve,
  brand,
  brandCode,
  make,
  disabled,
  required,
  error,
  onChange,
}: {
  value: string[]
  known: OlxVehicleOption[]
  onResolve: Dispatch<SetStateAction<OlxVehicleOption[]>>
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
  const trigger = useRef<HTMLButtonElement>(null)
  const [draft, setDraft] = useState<{
    codes: string[]
    added: OlxVehicleOption[]
  } | null>(null)
  const open = draft !== null
  const selected = new Set(draft?.codes.map(vehicleKey))
  const names = value.map((code) => {
    const vehicle = known.find(
      (item) => vehicleKey(item.code) === vehicleKey(code),
    )
    if (!vehicle) return t('compatibilityVehicleUnknown')
    return make && vehicle.label.startsWith(make + ' ')
      ? vehicle.label.slice(make.length + 1)
      : vehicle.label
  })
  const summary = names.join(', ')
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

  function changeOpen(next: boolean) {
    if (next) {
      // Search focus and typing also request opening. Keep pending checks.
      setDraft((previous) => previous ?? { codes: value, added: [] })
    } else {
      setDraft(null)
      setQuery('')
    }
  }

  function toggle(option: OlxVehicleOption) {
    if (!draft) return
    const key = vehicleKey(option.code)
    const codes = draft.codes.filter(isOlxVehicleCode)
    if (selected.has(key)) {
      setDraft({
        codes: codes.filter((code) => vehicleKey(code) !== key),
        added: draft.added.filter((item) => vehicleKey(item.code) !== key),
      })
    } else {
      setDraft({
        codes: [...codes, option.code],
        added: [...draft.added, option],
      })
    }
  }

  function apply() {
    if (!draft) return
    if (
      draft.codes.length !== value.length ||
      draft.codes.some((code, i) => code !== value[i])
    ) {
      onChange(draft.codes, draft.added)
    }
    changeOpen(false)
    trigger.current?.focus()
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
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
        triggerRef={trigger}
        triggerLabel={
          summary ? <span title={summary}>{summary}</span> : t('choose')
        }
        clearSelection={
          value.length && !disabled
            ? {
                label: t('clearCompatibilityList'),
                onClear: () => onChange([], []),
              }
            : undefined
        }
        query={query}
        onQueryChange={setQuery}
        open={open}
        onOpenChange={changeOpen}
        footer={
          <Button variant="primary" className="w-full" onClick={apply}>
            {t('applyVehicles')}
          </Button>
        }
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
                  active={checked}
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
      <OlxCompatibilityList
        value={value}
        known={known}
        disabled={disabled}
        onResolve={onResolve}
        onChange={(codes) => onChange(codes, [])}
      />
    </div>
  )
}

function OlxCompatibilityList({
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
    <ul
      aria-label={t('compatibilityVehicle')}
      className="m-0 flex min-w-0 list-none flex-wrap gap-1.5 p-0"
    >
      {value.map((code, index) => {
        const vehicle = known.find(
          (item) => vehicleKey(item.code) === vehicleKey(code),
        )
        const name = vehicle?.label ?? t('compatibilityVehicleUnknown')
        return (
          <li key={code} className="min-w-0 max-w-full">
            {!vehicle && isOlxVehicleCode(code) && (
              <ResolveVehicle code={code} onResolve={onResolve} />
            )}
            <span className="border-brand/50 bg-brand-soft text-app-strong flex max-w-full items-center gap-1 rounded-full border px-2.5 py-1 text-caption font-semibold">
              <span className="min-w-0 wrap-anywhere">{name}</span>
              {!disabled && (
                <button
                  type="button"
                  className="text-brand-text hover:bg-brand-soft hover:text-app-strong -my-1 -mr-2 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full pointer-coarse:size-11"
                  aria-label={t('removeVehicle', { name })}
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              )}
            </span>
          </li>
        )
      })}
    </ul>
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
