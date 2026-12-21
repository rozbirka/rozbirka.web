import type {
  OlxAttribute,
  OlxCategory,
  OlxPrepareContent,
  OlxVehicleOption,
} from '@/api/olx-live'
import type { PartCompatibilityItem, PartDetail } from '@/api/parts'
import {
  isCompatibilityWithoutOptions,
  vehicleKey,
} from './olx-prepare-content'

export type OlxAutofillPart = Pick<
  PartDetail,
  | 'name'
  | 'categoryId'
  | 'condition'
  | 'oemCode'
  | 'externalCode'
  | 'partType'
  | 'carBrand'
  | 'compatCarBrand'
>

export function initialOlxCategory(
  mappedId: number | undefined,
  categories: readonly OlxCategory[],
  suggestions: readonly OlxCategory[],
  partName: string,
) {
  if (mappedId && categories.some(({ id }) => id === mappedId)) return mappedId
  const name = categoryWords(partName).join(' ')
  const directMatches = categories.filter((category) =>
    categoryPrefixes(category.name).some(
      (prefix) => name === prefix || name.startsWith(`${prefix} `),
    ),
  )
  if (directMatches.length === 1) return directMatches[0]!.id

  const suggested = new Set(
    suggestions
      .map(({ id }) => id)
      .filter((id) => categories.some((category) => category.id === id)),
  )
  return suggested.size === 1 ? (suggested.values().next().value ?? null) : null
}

function categoryWords(name: string) {
  return (
    name
      .normalize('NFKC')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  )
}

function categoryPrefixes(name: string) {
  const alternate = /^(.*?)\(([^()]+)\)$/u.exec(name.trim())
  const words = categoryWords(alternate?.[1] ?? name)
  if (words.length < 2) return []

  const phrases = [words.join(' ')]
  if (words.length === 2) {
    const [first, second] = words
    phrases.push(`${second} ${first}`)
    const alias = categoryWords(alternate?.[2] ?? '')
    if (alias.length === 1)
      phrases.push(`${first} ${alias[0]}`, `${alias[0]} ${first}`)
  }
  return phrases
}

export function fillOlxAttributes(
  part: OlxAutofillPart,
  compatibility: readonly PartCompatibilityItem[],
  attributes: readonly OlxAttribute[],
  current: OlxPrepareContent['attributes'],
  suggestedVehicles: readonly OlxVehicleOption[],
) {
  const result = { ...current }
  const condition = part.condition?.trim().toLowerCase()
  const state =
    condition === 'new'
      ? 'new'
      : ['good', 'fair', 'refurbished'].includes(condition ?? '')
        ? 'used'
        : null
  const oem = part.oemCode?.trim()
  const providerHasOemField = attributes.some(
    ({ code }) => code === 'part_number',
  )
  const externalCode = part.externalCode?.trim()
  const partCode = externalCode?.length
    ? externalCode
    : providerHasOemField
      ? undefined
      : oem
  const makes = compatibility
    .filter(
      ({ verificationStatus }) =>
        verificationStatus?.toLowerCase() === 'verified',
    )
    .map(({ makeName }) => makeName?.trim())
    .filter((name): name is string => Boolean(name))
  const compatibilityMake = part.compatCarBrand?.trim()
  const sourceMake = compatibilityMake?.length
    ? compatibilityMake
    : part.carBrand?.trim()
  if (makes.length === 0 && sourceMake) makes.push(sourceMake)
  const partType = part.partType?.trim()

  for (const attribute of attributes) {
    if (Object.hasOwn(result, attribute.code)) continue
    let values: string[]
    switch (attribute.code) {
      case 'state':
        values =
          state && attribute.values.some(({ code }) => code === state)
            ? [state]
            : []
        break
      case 'parts_type':
        values = matchingOptions(attribute, [
          partType?.length ? partType : 'original',
        ])
        break
      case 'car_brand': {
        // Model suggestions carry all their makes. Only infer a standalone brand when there are no models.
        const candidates = matchingOptions(attribute, makes)
        values =
          suggestedVehicles.length &&
          attributes.some(isCompatibilityWithoutOptions)
            ? []
            : attribute.multiple || candidates.length === 1
              ? candidates
              : []
        break
      }
      case 'part_num':
      case 'part_number': {
        const value = attribute.code === 'part_num' ? partCode : oem
        values =
          value &&
          !attribute.numeric &&
          !attribute.values.length &&
          (attribute.max == null || value.length <= attribute.max)
            ? [value]
            : []
        break
      }
      default:
        values = []
    }
    if (values.length === 1 || (attribute.multiple && values.length > 1))
      result[attribute.code] = values
  }
  return fillMissingVehicles(result, attributes, suggestedVehicles)
}

export function olxVehicleMakeCode(attribute: OlxAttribute, make: string) {
  return (
    matchingOptions(attribute, [make])[0] ??
    attribute.values.find(({ code }) => code === 'other')?.code
  )
}

export function mergeOlxVehicles(
  known: OlxVehicleOption[],
  added: OlxVehicleOption[],
) {
  if (!added.length) return known
  const byCode = new Map(
    known.map((vehicle) => [vehicleKey(vehicle.code), vehicle]),
  )
  for (const vehicle of added) byCode.set(vehicleKey(vehicle.code), vehicle)
  return [...byCode.values()]
}

export function withOlxVehicles(
  current: OlxPrepareContent['attributes'],
  brand: OlxAttribute | undefined,
  codes: string[],
  known: readonly OlxVehicleOption[],
): OlxPrepareContent['attributes'] {
  const next = { ...current, compatibility_list: codes }
  if (!brand) return next
  const byCode = new Map(
    known.map((vehicle) => [vehicleKey(vehicle.code), vehicle]),
  )
  const vehicles = codes.map((code) => byCode.get(vehicleKey(code)))
  // While saved model labels are loading, retain makes that we cannot reconstruct yet.
  const makes = new Set<string>(
    vehicles.some((v) => !v) ? current['car_brand'] : [],
  )
  for (const vehicle of vehicles) {
    const code = vehicle && olxVehicleMakeCode(brand, vehicle.make)
    if (code) makes.add(code)
  }
  return {
    ...next,
    car_brand: brand.multiple ? [...makes] : [...makes].slice(0, 1),
  }
}

export function fillMissingVehicles(
  current: OlxPrepareContent['attributes'],
  attributes: readonly OlxAttribute[],
  vehicles: readonly OlxVehicleOption[],
): OlxPrepareContent['attributes'] {
  if (
    !vehicles.length ||
    Object.hasOwn(current, 'compatibility_list') ||
    !attributes.some(isCompatibilityWithoutOptions)
  )
    return current

  const brand = attributes.find((attr) => attr.code === 'car_brand')
  const selected = current['car_brand']
  const matches =
    brand && selected
      ? vehicles.filter((vehicle) => {
          const make = olxVehicleMakeCode(brand, vehicle.make)
          return make && selected.includes(make)
        })
      : vehicles
  if (!matches.length) return current
  return withOlxVehicles(
    current,
    brand,
    matches.map((v) => v.code),
    matches,
  )
}

function optionKey(value: string) {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
}

function matchingOptions(attribute: OlxAttribute, names: readonly string[]) {
  const values = new Set<string>()
  for (const name of names) {
    const key = optionKey(name)
    const options = attribute.values.filter(
      ({ code, label }) => optionKey(code) === key || optionKey(label) === key,
    )
    if (options.length === 1) values.add(options[0]!.code)
  }
  return [...values]
}
