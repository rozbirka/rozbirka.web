import { useEffect, useState, type ReactNode } from 'react'
import {
  olxLiveApi,
  type OlxAdvert,
  type OlxAdvertDetails,
} from '@/api/olx-live'
import {
  Amount,
  Button,
  DateValue,
  Fact,
  FactList,
  Notice,
  PhotoGrid,
  PhotoStripSkeleton,
  SectionPanel,
  Skeleton,
  StatusPill,
} from '@/components/app'
import { commonMessages, useLocale, useT } from '@/i18n'
import { tenantRequestScope } from '../tenant-request-scope'
import { olxAdvertDetailsMessages } from './olx-advert-details-messages'
import {
  olxAdvertStatusKey,
  olxAdvertTone,
  olxLiveMessages,
} from './olx-live-messages'
import { olxPublicationMessages } from './olx-publication-messages'
import {
  olxPartAttributeLabel,
  olxPartAttributeValue,
} from './olx-part-attribute-labels'

export interface OlxAdvertDetailsRead {
  details: OlxAdvertDetails | null
  failed: boolean
  retry: () => void
}

export function OlxAdvertDetailsLoader({
  id,
  accountId,
  children,
}: {
  id: string
  accountId: string | undefined
  children: (read: OlxAdvertDetailsRead) => ReactNode
}) {
  const [attempt, setAttempt] = useState(0)
  const [details, setDetails] = useState<OlxAdvertDetails | null>(null)
  const [failed, setFailed] = useState(false)
  const [tenantSignal] = useState(() => tenantRequestScope.signal)

  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, tenantSignal])
    void olxLiveApi.advertDetails(id, accountId, { signal }).then(
      (result) => {
        if (!signal.aborted) setDetails(result)
      },
      () => {
        if (!signal.aborted) setFailed(true)
      },
    )
    return () => controller.abort()
  }, [id, accountId, attempt, tenantSignal])

  return children({
    details,
    failed,
    retry: () => {
      setFailed(false)
      setAttempt((current) => current + 1)
    },
  })
}

export function OlxAdvertDetailsPanel({
  advert,
  read,
}: {
  advert: OlxAdvert
  read: OlxAdvertDetailsRead
}) {
  const tl = useT(olxLiveMessages)
  const tp = useT(olxPublicationMessages)
  const { details } = read
  const listing = details?.advert ?? advert

  return (
    <div className="grid gap-4">
      <SectionPanel
        title={tp('statusSection')}
        headingLevel={3}
        variant="plain"
        aside={
          <StatusPill tone={olxAdvertTone(listing.status)}>
            {tl(olxAdvertStatusKey(listing.status))}
          </StatusPill>
        }
      >
        <FactList columns={2}>
          <Fact label={tp('advert')}>
            {tl('advertNumber', { id: listing.id })}
          </Fact>
          <Fact label={tl('price')}>
            <Amount
              value={listing.price}
              currency={listing.currency ?? null}
              currencyDisplay="code"
            />
          </Fact>
        </FactList>
      </SectionPanel>
      {details ? (
        <AdvertContent details={details} />
      ) : (
        <OlxAdvertDetailsPlaceholder read={read} />
      )}
    </div>
  )
}

export function OlxAdvertDetailsPlaceholder({
  read,
  children,
}: {
  read: OlxAdvertDetailsRead
  children?: ReactNode
}) {
  const t = useT(olxAdvertDetailsMessages)
  const tc = useT(commonMessages)

  if (read.failed) {
    return (
      <Notice
        tone="warn"
        action={
          <Button size="sm" onClick={read.retry}>
            {tc('retry')}
          </Button>
        }
      >
        {t('error')}
      </Notice>
    )
  }

  return (
    <>
      <p className="sr-only" role="status">
        {t('loading')}
      </p>
      {children ?? (
        <div aria-hidden className="grid min-w-0 gap-4">
          <SectionPanel title={t('photos')} headingLevel={3} variant="plain">
            <PhotoStripSkeleton variant="compact" />
          </SectionPanel>
          <SectionPanel
            title={t('description')}
            headingLevel={3}
            variant="plain"
          >
            <div className="grid gap-3">
              <Skeleton className="w-full" />
              <Skeleton className="w-5/6" />
              <Skeleton className="w-1/2" />
            </div>
          </SectionPanel>
          <SectionPanel title={t('details')} headingLevel={3} variant="plain">
            <FactList columns={2}>
              {(['category', 'city', 'contactName', 'createdAt'] as const).map(
                (label) => (
                  <Fact key={label} label={t(label)}>
                    <Skeleton className="my-1.5 w-3/5" />
                  </Fact>
                ),
              )}
            </FactList>
          </SectionPanel>
        </div>
      )}
    </>
  )
}

function AdvertContent({ details }: { details: OlxAdvertDetails }) {
  const t = useT(olxAdvertDetailsMessages)
  const { locale } = useLocale()
  const values = [
    ['category', details.categoryName ?? details.categoryId],
    ['city', details.cityName ?? details.cityId],
    ['district', details.districtName ?? details.districtId],
    [
      'advertiserType',
      details.advertiserType === 'private'
        ? t('privateSeller')
        : details.advertiserType === 'business'
          ? t('businessSeller')
          : details.advertiserType,
    ],
    ['contactName', details.contactName],
    ['contactPhone', details.contactPhone],
    ['externalId', details.advert.externalId],
    ['negotiable', flagText(details.negotiable)],
    ['autoExtend', flagText(details.autoExtendEnabled)],
  ] as const
  const dates = [
    ['createdAt', details.createdAt],
    ['activatedAt', details.activatedAt],
    ['validTo', details.validTo],
  ] as const
  const facts = values.filter(([, value]) => value != null && value !== '')
  const times = dates.filter(([, value]) => value)

  function flagText(value: boolean | null | undefined) {
    return value == null ? null : t(value ? 'yes' : 'no')
  }

  return (
    <>
      {details.photos.length > 0 && (
        <SectionPanel title={t('photos')} headingLevel={3} variant="plain">
          <PhotoGrid
            photos={details.photos.map((url) => ({ id: url, url }))}
            label={t('photos')}
            title={details.advert.title}
            layout="strip"
          />
        </SectionPanel>
      )}
      {details.description && (
        <SectionPanel title={t('description')} headingLevel={3} variant="plain">
          <p className="m-0 whitespace-pre-wrap wrap-anywhere">
            {details.description}
          </p>
        </SectionPanel>
      )}
      {(facts.length > 0 || times.length > 0) && (
        <SectionPanel title={t('details')} headingLevel={3} variant="plain">
          <FactList columns={2}>
            {facts.map(([label, value]) => (
              <Fact key={label} label={t(label)}>
                <span className="wrap-anywhere">{value}</span>
              </Fact>
            ))}
            {times.map(([label, value]) => (
              <Fact key={label} label={t(label)}>
                <DateValue value={value} />
              </Fact>
            ))}
          </FactList>
        </SectionPanel>
      )}
      {details.attributes.length > 0 && (
        <SectionPanel title={t('attributes')} headingLevel={3} variant="plain">
          <FactList columns={2}>
            {details.attributes.map(({ code, label, values }) => {
              const compatibility = code === 'compatibility_list'
              const names = compatibility
                ? values.filter((value) => !/^[ou]rn:/i.test(value.trim()))
                : values
              const missingNames = names.length < values.length
              return (
                <Fact
                  key={code}
                  label={olxPartAttributeLabel(code, label, locale)}
                >
                  {names.length > 0 && (
                    <span className="wrap-anywhere">
                      {names
                        .map((value) =>
                          olxPartAttributeValue(code, value.trim(), locale),
                        )
                        .join(', ')}
                    </span>
                  )}
                  {missingNames && (
                    <span className="rz-caption block">
                      {t(
                        names.length > 0
                          ? 'someModelsUnavailable'
                          : 'modelsUnavailable',
                      )}
                    </span>
                  )}
                </Fact>
              )
            })}
          </FactList>
        </SectionPanel>
      )}
    </>
  )
}
