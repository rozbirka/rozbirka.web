import { useEffect, useState, type ReactNode } from 'react'
import { ImageOff } from 'lucide-react'
import { inventoryApi } from '@/api/inventory'
import type { OlxAdvertDetails } from '@/api/olx-live'
import {
  Amount,
  CodeChip,
  FactRows,
  Notice,
  PhotoGrid,
  PhotoStripSkeleton,
  SectionPanel,
  Skeleton,
  useOptionalToast,
  type FactRow,
} from '@/components/app'
import { useFormat, useLocale, useT } from '@/i18n'
import { partDetailMessages } from '../parts/part-detail-messages'
import { tenantRequestScope } from '../tenant-request-scope'
import { olxAdvertDetailsMessages } from './olx-advert-details-messages'
import { olxImportMessages } from './olx-import-messages'
import { olxLiveMessages } from './olx-live-messages'
import { olxPartAttributeValue } from './olx-part-attribute-labels'

export function OlxImportPartPreview({
  details,
  differentCurrency,
  embedded = false,
}: {
  details: OlxAdvertDetails
  differentCurrency: boolean
  embedded?: boolean
}) {
  const t = useT(olxImportMessages)
  const td = useT(olxAdvertDetailsMessages)
  const tl = useT(olxLiveMessages)
  const { locale } = useLocale()
  const { number } = useFormat()
  const { advert } = details
  const category = details.categoryName?.split(' / ').at(-1)
  const photos = [...new Set(details.photos)].map((url) => ({ id: url, url }))
  const attributes = new Map(
    details.attributes.map(({ code, values }) => [
      code,
      [...new Set(values.map((value) => value.trim()).filter(Boolean))],
    ]),
  )
  const condition = attributes.get('state')?.[0]
  const partType = attributes.get('parts_type')?.[0]
  const oem = attributes.get('part_number')?.[0]
  const models = attributes.get('compatibility_list') ?? []
  const vehicles =
    models.length > 0 ? models : (attributes.get('car_brand') ?? [])
  const vehicleNames = vehicles.filter((value) => !/^[ou]rn:/i.test(value))
  const unresolvedVehicles = vehicleNames.length < vehicles.length
  const variant = embedded ? 'plain' : 'panel'
  const facts: FactRow[] = [
    {
      label: t('partCategory'),
      value: category ? (
        <span title={details.categoryName ?? undefined}>{category}</span>
      ) : (
        t(details.categoryId == null ? 'notSpecified' : 'categoryUnavailable')
      ),
    },
    {
      label: t('condition'),
      value: condition
        ? olxPartAttributeValue('state', condition, locale)
        : t('notSpecified'),
    },
    ...(partType
      ? [
          {
            label: t('partType'),
            value: olxPartAttributeValue('parts_type', partType, locale),
          },
        ]
      : []),
    ...(oem ? [{ label: t('oem'), value: <OlxOemCode code={oem} /> }] : []),
    {
      label: tl('price'),
      value: (
        <span className="rz-mono text-app-ink">
          <Amount
            value={differentCurrency ? null : advert.price}
            currency={advert.currency ?? null}
          />
        </span>
      ),
    },
  ]

  return (
    <div className="grid min-w-0 gap-3">
      <section aria-label={t('partPhotos')} className="min-w-0">
        {photos.length > 0 ? (
          <PhotoGrid
            photos={photos}
            label={t('partPhotos')}
            title={advert.title}
            variant="tiles"
            layout="strip"
          />
        ) : (
          <div className="rz-inset flex items-center gap-3 py-2.5">
            <span
              aria-hidden
              className="border-app-line-2 text-app-dim grid h-9 w-12 shrink-0 place-items-center rounded-md border border-dashed"
            >
              <ImageOff />
            </span>
            <PhotoGrid photos={[]} label={t('partPhotos')} />
          </div>
        )}
      </section>
      <SectionPanel title={t('partDetails')} headingLevel={3} variant={variant}>
        <FactRows rows={facts} />
        {differentCurrency && <Notice>{t('differentCurrency')}</Notice>}
      </SectionPanel>
      <SectionPanel
        title={td('compatibility')}
        headingLevel={3}
        variant={variant}
        {...(vehicleNames.length > 0
          ? {
              aside: (
                <span className="rz-mono">{number(vehicleNames.length)}</span>
              ),
            }
          : {})}
      >
        {vehicleNames.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {vehicleNames.map((vehicle) => (
              <li
                key={vehicle}
                className="rz-chip max-w-full px-2 wrap-anywhere"
              >
                {vehicle}
              </li>
            ))}
          </ul>
        )}
        {(vehicles.length === 0 || unresolvedVehicles) && (
          <p className="rz-caption m-0">
            {vehicles.length === 0
              ? t('notSpecified')
              : td(
                  vehicleNames.length > 0
                    ? 'someModelsUnavailable'
                    : 'modelsUnavailable',
                )}
          </p>
        )}
      </SectionPanel>
      <SectionPanel
        title={td('description')}
        headingLevel={3}
        variant={variant}
      >
        {details.description?.trim() ? (
          <p className="m-0 whitespace-pre-wrap wrap-anywhere">
            {details.description}
          </p>
        ) : (
          <p className="rz-caption m-0">{t('notSpecified')}</p>
        )}
      </SectionPanel>
    </div>
  )
}

export function OlxImportPartSkeleton({
  compact = false,
}: {
  compact?: boolean
}) {
  const t = useT(olxImportMessages)
  const td = useT(olxAdvertDetailsMessages)
  const facts: FactRow[] = [
    { label: t('partCategory'), value: <Skeleton className="w-3/5" /> },
    { label: t('condition'), value: <Skeleton className="w-1/3" /> },
  ]
  const compatibility = <Skeleton className="h-[22px] w-28" />

  if (compact) {
    return (
      <div aria-hidden className="grid min-w-0 gap-2 py-1">
        <PhotoStripSkeleton variant="compact" />
        <FactRows
          rows={[
            ...facts,
            { label: td('compatibility'), value: compatibility },
          ]}
        />
        <div className="grid gap-2">
          <Skeleton className="w-full" />
          <Skeleton className="w-4/5" />
        </div>
      </div>
    )
  }

  return (
    <div aria-hidden className="grid min-w-0 gap-3">
      <PhotoStripSkeleton />
      <SectionPanel title={t('partDetails')} headingLevel={3}>
        <FactRows rows={facts} />
      </SectionPanel>
      <SectionPanel title={td('compatibility')} headingLevel={3}>
        {compatibility}
      </SectionPanel>
      <SectionPanel title={td('description')} headingLevel={3}>
        <div className="grid gap-3 py-1">
          <Skeleton className="w-full" />
          <Skeleton className="w-5/6" />
          <Skeleton className="w-1/2" />
        </div>
      </SectionPanel>
    </div>
  )
}

/**
 * The advert's data under its row in a bulk import: facts and the start of the
 * description, without section headings, since the row already names the part
 * and shows its price.
 */
export function OlxImportPartSummary({
  details,
}: {
  details: OlxAdvertDetails
}) {
  const t = useT(olxImportMessages)
  const td = useT(olxAdvertDetailsMessages)
  const { locale } = useLocale()
  const { advert } = details
  const category = details.categoryName?.split(' / ').at(-1)
  const photos = [...new Set(details.photos)].map((url) => ({ id: url, url }))
  const attributes = new Map(
    details.attributes.map(({ code, values }) => [
      code,
      [...new Set(values.map((value) => value.trim()).filter(Boolean))],
    ]),
  )
  const condition = attributes.get('state')?.[0]
  const partType = attributes.get('parts_type')?.[0]
  const oem = attributes.get('part_number')?.[0]
  const models = attributes.get('compatibility_list') ?? []
  const vehicles =
    models.length > 0 ? models : (attributes.get('car_brand') ?? [])
  const vehicleNames = vehicles.filter((value) => !/^[ou]rn:/i.test(value))
  const description = details.description?.trim()
  const rows: FactRow[] = [
    {
      label: t('partCategory'),
      value: category ? (
        <span title={details.categoryName ?? undefined}>{category}</span>
      ) : (
        t(details.categoryId == null ? 'notSpecified' : 'categoryUnavailable')
      ),
    },
    {
      label: t('condition'),
      value: condition
        ? olxPartAttributeValue('state', condition, locale)
        : t('notSpecified'),
    },
    ...(partType
      ? [
          {
            label: t('partType'),
            value: olxPartAttributeValue('parts_type', partType, locale),
          },
        ]
      : []),
    ...(oem ? [{ label: t('oem'), value: <OlxOemCode code={oem} /> }] : []),
    {
      label: td('compatibility'),
      value:
        vehicleNames.length > 0 ? (
          <span className="flex flex-wrap gap-1.5">
            {vehicleNames.map((vehicle) => (
              <span
                key={vehicle}
                className="rz-chip max-w-full px-2 wrap-anywhere"
              >
                {vehicle}
              </span>
            ))}
            {vehicleNames.length < vehicles.length && (
              <span className="rz-caption">{td('someModelsUnavailable')}</span>
            )}
          </span>
        ) : vehicles.length > 0 ? (
          td('modelsUnavailable')
        ) : (
          t('notSpecified')
        ),
    },
  ]

  return (
    <div className="grid min-w-0 gap-2 py-1">
      {photos.length > 0 && (
        <PhotoGrid
          photos={photos}
          label={t('partPhotos')}
          title={advert.title}
          layout="strip"
        />
      )}
      <FactRows rows={rows} />
      <p
        className="rz-caption m-0 line-clamp-2 whitespace-pre-line wrap-anywhere"
        title={description === '' ? undefined : description}
      >
        <span className="sr-only">{td('description')}: </span>
        {description === undefined || description === ''
          ? t('notSpecified')
          : description}
      </p>
    </div>
  )
}

function OlxOemCode({ code }: { code: string }) {
  const t = useT(partDetailMessages)
  const toast = useOptionalToast()
  async function copy() {
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(code)
      toast?.show({ tone: 'ok', message: t('copied') })
    } catch {
      toast?.show({ tone: 'danger', message: t('copyFailed') })
    }
  }
  return (
    <CodeChip code={code} label={t('copyCode')} onCopy={() => void copy()} />
  )
}

export function OlxImportStock({
  quantity,
  compact = false,
}: {
  quantity?: ReactNode
  /** One line above a list of parts, where a full panel would crowd it. */
  compact?: boolean
}) {
  const t = useT(olxImportMessages)
  const [warehouse, setWarehouse] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    void Promise.all([
      inventoryApi.getWarehouses({ signal }),
      inventoryApi.getZones({ signal, activeOnly: true }),
    ]).then(
      ([warehouses, zones]) => {
        if (signal.aborted) return
        const defaultWarehouse = warehouses.find(
          (item) => item.isSystemDefault && item.isActive,
        )
        const unassigned = zones
          .filter((zone) => zone.isActive && zone.isSystemUnassigned)
          .sort((left, right) => left.id.localeCompare(right.id))
        const placement =
          unassigned.find(
            (zone) => zone.warehouseId === defaultWarehouse?.id,
          ) ?? unassigned[0]
        setWarehouse(placement?.warehouseName ?? null)
      },
      () => {
        // The server still resolves the destination during import.
      },
    )
    return () => controller.abort()
  }, [])

  if (compact) {
    return (
      <dl className="rz-inset m-0 grid grid-cols-2 gap-3 py-2.5">
        <div className="grid min-w-0 gap-0.5">
          <dt className="rz-label">{t('destination')}</dt>
          <dd className="m-0">{warehouse ?? t('automaticWarehouse')}</dd>
        </div>
        <div className="grid min-w-0 gap-0.5">
          <dt className="rz-label">{t('placement')}</dt>
          <dd className="m-0">{t('unassigned')}</dd>
        </div>
      </dl>
    )
  }

  return (
    <SectionPanel title={t('stock')} headingLevel={3}>
      <div className="grid gap-3">
        <FactRows
          rows={[
            {
              label: t('destination'),
              value: warehouse ?? t('automaticWarehouse'),
            },
            { label: t('placement'), value: t('unassigned') },
          ]}
        />
        {quantity}
      </div>
    </SectionPanel>
  )
}
