import { expect, it } from 'vitest'
import {
  conditionLabel,
  conditionPhrase,
  historyDetails,
  historyLabel,
  originLabel,
  partStatusPresentation,
  sourceLabel,
  unitLabel,
} from './part-labels'
import {
  compatibilityInputs,
  rowProblem,
  YEAR_MAX,
  YEAR_MIN,
} from './compatibility-rows'

it('translates all current part history event names', () => {
  expect(historyLabel('reservationcancelled')).toBe('Резерв скасовано')
  expect(historyLabel('added')).toBe('Додано')
})

it('shows the immutable released shelf path in sale history without exposing ids', () => {
  const raw = JSON.stringify({
    quantity: 1,
    released_placements: [
      {
        warehouse_name: 'Main',
        zone_name: 'Body',
        section_name: 'B',
        shelf_name: 'B1',
        shelf_id: 'private-id',
      },
    ],
  })
  expect(historyDetails(raw)).toEqual([
    'кількість 1',
    'Звільнено місце: Main → Body → B → B1',
  ])
  expect(historyDetails(raw, 'en-GB')).toEqual([
    'quantity 1',
    'Location released: Main → Body → B → B1',
  ])
  expect(historyDetails(raw, 'pl')).toEqual([
    'ilość 1',
    'Zwolniono miejsce: Main → Body → B → B1',
  ])
  expect(historyDetails('{"released_placements":[null,3,{}]}')).toEqual([])
})

it.each([
  [null, '1000'],
  ['USD', '1000\u00a0$'],
  ['CAD', '1000\u00a0CAD'],
])(
  'shows a single price in sale history with currency %s',
  (currency, price) => {
    expect(
      historyDetails(
        '{"quantity":1,"unit_price":1000,"total_price":1000}',
        'uk',
        currency,
      ),
    ).toEqual(['кількість 1', `ціна ${price}`])
  },
)

it('translates filter vocabulary regardless of server casing', () => {
  expect(conditionLabel('Good')).toBe('Хороший')
  expect(conditionLabel('Fair')).toBe('Задовільний')
  expect(conditionLabel('Scrap')).toBe('На запчастини')
  expect(originLabel('Car', 'Car')).toBe('З авто')
  expect(originLabel('Batch', 'Batch')).toBe('З партії')
})

it('says the vocabulary in the interface language when given one', () => {
  expect(conditionLabel('Good', 'en-GB')).toBe('Good')
  expect(conditionPhrase('scrap', 'en-GB')).toBe('For parts')
  expect(conditionPhrase('fair', 'pl')).toBe('Zadowalający stan')
  expect(originLabel('batch', 'batch', 'en-GB')).toBe('From an intake')
  expect(originLabel('free', 'Free', 'en-GB')).toBe('Free')
  expect(sourceLabel('car', 'pl')).toBe('Auto')
  expect(sourceLabel('other', 'en-GB')).toBe('Source unavailable')
  expect(partStatusPresentation('reserved', 'en-GB')).toEqual({
    label: 'Reserved',
    tone: 'warn',
  })
  expect(historyLabel('reservation_cancelled', 'en-GB')).toBe(
    'Reservation cancelled',
  )
  expect(historyLabel('mystery', 'en-GB')).toBe('mystery')
  expect(
    historyDetails('{"quantity":2,"unit_price":5,"bin_code":"A1"}', 'en-GB'),
  ).toEqual(['quantity 2', 'price 5', 'bin code A1'])
  expect(historyDetails('{"quantity":2}')).toEqual(['кількість 2'])
})

it('reads the stored pieces unit in each language and leaves others alone', () => {
  expect(unitLabel('шт')).toBe('шт')
  expect(unitLabel('шт', 'en-GB')).toBe('pcs')
  expect(unitLabel(null, 'pl')).toBe('szt.')
  expect(unitLabel('kg', 'en-GB')).toBe('kg')
})

it('words compatibility problems per locale', () => {
  const row = { key: 'r', brand: 'Ford', model: '', year: '19' }
  expect(rowProblem(row)).toBe(
    `Рік — чотири цифри від ${String(YEAR_MIN)} до ${String(YEAR_MAX)}.`,
  )
  expect(rowProblem(row, 'en-GB')).toBe(
    `Year must be four digits from ${String(YEAR_MIN)} to ${String(YEAR_MAX)}.`,
  )
  expect(rowProblem({ ...row, brand: '' }, 'pl')).toBe('Wybierz markę.')
  expect(rowProblem({ ...row, year: '' })).toBe('Оберіть марку.')
  expect(
    rowProblem({
      ...row,
      year: '',
      model: 'Focus',
      equipmentTypeId: 'car',
      makeId: 'ford',
    }),
  ).toBe('Оберіть модель повторно.')
})

it('preserves an exact year in a legacy compatibility draft', () => {
  const row = {
    key: 'r',
    brand: 'Ford',
    model: '',
    makeId: 'ford',
    equipmentTypeId: 'car',
    year: '2018',
  }
  expect(compatibilityInputs([row])[0]).toMatchObject({
    yearFrom: 2018,
    yearTo: 2018,
  })
  expect(compatibilityInputs([{ ...row, yearFrom: '' }])[0]).toMatchObject({
    yearFrom: null,
    yearTo: 2018,
  })
})

it.each(['pcs', 'PCS', ' pcs ', 'szt.'])(
  'localises the legacy pieces unit %s instead of displaying its stored language',
  (unit) => {
    expect(unitLabel(unit, 'uk')).toBe('шт')
    expect(unitLabel(unit, 'en-GB')).toBe('pcs')
    expect(unitLabel(unit, 'pl')).toBe('szt.')
  },
)
