import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { useDesignSystemRoot } from '@/components/app/use-design-system-root'
import {
  LOCALE_NATIVE_NAMES,
  LocaleOverride,
  SUPPORTED_LOCALES,
  siteLocalePreference,
  type Locale,
} from '@/i18n'
import { AuthBrand } from './auth-brand'

const pageLanguage: Record<Locale, string> = {
  uk: 'Мова сторінки',
  'en-GB': 'Page language',
  pl: 'Język strony',
}

const subscribe = () => () => undefined

export function LegalPage({
  children,
}: {
  children: (language: Locale) => ReactNode
}) {
  useDesignSystemRoot()
  // The static document is always Ukrainian. Only offer interactive controls
  // and restore the visitor's preference once hydration has finished.
  const interactive = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
  const [choice, setChoice] = useState<Locale>(
    () => siteLocalePreference.get() ?? 'uk',
  )
  const language = interactive ? choice : 'uk'
  return (
    <LocaleOverride locale={language}>
      <div className="rz bg-app-canvas min-h-screen">
        <main
          className="mx-auto max-w-[720px] px-5 py-9 wrap-anywhere sm:px-6 sm:py-12"
          lang={language}
        >
          <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
            <AuthBrand />
            {interactive && (
              <div
                aria-label={pageLanguage[language]}
                className="rz-seg flex-wrap"
                role="group"
              >
                {SUPPORTED_LOCALES.map((code) => (
                  <button
                    aria-pressed={code === language}
                    key={code}
                    lang={code}
                    onClick={() => {
                      setChoice(code)
                      siteLocalePreference.set(code)
                    }}
                    type="button"
                  >
                    {LOCALE_NATIVE_NAMES[code]}
                  </button>
                ))}
              </div>
            )}
          </div>
          {children(language)}
        </main>
        <footer className="border-app-line rz-caption border-t px-4 py-6 text-center">
          © 2026 Rozbirka ·{' '}
          <a href="mailto:support@rozbirka.com">support@rozbirka.com</a>
        </footer>
      </div>
    </LocaleOverride>
  )
}
