import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, ArrowLeftRight } from 'lucide-react'
import { useDesignSystemRoot } from '@/components/app/use-design-system-root'
import { cn } from '@/lib/utils'
import { AuthBrand } from '../auth-brand'

/**
 * The ChatGPT screens sit outside the cabinet, so they wear the same chrome as
 * the invitation and the personal account: a 420px column, the brand mark and
 * the page title, with an optional way back in the top corner.
 */
export function ChatGptLayout({
  title,
  back,
  children,
}: {
  title: string
  back?: { to: string; label: string }
  children: ReactNode
}) {
  useDesignSystemRoot()
  return (
    <div className="rz flex min-h-dvh flex-col">
      <title>{title} | Rozbirka</title>
      <meta name="robots" content="noindex, nofollow" />
      <meta name="referrer" content="no-referrer" />
      {back ? (
        <header className="flex items-center justify-end px-4 pt-4">
          <Link className="rz-btn rz-btn--ghost" to={back.to}>
            <ArrowLeft aria-hidden />
            <span>{back.label}</span>
          </Link>
        </header>
      ) : null}
      <main
        className={cn(
          'grid flex-1 justify-items-center p-6',
          back ? 'pt-2' : 'sm:pt-16',
        )}
      >
        <div className="grid w-full max-w-[420px] min-w-0 content-start gap-5">
          <div className="flex items-center gap-2">
            <AuthBrand />
            <ArrowLeftRight aria-hidden className="text-app-muted size-4" />
            <span className="rz-strong font-bold">ChatGPT</span>
          </div>
          <h1 className="rz-h-page text-balance">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  )
}
