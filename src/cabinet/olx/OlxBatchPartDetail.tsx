import { useOlxMakeFilter } from './use-olx-make-filter'
import { CircleAlert, ImageIcon, MapPin, Pencil } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { normalizeApiProblem } from '@/api/errors'
import type { OlxListingSettingsView } from '@/api/olx-listing-settings'
import {
  olxLiveApi,
  type OlxAttribute,
  type OlxCategory,
  type OlxCity,
  type OlxDistrict,
  type OlxPrepareContent,
  type OlxVehicleOption,
} from '@/api/olx-live'
import { partsApi, type PartDetail } from '@/api/parts'
import {
  Amount,
  Button,
  Field,
  Notice,
  SelectPicker,
  Skeleton,
  SkeletonFields,
  StatusPill,
  TextArea,
  TextInput,
} from '@/components/app'
import { commonMessages, useT } from '@/i18n'
import { MoneyInput } from '../currency/price-currency'
import { cabinetModules } from '../module-registry'
import { tenantRequestScope } from '../tenant-request-scope'
import { useLatestMutationGuard } from '../use-latest-mutation-guard'
import { OlxAttributeField } from './OlxAttributeField'
import type { OlxBatchResult } from './OlxBatchSheet'
import { OlxCityPicker } from './OlxCityPicker'
import {
  OlxCompatibilityList,
  OlxCompatibilityPicker,
} from './OlxCompatibilityPicker'
import type { BatchReads } from './olx-batch-reads'
import { olxBatchMessages } from './olx-batch-messages'
import { olxCityLabel } from './olx-city-label'
import { olxLiveMessages } from './olx-live-messages'
import { mergeOlxVehicles, withOlxVehicles } from './olx-part-autofill'
import { isCompatibilityWithoutOptions } from './olx-prepare-content'
import { olxPublicationMessages } from './olx-publication-messages'
import { olxTitleLengthIssue } from './olx-title-length'

interface SellerDetails {
  contactName: string
  contactPhone: string
  cityId: number | null
  districtId: number | null
}

interface PartDetails {
  part: PartDetail
  attributes: OlxAttribute[]
  vehicles: OlxVehicleOption[]
  seller: SellerDetails
  city: OlxCity | null
  districts: OlxDistrict[]
}

const conditionCodes = new Set(['state', 'condition'])

/** The draft a part is checked with: saved, or prepared by the check. */
function draftOf(row: OlxBatchResult) {
  return row.ready ?? row.draft
}

/**
 * Who publishes and where. Unless the draft keeps its own seller details,
 * publishing uses the account's listing settings, as the part's OLX tab does.
 */
function sellerOf(
  content: OlxPrepareContent,
  settings: OlxListingSettingsView | null,
): SellerDetails {
  const shared = content.useDraftSellerDetails ? null : settings
  return {
    contactName: shared?.contactName ?? content.contactName,
    contactPhone: shared?.contactPhone ?? content.contactPhone,
    cityId: shared?.cityId ?? content.cityId ?? null,
    districtId:
      shared?.cityId != null
        ? (shared.districtId ?? null)
        : (content.districtId ?? null),
  }
}

// Every check replaces the row, so a new row object means fresh server state.
const rowVersions = new WeakMap<OlxBatchResult, number>()
let lastRowVersion = 0
function rowVersion(row: OlxBatchResult) {
  let version = rowVersions.get(row)
  if (version === undefined) {
    version = ++lastRowVersion
    rowVersions.set(row, version)
  }
  return version
}

/** Everything the preview and the form show that the check did not return. */
function usePartDetails(row: OlxBatchResult, reads: BatchReads) {
  const content = draftOf(row)?.content
  const [attempt, setAttempt] = useState(0)
  const key = `${row.id}:${String(rowVersion(row))}:${String(attempt)}`
  const [loaded, setLoaded] = useState<{
    key: string
    details: PartDetails | null
  } | null>(null)

  useEffect(() => {
    if (!content) return
    const controller = new AbortController()
    const signal = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    const vehicleCodes = (content.attributes['compatibility_list'] ?? [])
      .filter((code) => code.trim())
      .slice(0, 10)
    async function place() {
      const settings = content!.useDraftSellerDetails
        ? null
        : await reads.listingSettings().catch(() => null)
      const seller = sellerOf(content!, settings)
      const [city, districts] =
        seller.cityId == null
          ? [null, []]
          : await Promise.all([
              reads.city(seller.cityId).catch(() => null),
              reads.districts(seller.cityId).catch(() => []),
            ])
      return { seller, city, districts }
    }
    void Promise.all([
      reads.part(row.id),
      content.categoryId
        ? reads.attributes(content.categoryId)
        : Promise.resolve([]),
      // Without the location the form still opens: the seller picks it there.
      place().catch(() => ({
        seller: sellerOf(content, null),
        city: null,
        districts: [],
      })),
      Promise.all(
        vehicleCodes.map((code) => reads.vehicle(code).catch(() => null)),
      ),
    ]).then(
      ([part, attributes, location, vehicles]) => {
        if (signal.aborted) return
        // A part removed meanwhile reads as a failed load, offering a retry.
        if (!(part as PartDetail | null)) {
          setLoaded({ key, details: null })
          return
        }
        setLoaded({
          key,
          details: {
            part,
            attributes,
            ...location,
            vehicles: vehicles.filter((item) => item !== null),
          },
        })
      },
      () => {
        if (!signal.aborted) setLoaded({ key, details: null })
      },
    )
    return () => controller.abort()
  }, [key, content, row.id, reads])

  return {
    details: loaded?.key === key ? loaded.details : undefined,
    retry: () => setAttempt((value) => value + 1),
  }
}

function attributeValueLabel(attribute: OlxAttribute, values: string[]) {
  return values
    .filter((value) => value.trim())
    .map(
      (value) =>
        attribute.values.find((option) => option.code === value)?.label ??
        value,
    )
    .join(', ')
}

function sellerLabel(
  type: string | undefined,
  tl: (key: 'business' | 'private') => string,
) {
  return type === 'business'
    ? tl('business')
    : type === 'private'
      ? tl('private')
      : null
}

function placeLabel(
  city: OlxCity | null,
  districts: OlxDistrict[],
  id: number | null,
) {
  if (!city) return null
  const district = districts.find((item) => item.id === id)
  return district ? `${city.name}, ${district.name}` : city.name
}

const categoryPath = (category: Pick<OlxCategory, 'name' | 'path'>) =>
  (category.path || category.name).split(' / ').join(' → ')

/**
 * The detail pane of a part that can be published from here: the advert as
 * OLX will show it, and a form for everything that advert is made of — from
 * the part's name to who publishes it and where. A part that still needs
 * data opens straight in the form.
 */
export function OlxBatchPartDetail({
  reads,
  row,
  accountId,
  partHref,
  editing,
  disabled,
  onEdit,
  onCancel,
  onSaved,
  onPendingChange,
  onNavigate,
}: {
  reads: BatchReads
  row: OlxBatchResult
  accountId: string | undefined
  /** The part's own card, for whatever this form does not cover. */
  partHref: string
  editing: boolean
  /** Another action is running, so editing is not offered. */
  disabled: boolean
  onEdit: () => void
  onCancel: () => void
  onSaved: () => void
  onPendingChange: (pending: boolean) => void
  onNavigate: () => void
}) {
  const t = useT(olxBatchMessages)
  const tl = useT(olxLiveMessages)
  const tc = useT(commonMessages)
  const { details, retry } = usePartDetails(row, reads)
  const ready = row.status === 'ready'
  const name = details?.part.name ?? row.name ?? row.id

  const header = (
    <header className="grid min-w-0 gap-1">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <h3 className="rz-strong m-0 min-w-0 flex-1 break-words text-base font-semibold">
          {name}
        </h3>
        <StatusPill tone={ready ? 'ok' : 'warn'}>
          {t(ready ? 'readyPill' : 'blockedGroup')}
        </StatusPill>
      </div>
      {details?.part.oemCode && (
        <span className="rz-caption rz-mono">{details.part.oemCode}</span>
      )}
    </header>
  )

  if (details === null)
    return (
      <Body>
        {header}
        <Notice
          tone="danger"
          action={<Button onClick={retry}>{tl('retry')}</Button>}
        >
          {t('failedRead')}
        </Notice>
      </Body>
    )

  if (!details)
    return (
      <Body>
        {header}
        {ready ? (
          <div aria-busy="true" className="grid gap-4">
            <p className="sr-only" role="status">
              {tl('loading')}
            </p>
            <div aria-hidden className="grid gap-4 md:grid-cols-[5fr_6fr]">
              <Skeleton className="aspect-[4/3] h-auto w-full" />
              <div className="grid content-start gap-3">
                <Skeleton className="w-3/5" />
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-7 w-2/5" />
              </div>
            </div>
            <Skeleton className="h-16 w-full" />
          </div>
        ) : (
          <SkeletonFields count={4} label={tl('loading')} />
        )}
      </Body>
    )

  if ((editing || !ready) && accountId)
    return (
      <PartForm
        key={`${row.id}:${String(rowVersion(row))}`}
        reads={reads}
        row={row}
        details={details}
        header={header}
        accountId={accountId}
        partHref={partHref}
        disabled={disabled}
        onlyIssues={!ready && !editing}
        onEdit={onEdit}
        onCancel={editing ? onCancel : undefined}
        onSaved={onSaved}
        onPendingChange={onPendingChange}
        onNavigate={onNavigate}
      />
    )

  return (
    <>
      <Body>
        {header}
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <span className="rz-label">{t('advertPreview')}</span>
          <Button size="sm" disabled={disabled} onClick={onEdit}>
            <Pencil aria-hidden />
            {tc('edit')}
          </Button>
        </div>
        <AdvertPreview row={row} details={details} />
      </Body>
      <Foot>
        <p className="rz-caption m-0">{t('advertFoot')}</p>
      </Foot>
    </>
  )
}

function Body({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-0 min-w-0 flex-1 content-start gap-4 overflow-y-auto p-4">
      {children}
    </div>
  )
}

function Foot({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 border-t border-app-line px-4 py-3">
      {children}
    </div>
  )
}

function Cover({
  url,
  alt,
  badge,
}: {
  url?: string | undefined
  alt: string
  badge?: string | undefined
}) {
  return (
    <div className="relative grid aspect-[4/3] min-w-0 place-items-center overflow-hidden rounded-control border border-app-line bg-app-inset">
      {url ? (
        <img
          src={url}
          alt={alt}
          loading="lazy"
          className="size-full object-cover"
        />
      ) : (
        <ImageIcon aria-hidden className="size-6 text-app-dim" />
      )}
      {badge && <span className="rz-pill absolute top-2 left-2">{badge}</span>}
    </div>
  )
}

function AdvertPreview({
  row,
  details,
}: {
  row: OlxBatchResult
  details: PartDetails
}) {
  const t = useT(olxBatchMessages)
  const tl = useT(olxLiveMessages)
  const preview = row.preview
  const content = draftOf(row)?.content
  if (!preview || !content) return null
  const { part, category } = preview
  const photos = part.photos
  const description = content.publicDescription.trim()
    ? content.publicDescription
    : (details.part.publicDescription ?? '')
  const condition = details.attributes.find(
    (attribute) =>
      conditionCodes.has(attribute.code) &&
      (content.attributes[attribute.code] ?? []).length > 0,
  )
  const seller = sellerLabel(content.advertiserType, tl)
  const place = placeLabel(
    details.city,
    details.districts,
    details.seller.districtId,
  )
  const pills = [
    condition
      ? attributeValueLabel(condition, content.attributes[condition.code] ?? [])
      : null,
    seller,
  ].filter((value): value is string => Boolean(value))
  const vehicleCodes = (content.attributes['compatibility_list'] ?? []).filter(
    (code) => code.trim(),
  )
  const vehicleLabel =
    details.vehicles.map((vehicle) => vehicle.label).join(', ') ||
    (vehicleCodes.length ? String(vehicleCodes.length) : '')
  const specs = [
    ...(vehicleLabel
      ? [{ key: 'vehicles', label: t('compatibility'), value: vehicleLabel }]
      : []),
    ...details.attributes
      .filter(
        (attribute) =>
          attribute.code !== 'compatibility_list' &&
          attribute !== condition &&
          (content.attributes[attribute.code] ?? []).some((value) =>
            value.trim(),
          ),
      )
      .map((attribute) => ({
        key: attribute.code,
        label: attribute.label,
        value: attributeValueLabel(
          attribute,
          content.attributes[attribute.code] ?? [],
        ),
      })),
    ...(details.part.oemCode
      ? [{ key: 'oem', label: t('partNumber'), value: details.part.oemCode }]
      : []),
  ]

  return (
    <article
      aria-label={t('advertPreview')}
      className="grid min-w-0 gap-4 rounded-control border border-app-line bg-app-sheet-field p-4"
    >
      <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="grid min-w-0 content-start gap-2">
          <Cover url={photos[0]} alt={part.title} badge={t('cover')} />
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Cover
                key={index}
                url={photos[index + 1]}
                alt={`${part.title} · ${String(index + 2)}`}
              />
            ))}
          </div>
        </div>
        <div className="grid min-w-0 content-start gap-2">
          {category && (
            <span className="rz-caption break-words">
              {categoryPath(category)}
            </span>
          )}
          <h4 className="rz-strong m-0 break-words text-xl font-semibold">
            {part.title}
          </h4>
          <span className="rz-mono text-[28px] leading-tight font-semibold">
            <Amount
              value={part.price ?? null}
              currency={part.currency ?? null}
              currencyDisplay="code"
            />
          </span>
          {pills.length > 0 && (
            <span className="flex flex-wrap gap-1.5">
              {pills.map((pill) => (
                <span key={pill} className="rz-pill">
                  {pill}
                </span>
              ))}
            </span>
          )}
          {place && (
            <span className="rz-caption flex items-center gap-1.5">
              <MapPin aria-hidden className="size-3.5 shrink-0" />
              {place}
            </span>
          )}
        </div>
      </div>
      {description && (
        <div className="grid min-w-0 gap-1.5 border-t border-app-line pt-3">
          <span className="rz-label">{t('advertDescription')}</span>
          <p className="m-0 whitespace-pre-line break-words text-sm">
            {description}
          </p>
        </div>
      )}
      {specs.length > 0 && (
        <dl className="m-0 grid min-w-0 border-t border-app-line">
          {specs.map((spec) => (
            <div
              key={spec.key}
              className="grid min-w-0 gap-3 border-b border-app-line py-2.5 last:border-b-0 sm:grid-cols-[150px_minmax(0,1fr)]"
            >
              <dt className="rz-caption">{spec.label}</dt>
              <dd className="m-0 min-w-0 break-words text-sm">{spec.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  )
}

/** Category attributes, read again whenever the seller picks another one. */
function useCategoryAttributes(
  reads: BatchReads,
  categoryId: number | null,
  initial: { categoryId: number | null; items: OlxAttribute[] },
) {
  const [loaded, setLoaded] = useState<{
    categoryId: number
    items: OlxAttribute[] | null
  } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const own = categoryId === initial.categoryId
  useEffect(() => {
    if (own || categoryId == null) return
    let active = true
    void reads.attributes(categoryId).then(
      (items) => {
        if (active) setLoaded({ categoryId, items })
      },
      () => {
        if (active) setLoaded({ categoryId, items: null })
      },
    )
    return () => {
      active = false
    }
  }, [reads, categoryId, own, attempt])
  return {
    items: own
      ? initial.items
      : categoryId == null
        ? []
        : loaded?.categoryId === categoryId
          ? loaded.items
          : undefined,
    retry: () => {
      setLoaded(null)
      setAttempt((value) => value + 1)
    },
  }
}

function useDistricts(
  reads: BatchReads,
  cityId: number | null,
  initial: {
    cityId: number | null
    items: OlxDistrict[]
  },
) {
  const [loaded, setLoaded] = useState<{
    cityId: number
    items: OlxDistrict[] | null
  } | null>(null)
  const own = cityId === initial.cityId
  useEffect(() => {
    if (own || cityId == null) return
    let active = true
    void reads.districts(cityId).then(
      (items) => {
        if (active) setLoaded({ cityId, items })
      },
      () => {
        if (active) setLoaded({ cityId, items: [] })
      },
    )
    return () => {
      active = false
    }
  }, [reads, cityId, own])
  if (cityId == null) return []
  if (own) return initial.items
  return loaded?.cityId === cityId ? (loaded.items ?? []) : undefined
}

/** The OLX catalogue, read once per check and only when a form opens. */
function useCategories(reads: BatchReads) {
  const [loaded, setLoaded] = useState<OlxCategory[] | null | undefined>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void reads.categories().then(
      (items) => {
        if (active) setLoaded(items)
      },
      () => {
        if (active) setLoaded(null)
      },
    )
    return () => {
      active = false
    }
  }, [reads, attempt])
  return {
    items: loaded,
    retry: () => {
      setLoaded(undefined)
      setAttempt((value) => value + 1)
    },
  }
}

function PartForm({
  reads,
  row,
  details,
  header,
  accountId,
  partHref,
  disabled,
  onlyIssues,
  onEdit,
  onCancel,
  onSaved,
  onPendingChange,
  onNavigate,
}: {
  reads: BatchReads
  row: OlxBatchResult
  details: PartDetails
  header: React.ReactNode
  accountId: string
  partHref: string
  disabled: boolean
  /** First look at a part that needs data: only the fields it lacks. */
  onlyIssues: boolean
  onEdit: () => void
  /** Goes back to the preview, or to the fields the part lacks. */
  onCancel: (() => void) | undefined
  onSaved: () => void
  onPendingChange: (pending: boolean) => void
  onNavigate: () => void
}) {
  const t = useT(olxBatchMessages)
  const tl = useT(olxLiveMessages)
  const tp = useT(olxPublicationMessages)
  const tc = useT(commonMessages)
  const { requireLatestMutation } = useLatestMutationGuard(cabinetModules.parts)
  const draft = draftOf(row)!
  const content = draft.content
  const preview = row.preview
  const part = details.part
  const initialPrice = part.desiredSalePrice ?? part.effectiveSalePrice
  const descriptionOnPart = part.publicDescription != null
  const initialDescription = part.publicDescription ?? content.publicDescription
  const initialCategory = content.categoryId ?? null

  const [name, setName] = useState(part.name)
  const [price, setPrice] = useState(
    initialPrice == null ? '' : String(initialPrice),
  )
  const [categoryId, setCategoryId] = useState(initialCategory)
  const [attributes, setAttributes] = useState(content.attributes)
  const [vehicles, setVehicles] = useState(details.vehicles)
  const [description, setDescription] = useState(initialDescription)
  const [contactName, setContactName] = useState(details.seller.contactName)
  const [contactPhone, setContactPhone] = useState(details.seller.contactPhone)
  // The id is what publishing needs; the label only names it.
  const [city, setCity] = useState(
    details.seller.cityId == null
      ? null
      : {
          id: details.seller.cityId,
          label: details.city
            ? olxCityLabel(details.city)
            : String(details.seller.cityId),
        },
  )
  const [districtId, setDistrictId] = useState(details.seller.districtId)
  const [pending, setPending] = useState(false)
  const [showErrors, setShowErrors] = useState(row.status !== 'ready')
  const [error, setError] = useState<string | null>(null)
  const saving = useRef(false)
  const scope = useRef<AbortSignal | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    scope.current = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    return () => controller.abort()
  }, [])

  const catalogue = useCategories(reads)
  // The picker always names the current category, even before the catalogue
  // arrives or when the catalogue no longer lists it.
  const current =
    preview?.category?.id === initialCategory ? preview.category : undefined
  const listed = catalogue.items ?? []
  const categories =
    current && !listed.some(({ id }) => id === current.id)
      ? [current, ...listed]
      : listed
  const categoryAttributes = useCategoryAttributes(reads, categoryId, {
    categoryId: initialCategory,
    items: details.attributes,
  })
  const districts = useDistricts(reads, city?.id ?? null, {
    cityId: details.seller.cityId,
    items: details.districts,
  })
  const attributeItems = categoryAttributes.items ?? []

  // OLX builds its title from the part's name and what the check appends.
  const previewTitle = preview?.part.title ?? part.name
  const titleSuffix = previewTitle.startsWith(part.name)
    ? previewTitle.slice(part.name.length)
    : ''
  const olxTitle = `${name.trim()}${titleSuffix}`
  const titleIssue = olxTitleLengthIssue(olxTitle)
  const nameError = !name.trim()
    ? tl('title_length')
    : titleIssue
      ? tl(titleIssue.key, { count: titleIssue.count })
      : undefined
  const amount = price.trim() === '' ? null : Number(price.replace(',', '.'))
  const priceError =
    amount === null || !Number.isFinite(amount) || amount <= 0
      ? t('priceRequired')
      : undefined
  const categoryError = categoryId == null ? tl('category_required') : undefined
  const descriptionLength = description.trim().length
  const descriptionError =
    descriptionLength < 80 || descriptionLength > 9000
      ? tl('descriptionHint')
      : undefined
  const contactError = contactName.trim() ? undefined : tl('contact_required')
  const cityError = city ? undefined : tl('city_required')
  const districtError =
    districts &&
    districts.length > 0 &&
    !districts.some(({ id }) => id === districtId)
      ? tl('district_required')
      : undefined

  const brand = attributeItems.find(({ code }) => code === 'car_brand')
  const model = attributeItems.find(isCompatibilityWithoutOptions)
  const makes = useOlxMakeFilter(
    model ? brand : undefined,
    attributes,
    vehicles,
  )
  const { key: brandCode, setFilter: setMakeFilter } = makes
  const vehicleCodes = attributes['compatibility_list'] ?? []
  function changeVehicles(codes: string[], added: OlxVehicleOption[] = []) {
    const knownVehicles = mergeOlxVehicles(vehicles, added)
    setVehicles(knownVehicles)
    setMakeFilter(brandCode ?? '')
    setAttributes(withOlxVehicles(attributes, brand, codes, knownVehicles))
  }
  const editable = attributeItems.filter(
    (attribute) =>
      attribute.required || attribute === model || attribute === brand,
  )
  const attributeErrors = new Map(
    editable
      .filter(
        (attribute) =>
          attribute.required &&
          !(attributes[attribute.code] ?? []).some((value) => value.trim()),
      )
      .map((attribute) => [attribute.code, tl('attribute_required')]),
  )
  const sellerChanged =
    contactName !== details.seller.contactName ||
    contactPhone !== details.seller.contactPhone ||
    (city?.id ?? null) !== details.seller.cityId ||
    districtId !== details.seller.districtId
  const known = new Set(attributeItems.map(({ code }) => code))
  const nextContent: OlxPrepareContent = {
    ...content,
    categoryId,
    categoryConfirmed: categoryId != null,
    // Another category keeps only the values its own attributes accept.
    attributes:
      categoryId === initialCategory
        ? attributes
        : Object.fromEntries(
            Object.entries(attributes).filter(([code]) => known.has(code)),
          ),
    publicDescription: descriptionOnPart
      ? content.publicDescription
      : description.trim(),
    ...(sellerChanged
      ? {
          useDraftSellerDetails: true,
          contactName: contactName.trim(),
          contactPhone: contactPhone.trim(),
          cityId: city?.id ?? null,
          districtId,
        }
      : {}),
  }
  const nameChanged = name.trim() !== part.name
  const priceChanged = amount !== initialPrice
  const descriptionChanged = description.trim() !== initialDescription.trim()
  const partChanged =
    nameChanged || priceChanged || (descriptionChanged && descriptionOnPart)
  const draftChanged = JSON.stringify(nextContent) !== JSON.stringify(content)
  const changed = partChanged || draftChanged
  // Only what the seller changed here blocks saving; anything else the
  // check reports again, so a part that needs data can be saved field by field.
  const blocking =
    [
      nameChanged && nameError,
      priceChanged && priceError,
      descriptionChanged && descriptionError,
      categoryId !== initialCategory && categoryError,
      sellerChanged && (contactError ?? cityError ?? districtError),
    ].some(Boolean) ||
    categoryAttributes.items === undefined ||
    categoryAttributes.items === null ||
    districts === undefined

  async function save(event: FormEvent) {
    event.preventDefault()
    setShowErrors(true)
    if (blocking || saving.current) return
    if (row.status === 'ready' && !changed) return
    const signal = scope.current
    if (!signal || signal.aborted) return
    saving.current = true
    setPending(true)
    onPendingChange(true)
    setError(null)
    let saved = false
    try {
      requireLatestMutation({
        permission: 'olx.publications.manage',
        quota: false,
      })
      requireLatestMutation({ quota: false })
      if (draftChanged)
        await olxLiveApi.saveDraft(row.id, nextContent, draft.revision, {
          expectedAccountId: accountId,
          signal,
        })
      if (partChanged)
        await partsApi.update(
          row.id,
          {
            ...(nameChanged ? { name: name.trim() } : {}),
            ...(descriptionChanged && descriptionOnPart
              ? { publicDescription: description.trim() }
              : {}),
            desiredSalePrice: priceChanged
              ? { isSet: true, value: amount }
              : { isSet: false },
          },
          { signal },
        )
      saved = true
    } catch (failure) {
      if (signal.aborted) return
      const problem = normalizeApiProblem(failure)
      setError(
        problem.code === 'OLX_DRAFT_CHANGED'
          ? tp('changed')
          : (Object.values(problem.fieldErrors ?? {}).flat()[0] ??
              t('repairSaveFailed')),
      )
    } finally {
      saving.current = false
      if (!signal.aborted) {
        setPending(false)
        onPendingChange(false)
      }
    }
    if (saved && !signal.aborted) onSaved()
  }

  const locked = pending || disabled
  // The check names each missing field; at first only those are shown.
  const problems = row.problems ?? []
  const flagged = (...codes: string[]) =>
    !onlyIssues || problems.some(({ code }) => codes.includes(code))
  const flaggedAttribute = (code: string) =>
    !onlyIssues ||
    flagged('category_required', 'category_unconfirmed') ||
    problems.some(
      (problem) =>
        problem.code.startsWith('attribute_') && problem.field === code,
    ) ||
    (code === model?.code && flagged('compatibility_list_requires_catalog'))
  const showName = flagged('title_length')
  const showPrice = flagged('price_required', 'currency_unsupported')
  const showCategory = flagged('category_required', 'category_unconfirmed')
  // Make and model are picked together.
  const vehicleFlagged =
    (brand !== undefined && flaggedAttribute(brand.code)) ||
    (model !== undefined && flaggedAttribute(model.code))
  const shownAttributes = editable.filter(
    (attribute) =>
      flaggedAttribute(attribute.code) ||
      ((attribute === brand || attribute === model) && vehicleFlagged),
  )
  const showDescription = flagged('description_length')
  const showContact = flagged('contact_required')
  const showPhone = flagged('phone_invalid')
  const showCity = flagged(
    'city_required',
    'district_required',
    'district_invalid',
  )
  const showSeller = showContact || showPhone || showCity
  const anyField =
    showName ||
    showPrice ||
    showCategory ||
    shownAttributes.length > 0 ||
    showDescription ||
    showSeller
  const photos = preview?.part.photos ?? []
  const issues = row.status === 'ready' ? [] : [...new Set(row.issues ?? [])]
  const shown = (value: string | undefined) => (showErrors ? value : undefined)

  return (
    <form
      noValidate
      className="flex min-h-0 min-w-0 flex-1 flex-col"
      onSubmit={(event) => void save(event)}
    >
      <Body>
        {header}
        {issues.length > 0 && (
          <div className="grid gap-1.5">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <span className="rz-label">{t('issuesTitle')}</span>
              {onlyIssues && (
                <Button size="sm" disabled={locked} onClick={onEdit}>
                  <Pencil aria-hidden />
                  {tc('edit')}
                </Button>
              )}
            </div>
            <ul role="list" className="m-0 grid list-none gap-1.5 p-0">
              {issues.map((issue) => (
                <li
                  key={issue}
                  className="flex items-start gap-2 break-words text-sm"
                >
                  <CircleAlert
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-state-warn"
                  />
                  <span className="min-w-0">{issue}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!onlyIssues && (
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 5 }, (_, index) => (
              <Cover
                key={index}
                url={photos[index]}
                alt={`${part.name} · ${String(index + 1)}`}
                {...(index === 0 ? { badge: t('cover') } : {})}
              />
            ))}
          </div>
        )}
        {onlyIssues && !anyField && (
          <p className="rz-caption m-0">{t('fixWithEdit')}</p>
        )}
        {showName && (
          <Field
            label={tl('partName')}
            required
            hint={t('titleOnOlx', {
              title: olxTitle,
              count: olxTitle.length,
            })}
            error={shown(nameError)}
          >
            <TextInput
              disabled={locked}
              maxLength={200}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
        )}
        {showPrice && (
          <Field label={tl('price')} required error={shown(priceError)}>
            <MoneyInput
              currency={preview?.part.currency ?? null}
              disabled={locked}
              numeric
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </Field>
        )}
        {showCategory && (
          <SelectPicker
            label={tl('category')}
            showLabel
            required
            disabled={locked || !catalogue.items}
            busy={catalogue.items === undefined}
            placeholder={tl('choose')}
            value={categoryId?.toString() ?? ''}
            onValueChange={(value) => {
              setMakeFilter(null)
              setCategoryId(Number(value) || null)
            }}
            error={
              catalogue.items === null ? t('failedRead') : shown(categoryError)
            }
            options={categories.map((item) => ({
              value: String(item.id),
              label: item.name,
              description: item.path.split(' / ').slice(0, -1).join(' / '),
            }))}
          />
        )}
        {onlyIssues &&
        !showCategory &&
        shownAttributes.length === 0 ? null : categoryAttributes.items ===
          undefined ? (
          <SkeletonFields count={2} label={tl('loading')} />
        ) : categoryAttributes.items === null ? (
          <Notice
            tone="danger"
            action={
              <Button onClick={categoryAttributes.retry}>{tl('retry')}</Button>
            }
          >
            {t('failedRead')}
          </Notice>
        ) : (
          shownAttributes.map((attribute) =>
            attribute === model ? (
              <OlxCompatibilityPicker
                key={attribute.code}
                brand={brand}
                brandCode={brandCode}
                make={makes.make}
                disabled={locked}
                required={attribute.required}
                error={shown(attributeErrors.get(attribute.code))}
                value={vehicleCodes}
                onChange={changeVehicles}
              />
            ) : (
              <OlxAttributeField
                key={attribute.code}
                attribute={
                  attribute === brand
                    ? (makes.attribute ?? attribute)
                    : attribute
                }
                onRetryMakes={
                  attribute === brand && makes.failed ? makes.retry : undefined
                }
                disabled={locked}
                error={shown(attributeErrors.get(attribute.code))}
                value={
                  attribute === brand && model
                    ? brandCode
                      ? [brandCode]
                      : []
                    : (attributes[attribute.code] ?? [])
                }
                onChange={(value) => {
                  if (attribute === brand && model) {
                    value = makes.select(value)
                    if (vehicleCodes.length) return
                  }
                  setAttributes((current) => ({
                    ...current,
                    [attribute.code]: value,
                  }))
                }}
              />
            ),
          )
        )}
        {model && shownAttributes.includes(model) && (
          <OlxCompatibilityList
            value={vehicleCodes}
            known={vehicles}
            disabled={locked}
            onResolve={setVehicles}
            onChange={changeVehicles}
          />
        )}
        {showDescription && (
          <Field
            label={tl('description')}
            required
            hint={t('descriptionCount', { count: descriptionLength })}
            error={shown(descriptionError)}
          >
            <TextArea
              disabled={locked}
              maxLength={9000}
              rows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </Field>
        )}
        {showSeller && (
          <fieldset className="m-0 grid min-w-0 gap-4 border-0 border-t border-app-line p-0 pt-4 md:grid-cols-2">
            <legend className="rz-label float-left mb-1 md:col-span-2">
              {tl('sellerDetails')}
            </legend>
            {showContact && (
              <Field label={tl('contact')} required error={shown(contactError)}>
                <TextInput
                  disabled={locked}
                  maxLength={100}
                  autoComplete="name"
                  value={contactName}
                  onChange={(event) => setContactName(event.target.value)}
                />
              </Field>
            )}
            {showPhone && (
              <Field label={tl('phone')}>
                <TextInput
                  type="tel"
                  disabled={locked}
                  maxLength={30}
                  autoComplete="tel"
                  value={contactPhone}
                  onChange={(event) => setContactPhone(event.target.value)}
                />
              </Field>
            )}
            {showCity && (
              <OlxCityPicker
                cityId={city?.id ?? null}
                fieldLabel={tl('city')}
                selectedLabel={city?.label ?? tl('choose')}
                required
                disabled={locked}
                error={shown(cityError)}
                load={olxLiveApi.cities}
                onPick={(value) => {
                  if (value?.id === city?.id) return
                  setCity(value && { id: value.id, label: olxCityLabel(value) })
                  setDistrictId(null)
                }}
              />
            )}
            {!showCity ? null : districts === undefined ? (
              <SkeletonFields count={1} label={tl('loading')} />
            ) : (
              districts.length > 0 && (
                <SelectPicker
                  label={tl('district')}
                  showLabel
                  required
                  disabled={locked}
                  searchable={districts.length > 7}
                  placeholder={tl('choose')}
                  value={districtId?.toString() ?? ''}
                  onValueChange={(value) =>
                    setDistrictId(Number(value) || null)
                  }
                  error={shown(districtError)}
                  options={districts.map((item) => ({
                    value: String(item.id),
                    label: item.name,
                  }))}
                />
              )
            )}
          </fieldset>
        )}
        {error && (
          <Notice tone="danger" role="alert">
            {error}
          </Notice>
        )}
      </Body>
      <Foot>
        <Button asChild size="sm" variant="quiet" className="mr-auto">
          <Link to={partHref} onClick={onNavigate}>
            {t('queueRepairOpenPart')}
          </Link>
        </Button>
        {onCancel && (
          <Button disabled={pending} onClick={onCancel}>
            {tc('cancel')}
          </Button>
        )}
        {anyField && (
          <Button
            type="submit"
            variant="primary"
            disabled={locked || (row.status === 'ready' && !changed)}
            aria-busy={pending}
          >
            {pending ? tc('saving') : t('saveAndCheck')}
          </Button>
        )}
      </Foot>
    </form>
  )
}
