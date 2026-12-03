import { useId, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button, Field, Notice, TextInput } from '@/components/app'
import { cn } from '@/lib/utils'
import { useLocale, useT } from '@/i18n'
import { VehicleEquipmentFields } from '../cars/VehicleEquipmentFields'
import { partFormMessages } from './part-form-messages'
import {
  emptyRow,
  rowProblem,
  yearFromText,
  yearToText,
  type CompatibilityRow,
} from './compatibility-rows'

/** Vehicle rows shared by the create and edit forms. */
export function CompatibilityRows({
  rows,
  setRows,
  precedingRows = 0,
  shouldValidate,
  disabled = false,
}: {
  rows: CompatibilityRow[]
  setRows: (rows: CompatibilityRow[]) => void
  precedingRows?: number
  shouldValidate?: (row: CompatibilityRow) => boolean
  disabled?: boolean
}) {
  const t = useT(partFormMessages)
  const nextKey = useRef(0)
  const keyPrefix = useId()
  return (
    <fieldset
      className="m-0 grid min-w-0 gap-2.5 border-0 p-0"
      disabled={disabled}
    >
      {rows.map((row, index) => (
        <CompatibilityRowCard
          key={row.key}
          index={precedingRows + index + 1}
          row={row}
          validate={shouldValidate?.(row) ?? true}
          disabled={disabled}
          onChange={(patch) =>
            setRows(
              rows.map((item) =>
                item.key === row.key ? { ...item, ...patch } : item,
              ),
            )
          }
          onRemove={() => setRows(rows.filter((item) => item.key !== row.key))}
        />
      ))}
      <Button
        className="w-full justify-center border-dashed"
        onClick={() => {
          const row = emptyRow(`${keyPrefix}-${++nextKey.current}`)
          setRows([...rows, row])
        }}
        type="button"
      >
        <Plus aria-hidden />
        {t('addCar')}
      </Button>
    </fieldset>
  )
}

/** One optional vehicle in the compatibility list. */
export function CompatibilityRowCard({
  index,
  onChange,
  onRemove,
  row,
  validate = true,
  disabled = false,
}: {
  index: number
  onChange: (patch: Partial<CompatibilityRow>) => void
  onRemove: () => void
  row: CompatibilityRow
  validate?: boolean
  disabled?: boolean
}) {
  const [yearsOpen, setYearsOpen] = useState(() =>
    Boolean(yearFromText(row).trim() || yearToText(row).trim()),
  )
  const t = useT(partFormMessages)
  const { locale } = useLocale()
  const problem = validate ? rowProblem(row, locale) : null
  const title = t('vehicleN', { n: index })
  return (
    <section aria-label={title} className="rz-inset grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <h4 className="rz-eyebrow m-0">{title}</h4>
        <Button onClick={onRemove} size="sm" type="button" variant="quiet">
          <X aria-hidden />
          {t('remove')}
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <VehicleEquipmentFields
          row={row}
          onChange={onChange}
          disabled={disabled}
        />
      </div>
      <details
        open={yearsOpen}
        onToggle={(event) => setYearsOpen(event.currentTarget.open)}
      >
        <summary className="rz-caption cursor-pointer">
          {t('narrowYears')}
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label={t('yearFrom')}>
            <TextInput
              inputMode="numeric"
              onChange={(event) => onChange({ yearFrom: event.target.value })}
              value={yearFromText(row)}
            />
          </Field>
          <Field label={t('yearTo')}>
            <TextInput
              inputMode="numeric"
              onChange={(event) => onChange({ yearTo: event.target.value })}
              value={yearToText(row)}
            />
          </Field>
        </div>
      </details>

      {problem === null ? null : <Notice tone="danger">{problem}</Notice>}
    </section>
  )
}

/**
 * What each condition means for a buyer. The label alone is a guess; the line
 * under it is what stops "задовільний" and "на запчастини" being used
 * interchangeably.
 */
const CONDITION_HINTS: Record<string, 'hintGood' | 'hintFair' | 'hintScrap'> = {
  good: 'hintGood',
  fair: 'hintFair',
  scrap: 'hintScrap',
}

export function ConditionTile({
  label,
  onPick,
  picked,
  value,
}: {
  label: string
  onPick: () => void
  picked: boolean
  value: string
}) {
  const t = useT(partFormMessages)
  const meaning = CONDITION_HINTS[value]
  const hintId = useId()
  return (
    <button
      aria-checked={picked}
      aria-describedby={hintId}
      aria-label={label}
      className={cn(
        'rz-choice-card w-full bg-transparent text-left',
        picked && 'border-brand bg-brand-soft',
      )}
      onClick={onPick}
      role="radio"
      type="button"
    >
      <span
        aria-hidden
        className={cn('rz-radio mt-0.5 shrink-0', picked && 'border-brand')}
      >
        {picked ? <span className="bg-brand size-1.5 rounded-full" /> : null}
      </span>
      <span className="grid min-w-0 gap-1">
        <span className="font-semibold text-app-strong">{label}</span>
        <span className="rz-caption text-pretty" id={hintId}>
          {meaning ? t(meaning) : null}
        </span>
      </span>
    </button>
  )
}
