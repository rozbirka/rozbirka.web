import type { ReactNode } from 'react'
import {
  Card,
  Panel,
  PanelFooter,
  SectionPanel,
  Skeleton,
} from '@/components/app'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'
import { olxLiveMessages } from './olx-live-messages'
import { olxPublicationMessages } from './olx-publication-messages'

export function OlxPartPublicationLayout({
  status,
  source,
  children,
}: {
  status: ReactNode
  source: ReactNode
  children: ReactNode
}) {
  return (
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22.5rem)]">
      <div className="contents lg:col-start-2 lg:row-start-1 lg:grid lg:min-w-0 lg:gap-3">
        <div className="order-1 min-w-0">{status}</div>
        <div className="order-3 min-w-0">{source}</div>
      </div>
      <Panel
        padded={false}
        className="order-2 min-w-0 lg:col-start-1 lg:row-start-1"
      >
        {children}
      </Panel>
    </div>
  )
}

export function OlxPartDraftFooter({
  children,
  loading = false,
}: {
  children: ReactNode
  loading?: boolean
}) {
  return (
    <PanelFooter
      className={cn(
        'justify-end gap-0 px-3 [&>.rz-btn-row]:max-w-full [&>.rz-btn-row]:justify-end',
        !loading && '[&:not(:has(button))]:hidden',
      )}
    >
      {children}
    </PanelFooter>
  )
}

function FieldSkeleton({ labelWidth = 'w-24' }: { labelWidth?: string }) {
  return (
    <div aria-hidden className="grid min-w-0 gap-2">
      <Skeleton className={cn('max-w-full', labelWidth)} />
      <Skeleton className="h-control-lg w-full rounded-control" />
    </div>
  )
}

const attributeWidths = ['w-12', 'w-28', 'w-24', 'w-32', 'w-20', 'w-36']

export function OlxPartAttributesSkeleton({ label }: { label?: string }) {
  return (
    <>
      {label && (
        <p className="sr-only" role="status">
          {label}
        </p>
      )}
      <div aria-hidden className="grid min-w-0 gap-3 md:grid-cols-2">
        {attributeWidths.map((width) => (
          <FieldSkeleton key={width} labelWidth={width} />
        ))}
      </div>
    </>
  )
}

export function OlxPartPublicationSkeleton({ label }: { label: string }) {
  const t = useT(olxLiveMessages)
  const tp = useT(olxPublicationMessages)
  const sectionClass = '[&>header]:items-center [&>header]:pt-3 [&>div]:py-3'

  return (
    <>
      <p className="sr-only" role="status">
        {label}
      </p>
      <div role="region" aria-label={label} aria-busy="true">
        <div aria-hidden>
          <OlxPartPublicationLayout
            status={
              <Card
                title={tp('listingTitle')}
                aside={<Skeleton className="h-5 w-20 rounded-full" />}
              >
                <Skeleton className="w-28" />
                <div className="flex flex-wrap gap-2">
                  <Skeleton className="h-control w-40 rounded-control" />
                  <Skeleton className="h-control w-control rounded-control" />
                </div>
              </Card>
            }
            source={
              <Panel className="min-w-0 px-3 py-0">
                <h3 className="rz-h-card m-0 pt-3">{tp('partTabSource')}</h3>
                <SectionPanel
                  title={t('partName')}
                  headingLevel={3}
                  variant="plain"
                  className={sectionClass}
                >
                  <Skeleton className="h-4 w-3/4" />
                </SectionPanel>
                <SectionPanel
                  title={t('priceAndPhotos')}
                  headingLevel={3}
                  variant="plain"
                  className={sectionClass}
                >
                  <div className="grid grid-cols-2 gap-3">
                    {[t('price'), t('photos'), tp('partTabAvailable')].map(
                      (fact) => (
                        <div className="grid min-w-0 gap-2" key={fact}>
                          <span className="rz-caption">{fact}</span>
                          <Skeleton className="h-3 w-1/2" />
                        </div>
                      ),
                    )}
                  </div>
                </SectionPanel>
              </Panel>
            }
          >
            <div className="px-3">
              <SectionPanel
                title={tp('partTabDraft')}
                description={tp('partTabDraftHint')}
                headingLevel={3}
                variant="plain"
                className={sectionClass}
              >
                <div className="grid min-w-0 gap-2">
                  <span className="rz-label">{t('description')}</span>
                  <Skeleton className="h-24 w-full rounded-control" />
                  <Skeleton className="w-2/5" />
                </div>
              </SectionPanel>
              <SectionPanel
                title={t('classification')}
                headingLevel={3}
                variant="plain"
                className={sectionClass}
              >
                <FieldSkeleton labelWidth="w-24" />
                <OlxPartAttributesSkeleton />
              </SectionPanel>
              <SectionPanel
                title={t('sellerDetails')}
                headingLevel={3}
                variant="plain"
                className={sectionClass}
              >
                <div className="grid min-w-0 gap-3 md:grid-cols-2">
                  <FieldSkeleton labelWidth="w-20" />
                  <FieldSkeleton labelWidth="w-36" />
                  <FieldSkeleton labelWidth="w-28" />
                  <FieldSkeleton labelWidth="w-16" />
                </div>
              </SectionPanel>
            </div>
            <OlxPartDraftFooter loading>
              <Skeleton className="h-control w-32 rounded-control" />
              <Skeleton className="h-control w-36 rounded-control" />
            </OlxPartDraftFooter>
          </OlxPartPublicationLayout>
        </div>
      </div>
    </>
  )
}
