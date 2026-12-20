import type {
  OlxAttribute,
  OlxLivePublication,
  OlxPrepareContent,
} from '@/api/olx-live'

export const emptyOlxContent: OlxPrepareContent = {
  publicDescription: '',
  categoryId: null,
  categoryConfirmed: false,
  attributes: {},
  advertiserType: '',
  contactName: '',
  contactPhone: '',
  cityId: null,
  districtId: null,
}

export function isCompatibilityWithoutOptions(attribute: OlxAttribute) {
  return attribute.code === 'compatibility_list' && !attribute.values.length
}

export function hasAttributeValue(values: string[] = []) {
  return values.some((value) => value.trim() !== '')
}

export function isOlxVehicleCode(value: string) {
  return /^[ou]rn:olxua:vehicleparts:model:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(
    value.trim(),
  )
}

export function vehicleKey(code: string) {
  return code.trim().toLowerCase().replace(/^urn:/, 'orn:')
}

export function hasInvalidOlxCompatibility(values: string[] = []) {
  const selected = values.filter((value) => value.trim())
  return (
    selected.length > 100 ||
    new Set(selected.map(vehicleKey)).size !== selected.length ||
    !selected.every(isOlxVehicleCode)
  )
}

export function canPrepareOlxDraft(publication: OlxLivePublication) {
  return (
    !publication.advertId && ['draft', 'rejected'].includes(publication.state)
  )
}
