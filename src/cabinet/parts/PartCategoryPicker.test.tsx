import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PartCategoryPicker } from './PartCategoryPicker'

const api = vi.hoisted(() => ({
  categories: vi.fn(),
  suggestCategory: vi.fn(),
}))
vi.mock('@/api/parts', () => ({ partsApi: api }))

const categories = [
  { id: 1, olxCategoryId: 1, name: 'Кузовні запчастини', isLeaf: false },
  { id: 2, parentId: 1, olxCategoryId: 2, name: 'Оптика', isLeaf: false },
  { id: 3, parentId: 2, olxCategoryId: 3, name: 'Фари', isLeaf: true },
]

function Harness({ name }: { name: string }) {
  const [value, setValue] = useState<number | null>(null)
  return (
    <PartCategoryPicker suggest name={name} value={value} onChange={setValue} />
  )
}

async function typed(name = 'Фара передня ліва') {
  render(<Harness name={name} />)
  await act(() => vi.advanceTimersByTimeAsync(0))
}

beforeEach(() => {
  vi.useFakeTimers()
  api.categories.mockReset().mockResolvedValue(categories)
  api.suggestCategory.mockReset()
})
afterEach(() => vi.useRealTimers())

it('says a category is being looked up until the answer arrives', async () => {
  let answer!: (id: number | null) => void
  api.suggestCategory.mockReturnValue(
    new Promise<number | null>((resolve) => {
      answer = resolve
    }),
  )
  await typed()

  expect(screen.getByRole('status')).toHaveTextContent('Підбираємо категорію…')
  await act(() => vi.advanceTimersByTimeAsync(600))
  expect(screen.getByRole('status')).toHaveTextContent('Підбираємо категорію…')

  await act(async () => {
    answer(3)
    await Promise.resolve()
  })
  expect(screen.getByRole('status')).toHaveTextContent(
    'Категорія за назвою: Кузовні запчастини / Оптика / Фари',
  )
})

it('keeps a note of where an applied category came from', async () => {
  api.suggestCategory.mockResolvedValue(3)
  await typed()
  await act(() => vi.advanceTimersByTimeAsync(600))

  fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }))

  expect(screen.getByRole('status')).toHaveTextContent(
    'Категорію підібрано за назвою.',
  )
  expect(screen.queryByRole('button', { name: 'Застосувати' })).toBeNull()
  expect(document.activeElement).not.toBe(document.body)
  expect(document.activeElement).toHaveTextContent('Фари')
})

it('looks the category up again when the name changes after applying', async () => {
  api.categories.mockResolvedValue([
    ...categories,
    { id: 4, olxCategoryId: 4, name: 'Двигуни', isLeaf: true },
  ])
  api.suggestCategory.mockImplementation((name: string) =>
    Promise.resolve(name === 'Двигун' ? 4 : 3),
  )
  function Form() {
    const [name, setName] = useState('Фара передня ліва')
    const [value, setValue] = useState<number | null>(null)
    return (
      <>
        <input
          aria-label="Назва"
          onChange={(event) => setName(event.target.value)}
          value={name}
        />
        <PartCategoryPicker
          suggest
          name={name}
          value={value}
          onChange={setValue}
        />
      </>
    )
  }
  render(<Form />)
  await act(() => vi.advanceTimersByTimeAsync(0))
  await act(() => vi.advanceTimersByTimeAsync(600))
  fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }))

  fireEvent.change(screen.getByLabelText('Назва'), {
    target: { value: 'Двигун' },
  })
  expect(screen.getByRole('status')).toHaveTextContent('Підбираємо категорію…')
  await act(() => vi.advanceTimersByTimeAsync(600))
  expect(screen.getByRole('status')).toHaveTextContent(
    'Категорія за назвою: Двигуни',
  )

  fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }))
  expect(screen.getByRole('status')).toHaveTextContent(
    'Категорію підібрано за назвою.',
  )
  expect(document.activeElement).toHaveTextContent('Двигуни')
})

it('tells an empty answer and a failed lookup apart', async () => {
  const failures: string[] = []
  for (const [label, outcome, text] of [
    [
      'no match',
      () => Promise.resolve(null),
      'Не вдалося підібрати категорію за назвою. Виберіть її вручну.',
    ],
    [
      'unknown category',
      () => Promise.resolve(99),
      'Не вдалося підібрати категорію за назвою. Виберіть її вручну.',
    ],
    [
      'failed request',
      () => Promise.reject(new Error('offline')),
      'Не вдалося виконати підбір. Виберіть категорію вручну.',
    ],
  ] as const) {
    api.suggestCategory.mockImplementation(outcome)
    const view = render(<Harness name="Фара передня ліва" />)
    await act(() => vi.advanceTimersByTimeAsync(0))
    await act(() => vi.advanceTimersByTimeAsync(600))
    const shown = screen.getByRole('status').textContent
    if (shown !== text) failures.push(`${label}: ${shown}`)
    view.unmount()
  }
  expect(failures).toEqual([])
})

it('stays silent for a name too short to look up', async () => {
  await typed('Фа')
  await act(() => vi.advanceTimersByTimeAsync(600))

  expect(screen.queryByRole('status')).toBeNull()
  expect(api.suggestCategory).not.toHaveBeenCalled()
})
