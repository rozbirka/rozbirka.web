import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { equipmentApi, type VehicleEquipmentSelection } from '@/api/equipment'
import {
  Button,
  Notice,
  SearchPicker,
  SearchPickerOption,
  SearchPickerOptions,
} from '@/components/app'
import { appMessages } from '@/components/app/app-messages'
import { useT } from '@/i18n'
import { partFormMessages } from '../parts/part-form-messages'
import { carFormMessages } from './car-form-messages'

async function loadMakes(query: string, signal: AbortSignal) {
  const types = await equipmentApi.types({ signal })
  const passengerCar = types.find((type) => type.code === 'passenger_car')
  return passengerCar
    ? equipmentApi.makes(passengerCar.id, query, { signal })
    : []
}

function EquipmentPicker<T extends { id: string; name: string }>({
  label,
  placeholder,
  disabled = false,
  selectedId,
  selectedName,
  load,
  onSelect,
  clear,
  required = false,
}: {
  label: string
  placeholder: string
  disabled?: boolean
  selectedId?: string | undefined
  selectedName: string
  load: (query: string, signal: AbortSignal) => Promise<T[]>
  onSelect: (option: T) => void
  clear?: { label: string; onSelect: () => void }
  required?: boolean
}) {
  const t = useT(carFormMessages)
  const app = useT(appMessages)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const term = query.trim()
  const [result, setResult] = useState<{
    term: string
    load: typeof load
    items: T[] | null
  } | null>(null)
  const current = result?.term === term && result.load === load ? result : null

  useEffect(() => {
    if (!open || disabled) return
    const controller = new AbortController()
    const timer = window.setTimeout(
      () => {
        void load(term, controller.signal).then(
          (items) => {
            if (!controller.signal.aborted) setResult({ term, load, items })
          },
          () => {
            if (!controller.signal.aborted)
              setResult({ term, load, items: null })
          },
        )
      },
      term ? 150 : 0,
    )
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [disabled, load, open, term])

  const changeOpen = (next: boolean) => {
    setOpen(next)
    if (!next) {
      setQuery('')
      setResult(null)
    }
  }
  return (
    <SearchPicker
      label={label}
      triggerLabel={selectedName || placeholder}
      placeholder={t('searchIn', { label })}
      heading={label}
      resultsLabel={label}
      count={current?.items?.length ?? '…'}
      disabled={disabled}
      open={open}
      query={query}
      onOpenChange={changeOpen}
      onQueryChange={setQuery}
      showLabel
      required={required}
      allowEmptyQuery
      floating
      footer={
        clear && selectedId ? (
          <Button
            size="sm"
            variant="quiet"
            onClick={() => {
              clear.onSelect()
              changeOpen(false)
            }}
          >
            {clear.label}
          </Button>
        ) : undefined
      }
    >
      {current === null ? (
        <p role="status" className="rz-muted m-0 px-4 py-6 text-center">
          {t('loadingList')}
        </p>
      ) : current.items === null ? (
        <Notice tone="danger">{t('listFailed')}</Notice>
      ) : current.items.length === 0 ? (
        <p role="status" className="rz-muted m-0 px-4 py-6 text-center">
          {app('noMatchingOptions')}
        </p>
      ) : (
        <SearchPickerOptions label={label}>
          {current.items.map((option) => (
            <SearchPickerOption
              key={option.id}
              label={option.name}
              selected={option.id === selectedId}
              aside={
                option.id === selectedId ? (
                  <Check aria-hidden className="text-app-muted size-4" />
                ) : null
              }
              onSelect={() => {
                onSelect(option)
                changeOpen(false)
              }}
            >
              <span className="rz-strong block break-words font-medium">
                {option.name}
              </span>
            </SearchPickerOption>
          ))}
        </SearchPickerOptions>
      )}
    </SearchPicker>
  )
}

export function VehicleEquipmentFields({
  row,
  onChange,
  disabled = false,
  required = false,
  beforeGeneration,
}: {
  row: VehicleEquipmentSelection
  onChange: (patch: Partial<VehicleEquipmentSelection>) => void
  disabled?: boolean
  required?: boolean
  /** Rendered between model and generation, to keep required fields together. */
  beforeGeneration?: ReactNode
}) {
  const car = useT(carFormMessages)
  const makeId = row.makeId
  const loadModels = useCallback(
    (query: string, signal: AbortSignal) =>
      makeId
        ? equipmentApi.models(makeId, query, { signal })
        : Promise.resolve([]),
    [makeId],
  )
  const modelId = row.modelId
  const loadGenerations = useCallback(
    async (query: string, signal: AbortSignal) => {
      if (!modelId) return []
      const options = await equipmentApi.generations(modelId, { signal })
      const term = query.toLocaleLowerCase()
      return options.filter((option) =>
        option.name.toLocaleLowerCase().includes(term),
      )
    },
    [modelId],
  )
  const t = useT(partFormMessages)
  return (
    <>
      <EquipmentPicker
        label={car('makeLabel')}
        placeholder={car('pickMake')}
        load={loadMakes}
        disabled={disabled}
        required={required}
        selectedName={row.brand}
        selectedId={row.makeId}
        onSelect={(option) => {
          if (option.id === row.makeId) return
          onChange({
            brand: option.name,
            equipmentTypeId: option.equipmentTypeId,
            makeId: option.id,
            model: '',
            modelId: undefined,
            generation: '',
            generationId: undefined,
            generationYearFrom: null,
            generationYearTo: null,
          })
        }}
      />
      <EquipmentPicker
        key={makeId}
        label={car('modelLabel')}
        placeholder={car('pickModel')}
        disabled={disabled || !makeId}
        required={required}
        load={loadModels}
        selectedName={row.model}
        selectedId={row.modelId}
        onSelect={(option) => {
          if (option.id === modelId) return
          onChange({
            model: option.name,
            modelId: option.id,
            generation: '',
            generationId: undefined,
            generationYearFrom: null,
            generationYearTo: null,
          })
        }}
      />
      {beforeGeneration}
      <EquipmentPicker
        key={modelId}
        label={t('generation')}
        placeholder={t('anyGeneration')}
        disabled={disabled || !modelId}
        load={loadGenerations}
        selectedName={row.generation ?? ''}
        selectedId={row.generationId}
        onSelect={(option) =>
          onChange({
            generation: option.name,
            generationId: option.id,
            generationYearFrom: option.yearFrom ?? null,
            generationYearTo: option.yearTo ?? null,
          })
        }
        clear={{
          label: t('anyGeneration'),
          onSelect: () =>
            onChange({
              generation: '',
              generationId: undefined,
              generationYearFrom: null,
              generationYearTo: null,
            }),
        }}
      />
    </>
  )
}
