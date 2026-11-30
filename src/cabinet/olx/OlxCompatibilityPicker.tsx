import { useEffect, useState } from 'react'
import { olxLiveApi, type OlxVehicleOption } from '@/api/olx-live'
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
import { isOlxVehicleCode } from './olx-prepare-content'

export function OlxCompatibilityPicker({
  value,
  suggested,
  selected,
  disabled,
  required,
  error,
  onChange,
  onResolve,
}: {
  value: string[]
  suggested: OlxVehicleOption | null | undefined
  selected: OlxVehicleOption | null
  disabled: boolean
  required: boolean
  error: string | undefined
  onChange: (vehicle: OlxVehicleOption | null) => void
  onResolve: (vehicle: OlxVehicleOption) => void
}) {
  const t = useT(olxLiveMessages)
  const label = t('compatibilityVehicle')
  const code = value.length === 1 ? value[0] : undefined
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [search, setSearch] = useState<{
    term: string
    attempt: number
    items: OlxVehicleOption[] | null
  } | null>(null)
  const term = query.trim()
  const currentLabel =
    selected?.code === code
      ? selected?.label
      : suggested?.code === code
        ? suggested?.label
        : undefined
  const results =
    search?.term === term && search.attempt === attempt
      ? search.items
      : undefined

  useEffect(() => {
    if (!code || currentLabel || !isOlxVehicleCode(code)) return
    const controller = new AbortController()
    const signal = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    void olxLiveApi.compatibilityModels({ code }, { signal }).then(
      (items) => {
        const match = items[0]
        if (!signal.aborted && match) onResolve({ ...match, code })
      },
      () => undefined,
    )
    return () => controller.abort()
  }, [code, currentLabel, onResolve])

  useEffect(() => {
    if (!open || disabled || term.length < 2) return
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
  }, [attempt, disabled, open, term])

  function select(option: OlxVehicleOption | null) {
    onChange(option)
    setOpen(false)
    setQuery('')
  }

  return (
    <SearchPicker
      label={label}
      showLabel
      required={required}
      disabled={disabled}
      error={error}
      placeholder={t('compatibilityVehicleSearch')}
      resultsLabel={label}
      heading={label}
      count={results?.length ?? '—'}
      triggerLabel={
        currentLabel ??
        t(value.length ? 'compatibilityVehicleUnknown' : 'choose')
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
      footer={
        value.length > 0 && (
          <Button variant="quiet" onClick={() => select(null)}>
            {t('clearCompatibilityList')}
          </Button>
        )
      }
    >
      {term.length < 2 ? (
        <p className="rz-caption m-0 p-3">{t('compatibilityVehicleSearch')}</p>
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
        <SearchPickerOptions label={label}>
          {results.map((option) => (
            <SearchPickerOption
              key={option.code}
              label={option.label}
              selected={option.code === code}
              onSelect={() => select(option)}
              aside={null}
            >
              {option.label}
            </SearchPickerOption>
          ))}
        </SearchPickerOptions>
      )}
    </SearchPicker>
  )
}
