import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'
import { siteLocalePreference } from '@/i18n'
import { TermsScreen } from './terms'

afterEach(() => siteLocalePreference.set(null))

it('shows terms, the privacy link and ChatGPT access details in each language', async () => {
  const user = userEvent.setup()
  render(<TermsScreen />)
  for (const [name, title] of [
    ['Українська', 'Умови користування Rozbirka'],
    ['English (UK)', 'Rozbirka terms of service'],
    ['Polski', 'Warunki korzystania z Rozbirka'],
  ] as const) {
    await user.click(screen.getByRole('button', { name }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title)
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(8)
    expect(screen.getByRole('heading', { name: /ChatGPT/ })).toBeVisible()
    expect(
      screen.getByRole('link', {
        name: /конфіденційності|Privacy policy|prywatności/,
      }),
    ).toHaveAttribute('href', '/privacy')
  }
  expect(siteLocalePreference.get()).toBe('pl')
})
