import { defineMessages } from '@/i18n'

/** Problems with the vehicles a part is said to fit. */
export const compatibilityMessages = defineMessages({
  uk: {
    generationYearRange: 'Роки мають бути в межах покоління ({min}–{max}).',
    generationYearMinimum: 'Рік покоління має бути не раніше {min}.',
    generationYearMaximum: 'Рік покоління має бути не пізніше {max}.',
    yearOrder: 'Початковий рік має бути не пізніше кінцевого.',
    chooseMake: 'Оберіть марку.',
    chooseModel: 'Оберіть модель повторно.',
    yearRange: 'Рік — чотири цифри від {min} до {max}.',
  },
  'en-GB': {
    generationYearRange:
      'Years must fall within the generation’s range ({min}–{max}).',
    generationYearMinimum:
      'The year must be {min} or later for this generation.',
    generationYearMaximum:
      'The year must be {max} or earlier for this generation.',
    yearOrder: 'The start year must be on or before the end year.',
    chooseMake: 'Choose a make.',
    chooseModel: 'Choose the model again.',
    yearRange: 'Year must be four digits from {min} to {max}.',
  },
  pl: {
    generationYearRange:
      'Lata muszą należeć do zakresu generacji ({min}–{max}).',
    generationYearMinimum:
      'Rok tej generacji nie może być wcześniejszy niż {min}.',
    generationYearMaximum:
      'Rok tej generacji nie może być późniejszy niż {max}.',
    yearOrder: 'Rok początkowy nie może być późniejszy niż końcowy.',
    chooseMake: 'Wybierz markę.',
    chooseModel: 'Wybierz model ponownie.',
    yearRange: 'Rok to cztery cyfry od {min} do {max}.',
  },
})
