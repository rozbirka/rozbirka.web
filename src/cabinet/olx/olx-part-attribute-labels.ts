import { translate, type Locale } from '@/i18n'
import { conditionLabel } from '../parts/part-labels'
import { olxAdvertDetailsMessages } from './olx-advert-details-messages'
import { olxImportMessages } from './olx-import-messages'

export function olxPartAttributeLabel(
  code: string,
  label: string,
  locale: Locale,
) {
  switch (code) {
    case 'state':
      return translate(olxImportMessages, locale, 'condition')
    case 'parts_type':
      return translate(olxImportMessages, locale, 'partType')
    case 'part_number':
      return translate(olxImportMessages, locale, 'oem')
    case 'part_num':
      return translate(olxAdvertDetailsMessages, locale, 'partNumber')
    case 'car_brand':
      return translate(olxAdvertDetailsMessages, locale, 'make')
    case 'compatibility_list':
      return translate(olxAdvertDetailsMessages, locale, 'compatibility')
    default:
      return label
  }
}

export function olxPartAttributeValue(
  code: string,
  value: string,
  locale: Locale,
) {
  if (code === 'state') return conditionLabel(value, locale)
  if (code === 'parts_type') {
    switch (value.toLowerCase()) {
      case 'original':
        return translate(olxAdvertDetailsMessages, locale, 'original')
      case 'analog':
      case 'analogue':
      case 'replacement':
        return translate(olxAdvertDetailsMessages, locale, 'aftermarket')
    }
  }
  return value
}
