import { useEffect, useState } from 'react'
import { useRouteError } from 'react-router'
import { useAuth } from '@/auth/AuthContext'
import { ErrorState } from '@/components/app/state-screen'
import { useDesignSystemRoot } from '@/components/app/use-design-system-root'
import { commonMessages, defineMessageRows, useT } from '@/i18n'

const messages = defineMessageRows({
  title: [
    'Не вдалося відкрити сторінку',
    'Couldn’t open the page',
    'Nie udało się otworzyć strony',
  ],
  description: [
    'Спробуйте ще раз. Якщо помилка повториться, зверніться до підтримки.',
    'Try again. If the problem persists, contact support.',
    'Spróbuj ponownie. Jeśli problem się powtórzy, skontaktuj się z pomocą techniczną.',
  ],
})

function isAssetLoadError(error: unknown) {
  return (
    error instanceof Error &&
    /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(
      error.message,
    )
  )
}

export function RouteError() {
  useDesignSystemRoot()
  const t = useT(messages)
  const tc = useT(commonMessages)
  const error = useRouteError()
  const restoringSession = useAuth().status === 'loading'
  const [reloading, setReloading] = useState(() => {
    const entry = window.history.state as { assetReloaded?: boolean } | null
    return isAssetLoadError(error) && navigator.onLine && !entry?.assetReloaded
  })

  useEffect(() => {
    // Interrupting a refresh can lose the rotated session cookie.
    if (restoringSession || !reloading) return
    // An old tab can reference assets removed by a deploy. Keep the retry
    // on this history entry so a fresh document can't start a reload loop.
    const retry = window.setTimeout(() => {
      try {
        const entry = window.history.state as object | null
        window.history.replaceState({ ...entry, assetReloaded: true }, '')
        window.location.reload()
      } catch {
        setReloading(false)
      }
    }, 0)
    return () => window.clearTimeout(retry)
  }, [reloading, restoringSession])

  return (
    <main className="grid min-h-dvh place-items-center bg-app-canvas px-4 py-10">
      {restoringSession || reloading ? (
        <div role="status" className="text-app-muted text-sm">
          {tc('loading')}
        </div>
      ) : (
        <div className="w-full max-w-md">
          <ErrorState
            title={t('title')}
            description={t('description')}
            onRetry={() => window.location.reload()}
          />
        </div>
      )}
    </main>
  )
}
