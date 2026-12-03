import type { VehicleEquipmentSelection } from '@/api/equipment'
import type { PartCompatibilityInput, PartCompatibilityItem } from '@/api/parts'
import { SOURCE_LOCALE, translate, type Locale } from '@/i18n'
import { compatibilityMessages } from './compatibility-messages'

/** Years the catalogue could plausibly mean. */
export const YEAR_MIN = 1950
export const YEAR_MAX = new Date().getFullYear() + 2

/** A selected catalog vehicle, with labels for form and draft display. */
export interface CompatibilityRow extends VehicleEquipmentSelection {
  key: string
  yearFrom?: string
  yearTo?: string
  /** Legacy drafts stored an exact year in this field. */
  year?: string
}

export const emptyRow = (key: string): CompatibilityRow => ({
  key,
  brand: '',
  model: '',
  yearFrom: '',
  yearTo: '',
})

export const yearFromText = (row: CompatibilityRow) =>
  row.yearFrom ?? row.year ?? ''
export const yearToText = (row: CompatibilityRow) =>
  row.yearTo ?? row.year ?? ''

export const isBlankRow = (row: CompatibilityRow): boolean =>
  row.brand === '' &&
  row.model === '' &&
  !row.generation &&
  yearFromText(row).trim() === '' &&
  yearToText(row).trim() === ''

const filledRows = (rows: CompatibilityRow[]): CompatibilityRow[] =>
  rows.filter((row) => !isBlankRow(row))

const year = (value: string): number | null => {
  const text = value.trim()
  if (!/^\d{4}$/.test(text)) return null
  const parsed = Number(text)
  return parsed >= YEAR_MIN && parsed <= YEAR_MAX ? parsed : null
}

/** What is wrong with a row. A row nobody touched is not a row yet. */
export function rowProblem(
  row: CompatibilityRow,
  locale: Locale = SOURCE_LOCALE,
): string | null {
  if (isBlankRow(row)) return null
  if (row.brand === '')
    return translate(compatibilityMessages, locale, 'chooseMake')
  const fromText = yearFromText(row)
  const toText = yearToText(row)
  const from = year(fromText)
  const to = year(toText)
  if ((fromText.trim() && from === null) || (toText.trim() && to === null))
    return translate(compatibilityMessages, locale, 'yearRange', {
      min: String(YEAR_MIN),
      max: String(YEAR_MAX),
    })
  if (from !== null && to !== null && from > to)
    return translate(compatibilityMessages, locale, 'yearOrder')
  const generationProblem = generationYearProblem(row, [from, to], locale)
  if (generationProblem) return generationProblem
  // A draft made before catalog IDs were stored needs a fresh selection.
  if (!row.makeId || !row.equipmentTypeId)
    return translate(compatibilityMessages, locale, 'chooseMake')
  if (row.model && !row.modelId)
    return translate(compatibilityMessages, locale, 'chooseModel')
  return null
}

export function generationYearProblem(
  row: VehicleEquipmentSelection,
  years: (number | null)[],
  locale: Locale,
): string | null {
  if (row.generationId) {
    const min = row.generationYearFrom ?? null
    const max = row.generationYearTo ?? null
    if (
      years.some(
        (value) =>
          value !== null &&
          ((min !== null && value < min) || (max !== null && value > max)),
      )
    ) {
      if (min !== null && max !== null)
        return translate(compatibilityMessages, locale, 'generationYearRange', {
          min: String(min),
          max: String(max),
        })
      if (min !== null)
        return translate(
          compatibilityMessages,
          locale,
          'generationYearMinimum',
          { min: String(min) },
        )
      if (max !== null)
        return translate(
          compatibilityMessages,
          locale,
          'generationYearMaximum',
          { max: String(max) },
        )
    }
  }
  return null
}

export function rowsProblem(
  rows: CompatibilityRow[],
  locale: Locale = SOURCE_LOCALE,
): string | null {
  for (const row of rows) {
    const problem = rowProblem(row, locale)
    if (problem !== null) return problem
  }
  return null
}

export function compatibilityInputs(
  rows: CompatibilityRow[],
): PartCompatibilityInput[] {
  return filledRows(rows).map((row) => {
    if (!row.equipmentTypeId || !row.makeId || (row.model && !row.modelId))
      throw new Error('Compatibility needs a catalog selection')
    return {
      equipmentTypeId: row.equipmentTypeId,
      makeId: row.makeId,
      modelId: row.modelId ?? null,
      ...(row.generationId ? { generationId: row.generationId } : {}),
      yearFrom: year(yearFromText(row)),
      yearTo: year(yearToText(row)),
    }
  })
}

export function isEditableCompatibility(item: PartCompatibilityItem): boolean {
  return item.isEditable ?? item.evidenceType?.toLowerCase() === 'manual'
}

export function isDonorCompatibility(item: PartCompatibilityItem): boolean {
  return item.evidenceType?.toLowerCase() === 'donorobservation'
}

function storedRow(item: PartCompatibilityItem): CompatibilityRow {
  return {
    key: item.id,
    equipmentTypeId: item.equipmentTypeId,
    ...(item.makeId ? { makeId: item.makeId } : {}),
    modelId: item.modelId ?? undefined,
    generationId: item.generationId ?? undefined,
    brand: item.makeName ?? '',
    model: item.modelName ?? '',
    generation: item.generationName ?? '',
    yearFrom: item.yearFrom == null ? '' : String(item.yearFrom),
    yearTo: item.yearTo == null ? '' : String(item.yearTo),
  }
}

export function editableCompatibility(items: PartCompatibilityItem[]) {
  return new Map(
    items
      .filter(isEditableCompatibility)
      .map((item) => [item.id, { item, row: storedRow(item) }]),
  )
}

export function replacementCompatibilityInputs(
  rows: CompatibilityRow[],
  initial: ReturnType<typeof editableCompatibility>,
): PartCompatibilityInput[] {
  return rows.flatMap((row) => {
    const original = initial.get(row.key)
    if (original?.row !== row) return compatibilityInputs([row])
    const { item } = original
    return [
      {
        equipmentTypeId: item.equipmentTypeId,
        makeId: item.makeId,
        modelId: item.modelId,
        generationId: item.generationId ?? null,
        yearFrom: item.yearFrom ?? null,
        yearTo: item.yearTo ?? null,
      },
    ]
  })
}

export function matchesSavedCompatibility(
  items: PartCompatibilityItem[],
  inputs: PartCompatibilityInput[],
): boolean {
  const key = (input: PartCompatibilityInput) =>
    JSON.stringify([
      input.equipmentTypeId,
      input.makeId ?? null,
      input.modelId ?? null,
      input.generationId ?? null,
      input.yearFrom ?? null,
      input.yearTo ?? null,
    ])
  const saved = new Set(items.filter(isEditableCompatibility).map(key))
  const expected = new Set(inputs.map(key))
  return (
    saved.size === expected.size &&
    [...expected].every((item) => saved.has(item))
  )
}
