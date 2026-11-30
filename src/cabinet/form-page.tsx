import { useEffect, useRef, type ReactNode } from 'react'
import { PanelFooter } from '@/components/app'
import {
  Crumbs,
  FormBackLink,
  RedesignShell,
  RedesignTitle,
} from './redesign-shell'

/** A route-based form using the same page, sections and actions as the cabinet. */
export function FormPage({
  title,
  context,
  description,
  backTo,
  backLabel,
  busy = false,
  actions,
  footerNote,
  children,
}: {
  title: string
  context: ReactNode
  description?: ReactNode
  backTo: string
  backLabel: string
  busy?: boolean
  actions: ReactNode
  footerNote?: ReactNode
  children: ReactNode
}) {
  const page = useRef<HTMLElement>(null)
  useEffect(() => {
    const heading = page.current?.querySelector('h1')
    if (heading) {
      heading.tabIndex = -1
      heading.focus()
    }
  }, [title])

  return (
    <section
      aria-label={title}
      className="rz-form-page [&_h1:focus]:shadow-none! [&_h1:focus]:outline-none!"
      ref={page}
    >
      <RedesignShell
        crumb={
          <>
            <FormBackLink to={backTo} disabled={busy}>
              {backLabel}
            </FormBackLink>
            <Crumbs items={[context, title]} />
          </>
        }
        width="record"
      >
        <div className="grid w-full max-w-[960px] gap-4">
          <RedesignTitle title={title} lead={description} />
          {children}
          <PanelFooter
            className="bg-app-raised sticky bottom-16 z-10 md:bottom-0"
            leading={footerNote}
            standalone
          >
            {actions}
          </PanelFooter>
        </div>
      </RedesignShell>
    </section>
  )
}
