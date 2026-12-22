import { hasPlacementStock } from '../warehouses/placement-availability'
import { locationContentsMessages } from '../inventory/location-contents-messages'
import { localizeApiError } from '@/api/error-localization'
import { PartCategoryPicker } from './PartCategoryPicker'
import { PartSourceFilter } from './PartSourceFilter'
import { PartLocationCard } from './PartLocationCard'
import { PartNotesCard } from './PartNotesCard'
import { PartOlxLoading, PartOlxPage } from './PartOlxPage'
import { PartOlxDiagnostics } from './PartOlxDiagnostics'
import { PartMarketplaceCard } from './PartMarketplaceCard'
import { usePartOlxConnection } from './part-olx-marketplace'
import { OlxBatchSheet, type OlxBatchPart } from '../olx/OlxBatchSheet'
import {
  OlxBatchMaintenanceSheet,
  type OlxBatchMaintenanceMode,
} from '../olx/OlxBatchMaintenanceSheet'
import type { OlxQueueNavigationState } from '../olx/OlxPublicationQueue'
import { olxBatchMessages } from '../olx/olx-batch-messages'
import { PartPriceDrawer } from './PartPriceDrawer'
import { PartPeekHeaderSkeleton, PartPeekSkeleton } from './PartPeekSkeleton'
import { CabinetLoadingContent } from '../loading-screen'
import { PartFormSkeleton } from '../form-skeletons'
import { PlacementSkeleton } from '../inventory/PlacementSkeleton'
import { FormPage } from '../form-page'
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  Link,
  Navigate,
  useLocation,
  useMatch,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router'
import {
  ChevronDown,
  ChevronUp,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Lock,
  Car as CarIcon,
  CircleMinus,
  MapPin,
  Package,
  Pencil,
  ShoppingBag,
  Send,
  Store,
  Tag,
  Plus,
  Printer,
  RefreshCw,
  SearchX,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react'
import {
  ActionMenu,
  Amount,
  DateValue,
  PhotoFileField,
  PhotoGrid,
  Card,
  PanelFooter,
  CodeChip,
  SectionPanel,
  Sheet,
  PillGroup,
  QuantityStepper,
  Skeleton,
  SkeletonRows,
  BulkBar,
  Button,
  ConfirmDialog,
  DataTable,
  ErrorState,
  Field,
  FilterOption,
  FilterPopover,
  InlineEdit,
  Notice,
  SearchInput,
  SelectPicker,
  StateScreen,
  StatusPill,
  TextArea,
  TextInput,
  useOptionalToast,
  type StatusTone,
} from '@/components/app'
import { cn } from '@/lib/utils'
import { formatFileSize } from '@/components/app/format'
import {
  commonMessages,
  translate,
  useFormat,
  useLocale,
  useT,
  type Locale,
  type Translate,
} from '@/i18n'
import { partsListMessages } from './parts-list-messages'
import { PartLocationFilters, WITHOUT_LOCATION } from './PartLocationFilters'
import { partDetailMessages } from './part-detail-messages'
import { partFormMessages } from './part-form-messages'
import { CompatibilityRows, ConditionTile } from './PartFormChoices'
import {
  conditionLabel,
  conditionPhrase,
  historyChange,
  historyDetails,
  historyKind,
  type HistoryKind,
  historyLabel,
  PIECES_UNIT,
  partEditingRestriction,
  sourceLabel,
  unitLabel,
} from './part-labels'
import {
  partsApi,
  type PartCondition,
  type PartFacets,
  type PartOrigin,
  type PartSearchItem,
  type PartSearchRequest,
  type CreatePartRequest,
  type UpdatePartRequest,
  type PartDetail,
  type PartCompatibilities,
} from '@/api/parts'
import { carsApi, type Car, type CarListItem } from '@/api/cars'
import { intakesApi, type IntakeListItem } from '@/api/intakes'
import { mediaApi } from '@/api/media'
import { useCabinet } from '../CabinetContext'
import { cabinetPath } from '../cabinet-paths'
import { FeatureGate } from '../FeatureFlags'
import { RedesignShell } from '../redesign-shell'
import { FEATURE_FLAGS } from '@/api/feature-flags'
import type { CabinetModuleScreenProps } from '../ModuleBoundary'
import {
  cabinetModules,
  type CabinetModuleDefinition,
} from '../module-registry'
import { evaluateModuleAccess, type ModuleAccessDecision } from '../policy'
import { inventoryApi, type PartInventoryZone } from '@/api/inventory'
import { PartPlacementPicker } from '../inventory/PartPlacementPicker'
import {
  emptyPartPlacement,
  type PartPlacement,
} from '../inventory/part-placement-state'
import { usePlacementOptions } from '../inventory/usePlacementOptions'
import { placementMessages } from '../inventory/part-placement-messages'
import { placementMessages as movePlacementMessages } from '../inventory/placement-messages'
import { normalizeApiProblem } from '@/api/errors'
import type { ApiProblem } from '@/api/contracts'
import { useLatestMutationGuard } from '../use-latest-mutation-guard'
import { waitForDelay } from '@/api/core-request-budget'
import { tenantRequestScope } from '../tenant-request-scope'
import {
  compatibilityInputs,
  editableCompatibility,
  isBlankRow,
  isDonorCompatibility,
  isEditableCompatibility,
  matchesSavedCompatibility,
  replacementCompatibilityInputs,
  rowsProblem,
  type CompatibilityRow,
} from './compatibility-rows'
import {
  DRAFT_PARAM,
  clearPartDraft,
  readPartDraft,
  savePartDraft,
  sourceCreateHref,
} from './source-return'
import type { SupportedCurrency } from '@/i18n'
import { MoneyInput } from '../currency/price-currency'
import {
  useAccountingCurrency,
  useFirstPriceGuard,
} from '../currency/use-accounting-currency'
import { usePriceSlots, type PriceSlots } from '../currency/use-price-slots'
import { amountPrecisionError } from '../currency/amount-precision'
import { isLostResponse, lostResponseMessages } from '../lost-response'

const PartPlacementDrawer = lazy(() =>
  import('../warehouses/WarehousesScreen').then((module) => ({
    default: module.PartPlacementDrawer,
  })),
)

const partStatuses = new Set(['available', 'reserved', 'sold'])
/** Every group the filter panel draws; the server counts each one for us. */
const FACET_DIMENSIONS = [
  'status',
  'condition',
  'origin',
  'make',
  'model',
  'warehouse',
  'zone',
] as const
const positiveInteger = (value: string | null, fallback: number) => {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}
const pageSizeParam = (value: string | null, fallback: number) => {
  const parsed = positiveInteger(value, fallback)
  return parsed !== 10 && parsed <= 100 ? parsed : fallback
}
const statusPresentation = (
  status: string,
  locale: Locale,
): { label: string; tone: StatusTone } => {
  const label = (key: 'statusAvailable' | 'statusReserved' | 'statusSold') =>
    translate(partsListMessages, locale, key)
  if (status === 'available')
    return { label: label('statusAvailable'), tone: 'ok' }
  if (status === 'reserved')
    return { label: label('statusReserved'), tone: 'warn' }
  if (status === 'sold') return { label: label('statusSold'), tone: 'danger' }
  return { label: status, tone: 'neutral' }
}

const optional = (value: string) => value.trim() || undefined
const optionalNumber = (value: string) =>
  value.trim() ? Number(value) : undefined
const normalizedIds = (values: string[]) => [
  ...new Set(values.map((value) => value.trim()).filter(Boolean)),
]

interface SourceOptions {
  cars: CarListItem[]
  intakes: IntakeListItem[]
  carsUnavailable: boolean
  intakesUnavailable: boolean
}

function useSourceOptions(
  loadCars: boolean,
  loadIntakes: boolean,
): SourceOptions {
  const [options, setOptions] = useState<SourceOptions>({
    cars: [],
    intakes: [],
    carsUnavailable: false,
    intakesUnavailable: false,
  })
  useEffect(() => {
    if (!loadCars) return
    const controller = new AbortController()
    void carsApi
      .list(
        { status: 'active', page: 1, pageSize: 100 },
        { signal: controller.signal },
      )
      .then(
        (page) => {
          if (!controller.signal.aborted)
            setOptions((current) => ({
              ...current,
              cars: page.items.filter((car) => car.status !== 'archived'),
              carsUnavailable: false,
            }))
        },
        () => {
          if (!controller.signal.aborted)
            setOptions((current) => ({
              ...current,
              carsUnavailable: true,
            }))
        },
      )
    return () => controller.abort()
  }, [loadCars])
  useEffect(() => {
    if (!loadIntakes) return
    const controller = new AbortController()
    void intakesApi
      .list({ page: 1, pageSize: 100 }, { signal: controller.signal })
      .then(
        (page) => {
          if (!controller.signal.aborted)
            setOptions((current) => ({
              ...current,
              intakes: page.items,
              intakesUnavailable: false,
            }))
        },
        () => {
          if (!controller.signal.aborted)
            setOptions((current) => ({
              ...current,
              intakesUnavailable: true,
            }))
        },
      )
    return () => controller.abort()
  }, [loadIntakes])
  return options
}

const carLabel = (
  car: Pick<CarListItem, 'code' | 'brand' | 'model' | 'year'>,
) => `${car.code} · ${car.brand} ${car.model} (${car.year})`
const intakeLabel = (intake: IntakeListItem, locale: Locale) =>
  `${intake.name ?? translate(partFormMessages, locale, 'intakeNoName')} · ${intake.supplier ?? translate(partFormMessages, locale, 'intakeNoSupplier')}`

const accessState = (cabinet: ReturnType<typeof useCabinet>) =>
  cabinet.status === 'ready' && cabinet.snapshot
    ? { status: 'ready' as const, snapshot: cabinet.snapshot, error: null }
    : cabinet.status === 'error'
      ? { status: 'error' as const, snapshot: null, error: cabinet.error }
      : { status: 'loading' as const, snapshot: null, error: null }

const withoutQuota = (definition: CabinetModuleDefinition) => {
  const { quotaResource: _quotaResource, ...unmetered } = definition
  return unmetered
}

function AccessDenied({ decision }: { decision: ModuleAccessDecision }) {
  const t = useT(partsListMessages)
  const message =
    decision.kind === 'quota-exhausted'
      ? t('accessQuota')
      : decision.kind === 'subscription-blocked'
        ? t('accessSubscription')
        : decision.kind === 'access-loading'
          ? t('accessLoading')
          : decision.kind === 'access-error'
            ? t('accessError')
            : t('accessDenied')
  return (
    <Notice role="alert" tone="warn">
      {message}
    </Notice>
  )
}

const allowedToView = (
  definition: CabinetModuleDefinition,
  cabinet: ReturnType<typeof useCabinet>,
) =>
  evaluateModuleAccess(definition, accessState(cabinet), 'view').kind ===
  'allowed'

export function PartsScreen({ definition }: CabinetModuleScreenProps) {
  const cabinet = useCabinet()
  const t = useT(partsListMessages)
  const to = useT(olxBatchMessages)
  const tc = useT(commonMessages)
  const { locale } = useLocale()
  const { requireLatestMutation } = useLatestMutationGuard(definition)
  const { partId } = useParams<{ partId: string }>()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [items, setItems] = useState<PartSearchItem[]>([])
  const [olxConnected, setOlxConnected] = useState(false)
  const [facets, setFacets] = useState<PartFacets | null>(null)
  const [pageMeta, setPageMeta] = useState<{
    page: number
    totalPages: number
    total: number
  } | null>(null)
  const [delayedSearch, setDelayedSearch] = useState<string | null>(null)
  const [settledSearchKey, setSettledSearchKey] = useState<string | null>(null)
  const [detail, setDetail] = useState<PartDetail | null>(null)
  const [filteredCarResult, setFilteredCarResult] = useState<{
    key: string
    cars: Car[]
  } | null>(null)
  const appliedCarPresetRef = useRef('')
  const [history, setHistory] = useState<Awaited<
    ReturnType<typeof partsApi.history>
  > | null>(null)
  // Holds why, not just whether: a dead network and a broken server ask for
  // different words, and only one of them is worth retrying right now.
  const [error, setError] = useState<ApiProblem | null>(null)
  const isNew = location.pathname.endsWith('/new')
  const isEdit = location.pathname.endsWith('/edit')
  const isOlx = useMatch('/app/:tenant/parts/:partId/olx') !== null
  const { status, targetTenant, snapshot } = cabinet
  const sourceOwner = `${snapshot?.tenantId}:${snapshot?.userId}:${snapshot?.generation}`
  const canReadPartOlx =
    status === 'ready' &&
    Boolean(targetTenant) &&
    snapshot?.tenantId === targetTenant?.id &&
    snapshot?.permissions.has('parts.view') === true
  const canPublishOlx =
    canReadPartOlx && snapshot.permissions.has('olx.publications.manage')
  const hasOlxIntegrationPermission =
    canReadPartOlx && snapshot.permissions.has('olx.integration.manage')
  const canCheckOlx =
    (canPublishOlx || hasOlxIntegrationPermission) && Boolean(partId)
  const { result: olxConnection } = usePartOlxConnection(canCheckOlx)
  const olxAvailable = olxConnection?.available === true
  const canViewOlx = canPublishOlx && olxAvailable
  const olxSettingsHref =
    olxAvailable && hasOlxIntegrationPermission && targetTenant
      ? cabinetPath(targetTenant.slug, 'integrations', 'olx')
      : null
  const createDecision = evaluateModuleAccess(
    definition,
    accessState(cabinet),
    'mutation',
  )
  const manageDecision = evaluateModuleAccess(
    withoutQuota(definition),
    accessState(cabinet),
    'mutation',
  )
  const canManage = manageDecision.kind === 'allowed'

  const [reloadToken, setReloadToken] = useState(0)
  // Filters reset the selection and peek. Paging keeps the picks.
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [filterPickedNames, setFilterPickedNames] = useState<
    ReadonlyMap<string, string>
  >(new Map())
  const [filterPickStatus, setFilterPickStatus] = useState<
    'loading' | 'failed' | null
  >(null)
  const filterPickRequest = useRef<AbortController | null>(null)
  const [olxBatch, setOlxBatch] = useState<{
    mode: 'publish' | OlxBatchMaintenanceMode
    parts: OlxBatchPart[]
    owner: string
  } | null>(null)
  const batchChanged = useRef(false)
  const marketplacesTrigger = useRef<HTMLButtonElement>(null)
  const [peekId, setPeekId] = useState<string | null>(null)
  const navigateList = useNavigate()
  const toast = useOptionalToast()
  const originNoticeShown = useRef(false)
  const removedOrigin =
    searchParams.get('origin')?.toLowerCase() === 'free' ||
    (location.state as { removedOrigin?: boolean } | null)?.removedOrigin ===
      true
  useEffect(() => {
    if (!removedOrigin || isNew || partId) {
      originNoticeShown.current = false
      return
    }
    if (originNoticeShown.current) return
    originNoticeShown.current = true
    toast?.show({ tone: 'info', message: t('removedOrigin') })
  }, [removedOrigin, isNew, partId, t, toast])
  const links = {
    cars: allowedToView(cabinetModules.cars, cabinet),
    intakes: allowedToView(cabinetModules.intakes, cabinet),
    orders: allowedToView(cabinetModules.orders, cabinet),
    inventory: allowedToView(cabinetModules.inventory, cabinet),
  }
  const filters = useMemo(() => {
    const one = (name: string) => searchParams.get(name)?.trim() ?? ''
    const status = one('status')
    return {
      marketplace: one('marketplace') === 'olx' ? 'olx' : '',
      q: one('q'),
      status: partStatuses.has(status) ? status : '',
      condition: one('condition'),
      origin: ['car', 'batch'].includes(one('origin')) ? one('origin') : '',
      makeId: one('make'),
      modelId: one('model'),
      warehouseId: one('warehouse'),
      zoneId: one('zone'),
      sectionId: one('without_section') === '1' ? '' : one('section'),
      shelfId:
        one('without_section') === '1' || one('without_shelf') === '1'
          ? ''
          : one('shelf'),
      withoutSection: one('without_section') === '1',
      withoutShelf:
        one('without_section') !== '1' && one('without_shelf') === '1',
      page: positiveInteger(searchParams.get('page'), 1),
      pageSize: pageSizeParam(searchParams.get('per_page'), 30),
      carIds: normalizedIds(searchParams.getAll('car_ids')),
      intakeIds: normalizedIds(searchParams.getAll('intake_ids')),
    }
  }, [searchParams])

  /** The screen's URL, said the way the search endpoint wants to hear it. */
  const searchRequest = useMemo<PartSearchRequest>(
    () => ({
      ...(filters.q ? { query: filters.q } : {}),
      ...(filters.status ? { statuses: [filters.status] } : {}),
      ...(filters.marketplace === 'olx' ? { olxStatus: 'olx' as const } : {}),
      ...(filters.condition
        ? { conditions: [filters.condition as PartCondition] }
        : {}),
      ...(filters.origin
        ? { originTypes: [filters.origin as PartOrigin] }
        : {}),
      ...(filters.warehouseId ? { warehouseIds: [filters.warehouseId] } : {}),
      ...(filters.zoneId ? { zoneIds: [filters.zoneId] } : {}),
      ...(filters.sectionId ? { sectionIds: [filters.sectionId] } : {}),
      ...(filters.shelfId ? { shelfIds: [filters.shelfId] } : {}),
      ...(filters.withoutSection ? { missingSection: true } : {}),
      ...(filters.withoutShelf ? { missingShelf: true } : {}),
      ...(filters.carIds.length > 0 ? { carIds: filters.carIds } : {}),
      ...(filters.intakeIds.length > 0 ? { intakeIds: filters.intakeIds } : {}),
      ...(filters.makeId || filters.modelId
        ? {
            compatibility: {
              ...(filters.makeId ? { makeIds: [filters.makeId] } : {}),
              ...(filters.modelId ? { modelIds: [filters.modelId] } : {}),
            },
          }
        : {}),
      page: filters.page,
      pageSize: filters.pageSize,
    }),
    [filters],
  )
  const searchKey = JSON.stringify(searchRequest)
  const selectionScope = JSON.stringify({
    owner: sourceOwner,
    ...searchRequest,
    page: undefined,
    pageSize: undefined,
  })
  const [pickScope, setPickScope] = useState(selectionScope)
  if (pickScope !== selectionScope) {
    setPickScope(selectionScope)
    setPicked(new Set())
    setFilterPickedNames(new Map())
    setFilterPickStatus(null)
    setOlxBatch(null)
    setPeekId(null)
  }
  useLayoutEffect(
    () => () => filterPickRequest.current?.abort(),
    [selectionScope, isNew, partId],
  )
  const filteredCarKey = filters.carIds.join(',')
  const filteredCars = useMemo(
    () =>
      filteredCarResult?.key === filteredCarKey ? filteredCarResult.cars : [],
    [filteredCarKey, filteredCarResult],
  )

  useEffect(() => {
    if (partId || isNew || !links.cars || filters.carIds.length === 0) return
    const controller = new AbortController()
    void Promise.all(
      filters.carIds.map((id) =>
        carsApi.get(id, { signal: controller.signal }).then(
          (car) => car,
          () => null,
        ),
      ),
    ).then((cars) => {
      if (!controller.signal.aborted)
        setFilteredCarResult({
          key: filteredCarKey,
          cars: cars.filter((car): car is Car => car !== null),
        })
    })
    return () => controller.abort()
  }, [filteredCarKey, filters.carIds, isNew, links.cars, partId])

  useEffect(() => {
    if (
      partId ||
      isNew ||
      filters.carIds.length !== 1 ||
      filteredCars.length !== 1 ||
      !facets ||
      appliedCarPresetRef.current === filteredCarKey
    )
      return

    const car = filteredCars[0]
    if (!car) return
    const sameName = (left: string, right: string) =>
      left.trim().localeCompare(right.trim(), undefined, {
        sensitivity: 'accent',
      }) === 0
    const make = facets.makes.find((value) => sameName(value.name, car.brand))
    const model = facets.models.find((value) => sameName(value.name, car.model))
    const warehouse =
      facets.warehouses.length === 1 ? facets.warehouses[0] : undefined
    const zone = facets.zones.length === 1 ? facets.zones[0] : undefined
    const next = new URLSearchParams(searchParams)

    if (!filters.makeId && make) next.set('make', make.id)
    if (!filters.modelId && model) next.set('model', model.id)
    if (!filters.warehouseId && warehouse) next.set('warehouse', warehouse.id)
    if (!filters.zoneId && zone) next.set('zone', zone.id)
    next.delete('page')

    appliedCarPresetRef.current = filteredCarKey
    if (next.toString() !== searchParams.toString())
      setSearchParams(next, { replace: true })
  }, [
    facets,
    filteredCarKey,
    filteredCars,
    filters.carIds.length,
    filters.makeId,
    filters.modelId,
    filters.warehouseId,
    filters.zoneId,
    isNew,
    partId,
    searchParams,
    setSearchParams,
  ])

  useEffect(() => {
    if (partId || isNew) return
    const next = new URLSearchParams(searchParams)
    for (const name of [
      'condition',
      'origin',
      'make',
      'model',
      'warehouse',
      'zone',
      'section',
      'shelf',
    ] as const) {
      const raw = searchParams.get(name)
      if (raw === null) continue
      const trimmed = raw.trim()
      if (trimmed) next.set(name, trimmed)
      else next.delete(name)
    }
    if (searchParams.get('origin')?.toLowerCase() === 'free') {
      next.delete('origin')
      next.set('page', '1')
    }
    for (const name of ['without_section', 'without_shelf']) {
      if (next.has(name) && next.get(name) !== '1') next.delete(name)
    }
    if (filters.withoutSection) {
      next.delete('section')
      next.delete('shelf')
      next.delete('without_shelf')
    } else if (filters.withoutShelf) next.delete('shelf')
    const rawStatus = searchParams.get('status')
    if (rawStatus !== null && !partStatuses.has(rawStatus))
      next.delete('status')
    next.delete('olx')
    if (filters.marketplace) next.set('marketplace', filters.marketplace)
    else next.delete('marketplace')
    const rawPage = searchParams.get('page')
    if (rawPage !== null && String(filters.page) !== rawPage)
      next.set('page', String(filters.page))
    const rawPageSize = searchParams.get('per_page')
    if (rawPageSize !== null && String(filters.pageSize) !== rawPageSize)
      next.set('per_page', String(filters.pageSize))
    for (const [name, values] of [
      ['car_ids', filters.carIds],
      ['intake_ids', filters.intakeIds],
    ] as const) {
      const rawValues = searchParams.getAll(name)
      if (
        rawValues.length === values.length &&
        rawValues.every((value, index) => value === values[index])
      )
        continue
      next.delete(name)
      values.forEach((value) => next.append(name, value))
    }
    if (next.toString() !== searchParams.toString())
      setSearchParams(next, {
        replace: true,
        ...(searchParams.get('origin')?.toLowerCase() === 'free'
          ? { state: { removedOrigin: true } }
          : {}),
      })
  }, [filters, isNew, partId, searchParams, setSearchParams])

  useEffect(() => {
    const controller = new AbortController()
    if (partId && !isEdit) {
      void Promise.all([
        partsApi.get(partId, { signal: controller.signal }),
        isOlx
          ? Promise.resolve(null)
          : partsApi.history(partId, { signal: controller.signal }),
      ])
        .then(([result, nextHistory]) => {
          if (controller.signal.aborted) return
          setDetail(result)
          setHistory(nextHistory)
          setError(null)
        })
        .catch((failure: unknown) => {
          if (!controller.signal.aborted) setError(normalizeApiProblem(failure))
        })
      return () => controller.abort()
    }
    if (!partId && !isNew) {
      const signal = AbortSignal.any([
        controller.signal,
        tenantRequestScope.signal,
      ])
      // Retry just the throttled read. Keep the last successful page for
      // this filter visible and discard pending retries on navigation.
      async function load<T>(read: () => Promise<T>) {
        try {
          return await read()
        } catch (error) {
          const problem = normalizeApiProblem(error)
          if (signal.aborted || problem.status !== 429) throw error
          setDelayedSearch(searchKey)
          await waitForDelay(
            Math.max(1, problem.retryAfterSeconds ?? 60) * 1000,
            signal,
          )
          signal.throwIfAborted()
          return read()
        }
      }
      void Promise.all([
        load(() => partsApi.search(searchRequest, { signal })),
        load(() =>
          partsApi.facets(searchRequest, FACET_DIMENSIONS, { signal }),
        ),
      ])
        .then(([page, nextFacets]) => {
          if (signal.aborted) return
          setDelayedSearch(null)
          setItems(page.items)
          setOlxConnected(page.olxConnected === true)
          setPageMeta({
            page: page.page,
            totalPages: page.totalPages,
            total: page.total,
          })
          setFacets(nextFacets)
          setError(null)
          setSettledSearchKey(searchKey)
        })
        .catch((failure: unknown) => {
          if (!signal.aborted) {
            controller.abort()
            setDelayedSearch(null)
            setError(normalizeApiProblem(failure))
            setSettledSearchKey(searchKey)
          }
        })
    }
    return () => controller.abort()
  }, [
    createDecision.kind,
    isEdit,
    isNew,
    isOlx,
    partId,
    reloadToken,
    searchKey,
    searchRequest,
  ])

  if (isNew && createDecision.kind !== 'allowed')
    return <AccessDenied decision={createDecision} />
  if (isEdit && manageDecision.kind !== 'allowed')
    return <AccessDenied decision={manageDecision} />
  if (isNew)
    return (
      <PartForm
        canViewCars={links.cars}
        canViewIntakes={links.intakes}
        requireLatestMutation={requireLatestMutation}
        title={translate(partFormMessages, locale, 'newPart')}
      />
    )
  if (isEdit && partId)
    return (
      <PartEdit
        key={partId}
        canViewCars={links.cars}
        canViewIntakes={links.intakes}
        partId={partId}
        requireLatestMutation={requireLatestMutation}
      />
    )
  if (
    partId &&
    isOlx &&
    status === 'ready' &&
    targetTenant &&
    !canViewOlx &&
    !olxSettingsHref &&
    (!canCheckOlx || olxConnection !== undefined)
  )
    return (
      <Navigate to={cabinetPath(targetTenant.slug, 'parts', partId)} replace />
    )
  if (partId)
    return (
      <PartDetailScreen
        key={partId}
        detail={detail?.id === partId ? detail : null}
        history={history}
        error={error !== null}
        partId={partId}
        canManage={canManage}
        isOlx={isOlx}
        canViewOlx={canViewOlx}
        isOlxLoading={canPublishOlx && olxConnection === undefined}
        showOlxMarketplace={!canCheckOlx || olxAvailable}
        olxScopeKey={JSON.stringify([targetTenant?.id, snapshot?.generation])}
        olxSettingsHref={olxSettingsHref}
        links={links}
        requireLatestMutation={requireLatestMutation}
        tenantSlug={cabinet.targetTenant?.slug ?? ''}
        onPriceSaved={(saved) => {
          setDetail((current) => (current?.id === partId ? saved : current))
          setReloadToken((value) => value + 1)
        }}
        onNotesSaved={(notes) => {
          setDetail((current) =>
            current?.id === partId ? { ...current, notes } : current,
          )
          setReloadToken((value) => value + 1)
        }}
        onPlacementSaved={() => setReloadToken((value) => value + 1)}
        placementRevision={reloadToken}
      />
    )

  /** Counts arrive per dimension; a value with no row simply has none. */
  const facetCount = (dimension: keyof PartFacets, id: string) =>
    facets?.[dimension].find((value) => value.id === id)?.count
  const facetTotal = (dimension: keyof PartFacets) =>
    facets === null
      ? undefined
      : facets[dimension].reduce((sum, value) => sum + value.count, 0)
  const statusTotal = facetTotal('statuses')

  const updatePage = (page: number) => {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(page))
    setSearchParams(next)
  }
  const resetFilters = () =>
    setSearchParams(new URLSearchParams(), { flushSync: true })
  const updateFilter = (name: string, value: string, list = false) => {
    const next = new URLSearchParams(searchParams)
    next.delete(name)
    // Keep unfinished search text intact; filters.q trims only the API query.
    const nextValue = name === 'q' ? value : value.trim()
    if (list) {
      normalizedIds(value.split(',')).forEach((entry) =>
        next.append(name, entry),
      )
    } else if (nextValue) {
      next.set(name, nextValue)
    }
    next.delete('page')
    setSearchParams(next, { flushSync: name === 'q' })
  }
  /** Which filters are on, so the reset button knows whether it has work. */
  const activeFilters: string[] = (
    [
      ['q', filters.q],
      ['status', filters.status],
      ['condition', filters.condition],
      ['marketplace', filters.marketplace],
      ['origin', filters.origin],
      ['make', filters.makeId],
      ['model', filters.modelId],
      ['warehouse', filters.warehouseId],
      ['zone', filters.zoneId],
      ['section', filters.sectionId],
      ['shelf', filters.shelfId],
      ['without_section', filters.withoutSection ? '1' : ''],
      ['without_shelf', filters.withoutShelf ? '1' : ''],
    ] as const
  )
    .filter(([, value]) => value !== '')
    .map(([key]) => String(key))
    .concat(filters.carIds.length > 0 ? ['car_ids'] : [])
    .concat(filters.intakeIds.length > 0 ? ['intake_ids'] : [])

  /**
   * Edits one field of one part in place. PUT /parts/{id} replaces the record,
   * so the current one is read first and written back whole with the single
   * change applied — the same reason the bulk price change reads first.
   * Returns the message to show in the cell, or null when it went through.
   */
  const rewritePart = async (
    id: string,
    change: (current: UpdatePartRequest) => UpdatePartRequest | string,
  ): Promise<string | null> => {
    try {
      const scope = requireLatestMutation({ quota: false })
      const current = await partsApi.get(id, { signal: scope.signal })
      const next = change({
        name: current.name,
        condition: current.condition,
        notes: current.notes,
        quantity: current.quantityTotal,
        partType: current.partType,
        unit: current.unit,
        photoKeys: current.photos.map((photo) => photo.storageKey),
        desiredSalePrice: { isSet: false },
      })
      if (typeof next === 'string') return next
      await partsApi.update(id, next, { signal: scope.signal })
      setReloadToken((value) => value + 1)
      return null
    } catch {
      return t('rowSaveFailed')
    }
  }

  const facetName = (dimension: keyof PartFacets, id: string) =>
    facets?.[dimension].find((value) => value.id === id)?.name
  const statusTabs = [
    { value: '', label: t('all'), dot: null },
    { value: 'available', label: t('statusInStock'), dot: 'rz-dot--ok' },
    { value: 'reserved', label: t('statusReserved'), dot: 'rz-dot--warn' },
    { value: 'sold', label: t('statusSold'), dot: 'rz-dot--danger' },
  ] as const
  const totals = [
    { key: 'all', value: statusTotal ?? 0, label: t('totalAll') },
    {
      key: 'available',
      value: facetCount('statuses', 'available') ?? 0,
      label: t('totalAvailable'),
    },
    {
      key: 'reserved',
      value: facetCount('statuses', 'reserved') ?? 0,
      label: t('totalReserved'),
    },
    {
      key: 'sold',
      value: facetCount('statuses', 'sold') ?? 0,
      label: t('totalSold'),
    },
  ]
  const selectedSourceCar =
    filters.carIds.length === 1
      ? filteredCars.find((car) => car.id === filters.carIds[0])
      : undefined
  const canManageOlx =
    olxConnected &&
    canManage &&
    cabinet.snapshot?.tenantId === cabinet.targetTenant?.id &&
    cabinet.snapshot?.permissions.has('olx.publications.manage') === true

  function cancelFilterSelection() {
    filterPickRequest.current?.abort()
    filterPickRequest.current = null
    setFilterPickStatus(null)
  }

  async function selectAllByFilter() {
    if (!canManageOlx || filterPickRequest.current) return
    const controller = new AbortController()
    filterPickRequest.current = controller
    const signal = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    setFilterPickStatus('loading')
    try {
      const request = { ...searchRequest, page: 1, pageSize: 100 }
      const first = await partsApi.search(request, { signal })
      const names = new Map(first.items.map((part) => [part.id, part.name]))
      for (let page = 2; page <= first.totalPages; page++) {
        signal.throwIfAborted()
        const next = await partsApi.search({ ...request, page }, { signal })
        if (next.page !== page || next.total !== first.total)
          throw new Error('Filtered results changed during selection')
        for (const part of next.items) names.set(part.id, part.name)
      }
      signal.throwIfAborted()
      if (first.page !== 1 || names.size !== first.total)
        throw new Error('Filtered selection is incomplete')
      setFilterPickedNames(names)
      setPicked(new Set(names.keys()))
    } catch {
      if (!signal.aborted) setFilterPickStatus('failed')
    } finally {
      if (filterPickRequest.current === controller) {
        filterPickRequest.current = null
        setFilterPickStatus((current) =>
          current === 'loading' ? null : current,
        )
      }
    }
  }

  function openOlxBatch(mode: 'publish' | OlxBatchMaintenanceMode) {
    batchChanged.current = false
    const names = new Map(filterPickedNames)
    const oems = new Map<string, string>()
    for (const part of items) {
      names.set(part.id, part.name)
      if (part.oemCode) oems.set(part.id, part.oemCode)
    }
    setOlxBatch({
      mode,
      owner: sourceOwner,
      parts: [...picked].map((id) => {
        const oem = oems.get(id)
        return { id, name: names.get(id), ...(oem ? { oem } : {}) }
      }),
    })
  }
  const updateSource = (kind: 'cars' | 'intakes', id: string | null) => {
    const next = new URLSearchParams(searchParams)
    const ownKey = kind === 'cars' ? 'car_ids' : 'intake_ids'
    const otherKey = kind === 'cars' ? 'intake_ids' : 'car_ids'
    next.delete(ownKey)
    if (id) {
      next.set(ownKey, id)
      next.delete(otherKey)
    }
    for (const key of ['make', 'model', 'origin', 'page']) next.delete(key)
    appliedCarPresetRef.current = normalizedIds(next.getAll('car_ids')).join(
      ',',
    )
    setSearchParams(next)
  }
  // A settled response belongs only to its own filters. In particular, an
  // empty filtered page must not become an empty yard while reset is pending.
  const listError = settledSearchKey === searchKey ? error : null
  const loading =
    settledSearchKey !== searchKey || (pageMeta === null && listError === null)
  // Out of quota or on a lapsed subscription the button stays in its place,
  // switched off with the reason, so nobody wonders where it went.
  const createBlockedReason =
    createDecision.kind === 'quota-exhausted'
      ? t('accessQuota')
      : createDecision.kind === 'subscription-blocked'
        ? t('accessSubscription')
        : null
  // An empty yard with no filters has nothing to search or narrow yet.
  const emptyYard =
    !loading &&
    listError === null &&
    items.length === 0 &&
    statusTotal === 0 &&
    activeFilters.length === 0

  const directoryPath = isNew
    ? location.pathname.replace(/\/new$/, '')
    : location.pathname

  const queueHref = targetTenant
    ? cabinetPath(targetTenant.slug, 'olx', 'queue')
    : ''

  const emptyActions =
    manageDecision.kind === 'allowed' || createDecision.kind === 'allowed' ? (
      <>
        {manageDecision.kind === 'allowed' ? (
          <FeatureGate name={FEATURE_FLAGS.partsBulkImport}>
            <Button asChild>
              <Link to={`${directoryPath}/imports`}>
                <Upload aria-hidden />
                {t('importParts')}
              </Link>
            </Button>
          </FeatureGate>
        ) : null}
        {createDecision.kind === 'allowed' ? (
          <Button asChild variant="primary">
            <Link to={`${directoryPath}/new`}>
              <Plus aria-hidden />
              {t('addPart')}
            </Link>
          </Button>
        ) : null}
      </>
    ) : null

  const directory = (
    <RedesignShell
      {...(peekId === null || loading || listError
        ? {}
        : {
            peek: (
              <PartPeek
                key={peekId}
                links={links}
                onClose={() => setPeekId(null)}
                onOpen={setPeekId}
                partId={peekId}
                rows={items}
                tenantSlug={cabinet.targetTenant?.slug ?? ''}
              />
            ),
          })}
      actions={
        manageDecision.kind === 'allowed' ||
        createDecision.kind === 'allowed' ||
        createBlockedReason !== null ? (
          <>
            {manageDecision.kind === 'allowed' ? (
              <FeatureGate name={FEATURE_FLAGS.partsBulkImport}>
                <Button asChild>
                  <Link to={`${directoryPath}/imports`}>
                    <Upload aria-hidden />
                    {t('importParts')}
                  </Link>
                </Button>
              </FeatureGate>
            ) : null}
            {createDecision.kind === 'allowed' ? (
              <Button asChild variant="primary">
                <Link to={`${directoryPath}/new`}>
                  <Plus aria-hidden />
                  {t('addPart')}
                </Link>
              </Button>
            ) : createBlockedReason !== null ? (
              <Button disabled title={createBlockedReason} variant="primary">
                <Lock aria-hidden />
                {t('addPart')}
              </Button>
            ) : null}
          </>
        ) : undefined
      }
      crumb={
        <>
          <span>{t('eyebrow')}</span>
          <ChevronRight aria-hidden className="size-3" />
          <span aria-current="page">{t('title')}</span>
        </>
      }
    >
      <div className="rz-page-head">
        <h1 className="rz-h-page">{t('title')}</h1>
        {facets === null || emptyYard ? null : (
          <dl className="rz-totals">
            {totals.map((total) => (
              <div className="flex items-baseline gap-1" key={total.key}>
                <dt className="order-last">{total.label}</dt>
                <dd>{total.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {createDecision.kind === 'quota-exhausted' ? (
        <Notice tone="warn">{t('accessQuota')}</Notice>
      ) : null}

      {picked.size > 0 ? (
        <BulkBar
          actions={[
            {
              key: 'stickers',
              label: t('bulkPrintStickers'),
              onRun: () =>
                void navigateList(
                  `/app/${cabinet.targetTenant?.slug ?? ''}/stickers?${[
                    ...picked,
                  ]
                    .map((id) => `part=${encodeURIComponent(id)}`)
                    .join('&')}`,
                ),
            },
          ]}
          additionalActions={
            canManageOlx ? (
              <>
                {!loading &&
                  !listError &&
                  pageMeta &&
                  pageMeta.total > items.length && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void selectAllByFilter()}
                    >
                      {t('selectAllFiltered', { count: pageMeta.total })}
                    </Button>
                  )}
                <ActionMenu
                  label={to('marketplaces')}
                  triggerRef={marketplacesTrigger}
                  triggerContent={
                    <>
                      <Store aria-hidden />
                      {to('marketplaces')}
                      <ChevronDown aria-hidden />
                    </>
                  }
                  actions={[
                    {
                      key: 'publish-olx',
                      label: to('publish'),
                      icon: <Send aria-hidden />,
                      onSelect: () => openOlxBatch('publish'),
                    },
                    {
                      key: 'withdraw-olx',
                      label: to('withdrawBatch') + '…',
                      destructive: true,
                      onSelect: () => openOlxBatch('remove'),
                    },
                    {
                      key: 'exclude-olx',
                      label: to('excludeBatch') + '…',
                      onSelect: () => openOlxBatch('exclude'),
                    },
                    {
                      key: 'include-olx',
                      label: to('includeBatch') + '…',
                      onSelect: () => openOlxBatch('include'),
                    },
                  ]}
                />
              </>
            ) : null
          }
          busy={
            filterPickStatus === 'loading' ? (
              <>
                <span role="status" className="rz-caption">
                  {t('selectAllFilteredLoading')}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={cancelFilterSelection}
                >
                  {tc('cancel')}
                </Button>
              </>
            ) : undefined
          }
          count={picked.size}
          noun={t('bulkNoun', { count: picked.size })}
          onClear={() => {
            cancelFilterSelection()
            setFilterPickedNames(new Map())
            setPicked(new Set())
          }}
          onSelectPage={() =>
            setPicked(new Set([...picked, ...items.map((part) => part.id)]))
          }
          pageCount={items.length}
        />
      ) : null}

      {filterPickStatus === 'failed' && picked.size > 0 && (
        <Notice tone="danger" role="alert">
          {t('selectAllFilteredFailed')}
        </Notice>
      )}

      {canManageOlx &&
        olxBatch?.owner === sourceOwner &&
        (olxBatch.mode === 'publish' ? (
          <OlxBatchSheet
            initialMode={olxBatch.mode}
            parts={olxBatch.parts}
            partsHref={directoryPath}
            onChanged={() => {
              batchChanged.current = true
            }}
            onJobStarted={(job, review) => {
              setOlxBatch(null)
              void navigateList(
                `${queueHref}?job=${encodeURIComponent(job.id)}`,
                {
                  state: {
                    owner: sourceOwner,
                    jobId: job.id,
                    review,
                  } satisfies OlxQueueNavigationState,
                },
              )
            }}
            onClose={() => {
              setOlxBatch(null)
              if (batchChanged.current) setReloadToken((value) => value + 1)
            }}
            returnFocus={() => marketplacesTrigger.current?.focus()}
          />
        ) : (
          <OlxBatchMaintenanceSheet
            mode={olxBatch.mode}
            parts={olxBatch.parts}
            partsHref={directoryPath}
            onChanged={() => setReloadToken((value) => value + 1)}
            onClose={() => setOlxBatch(null)}
            returnFocus={() => marketplacesTrigger.current?.focus()}
          />
        ))}

      <div
        className="rz-toolbar"
        hidden={emptyYard || picked.size > 0}
        role="search"
      >
        <SearchInput
          aria-label={t('searchLabel')}
          name="q"
          onChange={(event) => updateFilter('q', event.target.value)}
          placeholder={t('searchPlaceholder')}
          value={searchParams.get('q') ?? ''}
        />
        <div
          aria-label={t('filterStatus')}
          className="rz-seg max-w-full overflow-x-auto"
          role="group"
        >
          {statusTabs.map((tab) => (
            <button
              aria-pressed={filters.status === tab.value}
              key={tab.value || 'all'}
              onClick={() => updateFilter('status', tab.value)}
              type="button"
            >
              {tab.dot === null ? null : (
                <span aria-hidden className={cn('rz-dot', tab.dot)} />
              )}
              {tab.label}
            </button>
          ))}
        </div>

        {links.cars ? (
          <PartSourceFilter
            key={`${sourceOwner}:cars`}
            kind="cars"
            owner={sourceOwner}
            values={filters.carIds}
            enabled={links.cars}
            selectedLabel={
              selectedSourceCar ? carLabel(selectedSourceCar) : undefined
            }
            onChange={(id) => updateSource('cars', id)}
          />
        ) : null}

        {links.intakes ? (
          <PartSourceFilter
            key={`${sourceOwner}:intakes`}
            kind="intakes"
            owner={sourceOwner}
            values={filters.intakeIds}
            enabled={links.intakes}
            onChange={(id) => updateSource('intakes', id)}
          />
        ) : null}

        <FilterPopover
          label={t('filterPlacement')}
          placeholder={t('warehouseAll')}
          {...(filters.warehouseId
            ? {
                setKey: t('warehouse'),
                setValue: [
                  facetName('warehouses', filters.warehouseId) ??
                    t('selectedWarehouse'),
                  filters.zoneId
                    ? (facetName('zones', filters.zoneId) ?? t('selectedZone'))
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · '),
              }
            : {})}
        >
          <div className="grid gap-2 p-3">
            <PartLocationFilters
              owner={`${cabinet.snapshot?.tenantId}:${cabinet.snapshot?.userId}:${cabinet.snapshot?.generation}`}
              enabled={links.inventory}
              warehouseId={filters.warehouseId}
              fallbackWarehouses={facets?.warehouses ?? []}
              fallbackZones={facets?.zones ?? []}
              zoneId={filters.zoneId}
              sectionId={filters.sectionId}
              shelfId={filters.shelfId}
              withoutSection={filters.withoutSection}
              withoutShelf={filters.withoutShelf}
              onChange={(level, value) => {
                const next = new URLSearchParams(searchParams)
                if (level === 'warehouse' || level === 'zone') {
                  const descendants =
                    level === 'warehouse'
                      ? [
                          'zone',
                          'section',
                          'shelf',
                          'without_section',
                          'without_shelf',
                        ]
                      : ['section', 'shelf', 'without_section', 'without_shelf']
                  for (const name of descendants) next.delete(name)
                  if (value) next.set(level, value)
                  else next.delete(level)
                } else if (level === 'section') {
                  for (const name of [
                    'section',
                    'shelf',
                    'without_section',
                    'without_shelf',
                  ])
                    next.delete(name)
                  if (value === WITHOUT_LOCATION)
                    next.set('without_section', '1')
                  else if (value) next.set('section', value)
                } else {
                  next.delete('shelf')
                  next.delete('without_shelf')
                  if (value === WITHOUT_LOCATION) next.set('without_shelf', '1')
                  else if (value) next.set('shelf', value)
                }
                next.delete('page')
                setSearchParams(next)
              }}
            />
          </div>
        </FilterPopover>

        <FilterPopover
          label={t('filterCondition')}
          placeholder={t('filterCondition')}
          {...(filters.condition
            ? {
                setKey: t('filterCondition'),
                setValue: conditionLabel(filters.condition, locale),
              }
            : {})}
        >
          <div className="grid gap-px p-1">
            <FilterOption
              active={filters.condition === ''}
              count={facetTotal('conditions')}
              label={t('all')}
              onSelect={() => updateFilter('condition', '')}
            />
            {(facets?.conditions ?? []).map((value) => (
              <FilterOption
                active={filters.condition === value.id}
                count={value.count}
                key={value.id}
                label={conditionLabel(value.id, locale)}
                onSelect={() => updateFilter('condition', value.id)}
              />
            ))}
          </div>
        </FilterPopover>

        {(olxConnected || filters.marketplace) && (
          <FilterPopover
            label={to('marketplaces')}
            placeholder={to('marketplaces')}
            {...(filters.marketplace
              ? {
                  setKey: to('marketplaces'),
                  setValue: 'OLX',
                }
              : {})}
          >
            <div className="grid gap-px p-1">
              <FilterOption
                active={!filters.marketplace}
                label={t('all')}
                onSelect={() => updateFilter('marketplace', '')}
              />
              <FilterOption
                active={filters.marketplace === 'olx'}
                label="OLX"
                onSelect={() => updateFilter('marketplace', 'olx')}
              />
            </div>
          </FilterPopover>
        )}

        {activeFilters.length === 0 ? null : (
          <Button onClick={resetFilters} variant="quiet">
            {t('resetFilters')}
          </Button>
        )}
      </div>

      {delayedSearch === searchKey && (
        <Notice tone="info" role="status">
          {t('rateWaiting')}
        </Notice>
      )}
      {listError ? (
        listError.kind === 'network' || listError.kind === 'timeout' ? (
          <StateScreen
            actions={
              <Button
                onClick={() =>
                  setSearchParams(new URLSearchParams(searchParams))
                }
              >
                <RefreshCw aria-hidden />
                {tc('retry')}
              </Button>
            }
            description={t('networkDescription')}
            icon={<WifiOff aria-hidden />}
            role="alert"
            title={t('networkTitle')}
            tone="danger"
          />
        ) : (
          <ErrorState
            description={
              listError.status === 429
                ? listError.message
                : t('serverDescription')
            }
            onRetry={() => setSearchParams(new URLSearchParams(searchParams))}
            title={listError.status === 429 ? t('rateTitle') : t('serverTitle')}
          />
        )
      ) : loading ? (
        <CabinetLoadingContent module="parts" heading={false} />
      ) : (
        <DataTable
          caption={t('tableCaption')}
          columns={[
            {
              key: 'name',
              label: t('colPart'),
              variant: 'primary',
              cell: (part) => (
                <span className="rz-cell-main">
                  <Link
                    className="text-app-strong hover:text-brand-text"
                    to={part.id}
                  >
                    {part.name}
                  </Link>
                  {part.oemCode ? (
                    <span className="rz-mono">{part.oemCode}</span>
                  ) : null}
                </span>
              ),
            },
            {
              key: 'car',
              label: t('colCar'),
              cell: (part) => (
                <span className="whitespace-nowrap">
                  {part.car
                    ? `${part.car.make} ${part.car.model} · ${String(part.car.year)}`
                    : '—'}
                </span>
              ),
            },
            {
              key: 'status',
              label: t('colStatus'),
              cell: (part) => {
                const presentation = statusPresentation(
                  part.status ?? '',
                  locale,
                )
                return presentation.label === '' ? (
                  '—'
                ) : (
                  <StatusPill tone={presentation.tone}>
                    {presentation.label}
                  </StatusPill>
                )
              },
            },
            {
              key: 'quantity',
              label: t('colTotal'),
              align: 'end',
              cell: (part) => (
                <InlineEdit
                  className="text-app-muted"
                  inputMode="numeric"
                  label={t('quantityLabel', { name: part.name })}
                  onCommit={(next) =>
                    rewritePart(part.id, (current) => {
                      const quantity = Number(next.trim())
                      return Number.isInteger(quantity) && quantity >= 0
                        ? { ...current, quantity }
                        : t('quantityInvalid')
                    })
                  }
                  value={String(part.quantity)}
                  {...(canManage
                    ? {}
                    : {
                        unavailable: t('noManageRight'),
                      })}
                  {...(part.isInventoryLocked
                    ? {
                        unavailable: t('inventoryLocked'),
                      }
                    : {})}
                >
                  {part.quantity}
                </InlineEdit>
              ),
            },
            {
              key: 'available',
              label: t('colAvailable'),
              align: 'end',
              cell: (part) => (
                <span className="inline-flex items-center gap-1.5">
                  {part.isInventoryLocked ? (
                    <span className="text-app-dim" title={t('inventoryLocked')}>
                      <Lock aria-hidden className="size-3" />
                    </span>
                  ) : null}
                  {part.quantityAvailable}
                </span>
              ),
            },
            {
              key: 'reserved',
              label: t('colReserved'),
              align: 'end',
              cell: (part) => (
                <span className="text-app-muted">{part.quantityReserved}</span>
              ),
            },
          ]}
          empty={
            <StateScreen
              className="border-0"
              description={
                activeFilters.length > 0
                  ? t('emptyFilteredDescription')
                  : t('emptyDescription')
              }
              icon={
                activeFilters.length > 0 ? (
                  <SearchX aria-hidden />
                ) : (
                  <Package aria-hidden />
                )
              }
              title={
                activeFilters.length > 0
                  ? t('emptyFilteredTitle')
                  : t('emptyTitle')
              }
              tone={activeFilters.length > 0 ? 'neutral' : 'brand'}
              {...(activeFilters.length > 0
                ? {
                    actions: (
                      <Button onClick={resetFilters}>
                        <X aria-hidden />
                        {t('resetFilters')}
                      </Button>
                    ),
                  }
                : !emptyYard || emptyActions === null
                  ? {}
                  : { actions: emptyActions })}
            />
          }
          footer={
            pageMeta ? (
              <nav aria-label={t('pagination')} className="rz-pager">
                <p className="rz-mono m-0">
                  {t('pageOf', {
                    page: pageMeta.page,
                    total: pageMeta.totalPages,
                  })}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <span>{t('pageSize')}</span>
                  <PillGroup
                    label={t('pageSizeLabel')}
                    onChange={(next) => updateFilter('per_page', next)}
                    options={[
                      { value: '30', label: '30' },
                      { value: '60', label: '60' },
                      { value: '100', label: '100' },
                    ]}
                    value={String(filters.pageSize)}
                  />
                </div>
                <div className="rz-pager__nav">
                  <Button
                    aria-label={t('previousPage')}
                    disabled={pageMeta.page <= 1}
                    onClick={() => updatePage(pageMeta.page - 1)}
                    size="sm"
                  >
                    <ChevronLeft aria-hidden />
                    {tc('back')}
                  </Button>
                  <Button
                    aria-label={t('nextPage')}
                    disabled={pageMeta.page >= pageMeta.totalPages}
                    onClick={() => updatePage(pageMeta.page + 1)}
                    size="sm"
                  >
                    {tc('next')}
                    <ChevronRight aria-hidden />
                  </Button>
                </div>
              </nav>
            ) : null
          }
          activeKey={peekId}
          onRowClick={(part) => setPeekId(part.id)}
          rowKey={(part) => part.id}
          rows={items}
          selection={{
            selected: picked,
            onChange: (selection) => {
              cancelFilterSelection()
              if (selection.size === 0) setFilterPickedNames(new Map())
              setPicked(selection)
            },
            rowLabel: (part) => t('selectPart', { name: part.name }),
          }}
        />
      )}
    </RedesignShell>
  )

  return directory
}

/**
 * Parts are priced in dollars, like the cars they are pulled off: the contract
 * sends bare numbers, so the currency is stated here until it carries one.
 */

/** The conditions the yard sorts by, in the server's own vocabulary. */
const PART_CONDITION_VALUES = ['good', 'fair', 'scrap'] as const

const partConditions = (locale: Locale) =>
  PART_CONDITION_VALUES.map((value) => ({
    value,
    label: conditionLabel(value, locale),
  }))

function PartDetailScreen({
  detail,
  history,
  partId,
  error,
  canManage,
  isOlx,
  canViewOlx,
  isOlxLoading,
  olxScopeKey,
  olxSettingsHref,
  showOlxMarketplace,
  links,
  requireLatestMutation,
  tenantSlug,
  onPlacementSaved,
  onNotesSaved,
  onPriceSaved,
  placementRevision,
}: {
  detail: PartDetail | null
  history: Awaited<ReturnType<typeof partsApi.history>> | null
  partId: string
  error: boolean
  canManage: boolean
  isOlx: boolean
  canViewOlx: boolean
  isOlxLoading: boolean
  olxScopeKey: string
  olxSettingsHref: string | null
  showOlxMarketplace: boolean
  links: {
    cars: boolean
    intakes: boolean
    orders: boolean
    inventory: boolean
  }
  requireLatestMutation: ReturnType<
    typeof useLatestMutationGuard
  >['requireLatestMutation']
  tenantSlug: string
  onPlacementSaved: () => void
  onNotesSaved: (notes: string) => void
  onPriceSaved: (saved: PartDetail) => void
  placementRevision: number
}) {
  const navigate = useNavigate()
  const [placementOpen, setPlacementOpen] = useState(false)
  const [priceOpen, setPriceOpen] = useState(false)
  const priceTrigger = useRef<HTMLButtonElement>(null)
  const tPlacement = useT(movePlacementMessages)
  const t = useT(partDetailMessages)
  const tc = useT(commonMessages)
  const { locale } = useLocale()
  const format = useFormat()
  const { currency: partCurrency } = useAccountingCurrency()
  const priceRestriction = partEditingRestriction(detail?.status, locale)
  const inStock = detail !== null && hasPlacementStock(detail)
  const tl = useT(locationContentsMessages)
  const [deleting, setDeleting] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const toast = useOptionalToast()
  const [copyError, setCopyError] = useState<string | null>(null)
  const remove = async () => {
    if (deleting) return
    setDeleting(true)
    setDeleteError(null)
    try {
      const scope = requireLatestMutation({ quota: false })
      await partsApi.delete(partId, { signal: scope.signal })
      setConfirmingDelete(false)
      void navigate(base, { replace: true })
    } catch (failure) {
      const status =
        typeof failure === 'object' &&
        failure !== null &&
        'response' in failure &&
        typeof failure.response === 'object' &&
        failure.response !== null &&
        'status' in failure.response
          ? failure.response.status
          : undefined
      setDeleteError(status === 409 ? t('deleteConflict') : t('deleteFailed'))
    } finally {
      setDeleting(false)
    }
  }

  const base = `/app/${tenantSlug}/parts`
  const orderHref = (id: string) =>
    links.orders ? `/app/${tenantSlug}/orders/${id}` : null
  const [compat, setCompat] = useState<PartCompatibilities | null>(null)
  const [zones, setZones] = useState<PartInventoryZone[] | null>(null)
  const [zonesFailed, setZonesFailed] = useState(false)
  const [historyFilter, setHistoryFilter] =
    useState<(typeof HISTORY_FILTERS)[number]['value']>('all')
  const [historyAll, setHistoryAll] = useState(false)
  const [salesTab, setSalesTab] =
    useState<(typeof SALES_TABS)[number]['value']>('all')

  useEffect(() => {
    if (isOlx) return
    const controller = new AbortController()
    void partsApi.compatibilities(partId, { signal: controller.signal }).then(
      (result) => {
        if (!controller.signal.aborted) setCompat(result)
      },
      () => {
        // Compatibility is a detail of the page, not the page itself.
      },
    )
    return () => controller.abort()
  }, [isOlx, partId])

  useEffect(() => {
    if (isOlx || !links.inventory) return
    const controller = new AbortController()
    void inventoryApi.getPartZones(partId, { signal: controller.signal }).then(
      (result) => {
        if (!controller.signal.aborted) {
          setZones(result)
          setZonesFailed(false)
        }
      },
      () => {
        if (!controller.signal.aborted) setZonesFailed(true)
      },
    )
    return () => controller.abort()
  }, [isOlx, links.inventory, partId, placementRevision])
  // Every order this part is promised to, the current one included: the card
  // shows one list rather than singling out the order that was opened last.
  const reservations = detail?.reservations ?? []
  const soldOrders = detail?.soldOrders ?? []
  const filteredHistory = (history?.events ?? []).filter(
    (event) =>
      historyFilter === 'all' ||
      historyKind(event.eventType, event.data) === historyFilter,
  )
  const shownHistory = historyAll
    ? filteredHistory
    : filteredHistory.slice(0, HISTORY_LIMIT)
  // Events arrive newest first; the day heading changes as the list walks down.
  const historyGroups = shownHistory.reduce<
    { date: string; items: typeof shownHistory; last: boolean }[]
  >((groups, event) => {
    const date = format.date(event.createdAt) ?? event.createdAt
    const current = groups.at(-1)
    if (current?.date === date) current.items.push(event)
    else groups.push({ date, items: [event], last: false })
    return groups
  }, [])
  const lastGroup = historyGroups.at(-1)
  if (lastGroup) lastGroup.last = true

  // One table over two different things: a reservation has no price of its
  // own, a sale does. The row keeps that difference rather than hiding it.
  const salesRows = [
    ...(salesTab === 'sold'
      ? []
      : reservations.map((reservation) => ({
          kind: 'reserved' as const,
          orderId: reservation.orderId,
          orderNumber: reservation.orderNumber,
          customerName: reservation.customerName,
          quantity: reservation.quantity,
          unitPrice: null as number | null,
          date: null as string | null,
        }))),
    ...(salesTab === 'reserved'
      ? []
      : soldOrders.map((order) => ({
          kind: 'sold' as const,
          orderId: order.orderId,
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          quantity: order.quantitySold,
          unitPrice: order.unitPrice,
          date: order.confirmedAt,
        }))),
  ]
  const copyCode = async (code: string) => {
    setCopyError(null)
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(code)
      toast?.show({ tone: 'ok', message: t('copied') })
    } catch {
      if (toast) toast.show({ tone: 'danger', message: t('copyFailed') })
      else setCopyError(t('copyFailed'))
    }
  }

  const name = detail === null ? t('titleFallback') : detail.name
  const partHref = `${base}/${encodeURIComponent(partId)}`
  const editHref = `${partHref}/edit`
  const hasSalesAmounts = salesRows.some((row) => row.kind === 'sold')
  const salesTotal = salesRows.reduce(
    (sum, row) => sum + (row.unitPrice ?? 0) * row.quantity,
    0,
  )

  return (
    <div className="grid content-start">
      {priceOpen && canManage && detail ? (
        <PartPriceDrawer
          part={detail}
          beforeSave={() => requireLatestMutation({ quota: false })}
          onClose={() => setPriceOpen(false)}
          onSaved={onPriceSaved}
          returnFocus={() => priceTrigger.current?.focus()}
        />
      ) : null}
      {placementOpen && canManage && links.inventory && inStock ? (
        <Suspense
          fallback={
            <Sheet
              open
              title={tPlacement('title')}
              onOpenChange={(open) => {
                if (!open) setPlacementOpen(false)
              }}
            >
              <PlacementSkeleton />
            </Sheet>
          }
        >
          <PartPlacementDrawer
            partId={partId}
            onClose={() => setPlacementOpen(false)}
            onSaved={onPlacementSaved}
          />
        </Suspense>
      ) : null}
      <div className="rz-topbar min-h-topbar h-auto flex-wrap justify-between gap-y-1.5 py-1.5">
        <p className="rz-crumbs m-0">
          <Link className="hidden sm:inline" to={base}>
            {t('breadcrumbWarehouse')}
          </Link>
          <ChevronRight aria-hidden className="hidden size-3 sm:block" />
          <Link to={base}>{t('breadcrumbParts')}</Link>
          <ChevronRight aria-hidden className="size-3" />
          <span aria-current="page">{name}</span>
        </p>
        <div className="rz-topbar__actions flex-wrap items-center">
          <Button asChild>
            <Link to={`/app/${tenantSlug}/stickers?part=${partId ?? ''}`}>
              <Printer aria-hidden />
              {t('printSticker')}
            </Link>
          </Button>
          {canManage ? (
            <>
              <Button asChild>
                <Link to={editHref}>
                  <Pencil aria-hidden />
                  {tc('edit')}
                </Link>
              </Button>
              <ActionMenu
                actions={[
                  ...(links.inventory
                    ? [
                        {
                          key: 'move',
                          label: t('move'),
                          disabled: !inStock,
                          ...(!inStock
                            ? { title: tl('placementNoStock') }
                            : {}),
                          icon: <MapPin aria-hidden />,
                          onSelect: () => setPlacementOpen(true),
                        },
                      ]
                    : []),
                  ...(detail?.qrCode
                    ? [
                        {
                          key: 'copy',
                          label: t('copyCode'),
                          icon: <Copy aria-hidden />,
                          onSelect: () => void copyCode(detail.qrCode),
                        },
                      ]
                    : []),
                  {
                    key: 'delete',
                    label: t('deletePart'),
                    icon: <Trash2 aria-hidden />,
                    destructive: true,
                    disabled: deleting,
                    onSelect: () => setConfirmingDelete(true),
                  },
                ]}
                label={t('moreActions')}
              />
            </>
          ) : null}
        </div>
      </div>

      <div className="rz-page max-w-[1240px]">
        <div className="grid min-w-0 gap-2">
          {error ? null : detail === null ? (
            <div aria-hidden className="grid gap-2">
              <Skeleton className="h-5 w-64 max-w-full" />
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
          ) : (
            <h1 className="rz-h-page text-balance">{name}</h1>
          )}
          {detail === null ? null : (
            <div className="rz-btn-row items-center">
              {detail.oemCode ? (
                <span className="rz-code pr-2">
                  {t('oem', { code: detail.oemCode })}
                </span>
              ) : null}
              {detail.qrCode ? (
                <CodeChip
                  code={detail.qrCode}
                  label={t('copyCode')}
                  onCopy={() => {
                    void copyCode(detail.qrCode)
                  }}
                />
              ) : null}
              <StatusPill tone={statusPresentation(detail.status, locale).tone}>
                {statusPresentation(detail.status, locale).label}
              </StatusPill>
              {detail.quantityReserved > 0 && detail.quantityAvailable > 0 ? (
                <StatusPill tone="warn">
                  {t('reservedCount', { count: detail.quantityReserved })}
                </StatusPill>
              ) : null}
              <span className="text-app-muted">
                {conditionPhrase(detail.condition, locale)}
              </span>
              {(detail.categoryName ?? detail.partType) ? (
                <span className="text-app-dim">
                  · {detail.categoryName ?? detail.partType}
                </span>
              ) : null}
              <SourceChip
                href={
                  detail.carId && links.cars
                    ? `/app/${tenantSlug}/cars/${detail.carId}`
                    : detail.intakeId && links.intakes
                      ? `/app/${tenantSlug}/intakes/${detail.intakeId}`
                      : null
                }
                kind={
                  detail.carId ? 'car' : detail.intakeId ? 'batch' : 'unknown'
                }
                meta={detail.carId ? (detail.carCode ?? '') : ''}
                name={
                  detail.carId
                    ? [detail.carBrand, detail.carModel, detail.carYear]
                        .filter(Boolean)
                        .join(' ') ||
                      (detail.carCode ?? t('sourceCarFallback'))
                    : detail.intakeId
                      ? t('sourceIntake')
                      : t('sourceNone')
                }
              />
            </div>
          )}
        </div>

        {detail &&
          (canViewOlx ||
            olxSettingsHref !== null ||
            (isOlx && isOlxLoading)) && (
            <nav className="rz-tabs" aria-label={t('partSections')}>
              <Link to={partHref} aria-current={!isOlx ? 'page' : undefined}>
                {t('overviewTab')}
              </Link>
              <Link
                to={`${partHref}/olx`}
                aria-current={isOlx ? 'page' : undefined}
              >
                OLX
              </Link>
            </nav>
          )}

        {deleteError !== null && !confirmingDelete ? (
          <Notice tone="danger">{deleteError}</Notice>
        ) : null}
        {copyError === null ? null : <Notice tone="danger">{copyError}</Notice>}

        {error ? (
          <ErrorState
            actions={
              <Button asChild>
                <Link to={base}>
                  <ChevronLeft aria-hidden />
                  {t('backToWarehouse')}
                </Link>
              </Button>
            }
            description={t('loadErrorDescription')}
            title={t('loadErrorTitle')}
          />
        ) : isOlx && (isOlxLoading || (canViewOlx && detail === null)) ? (
          <PartOlxLoading />
        ) : detail === null ? (
          <CabinetLoadingContent
            module="parts"
            heading={false}
            label={t('loading')}
          />
        ) : isOlx ? (
          canViewOlx ? (
            <PartOlxPage
              key={olxScopeKey}
              partId={partId}
              partDetails={detail}
              available={
                detail.status === 'available' && detail.quantityAvailable > 0
              }
              quantityAvailable={detail.quantityAvailable}
              canEditPart={canManage}
              settingsHref={olxSettingsHref}
              onPartSaved={onPriceSaved}
            />
          ) : olxSettingsHref ? (
            <PartOlxDiagnostics
              key={olxScopeKey}
              partId={partId}
              settingsHref={olxSettingsHref}
            />
          ) : null
        ) : (
          <div className="flex flex-wrap items-start gap-4">
            <div className="grid min-w-0 flex-[1_1_480px] gap-4">
              <Card
                aside={
                  <span className="text-app-dim">
                    {t('photosCount', { count: detail.photos.length })}
                  </span>
                }
                title={t('photos')}
              >
                <PhotoGrid
                  emptyLabel={t('galleryEmpty')}
                  label={t('galleryLabel', { name: detail.name })}
                  title={detail.name}
                  photos={detail.photos.map((photo, index) => ({
                    id: photo.id,
                    url: photo.url,
                    ...(photo.thumbnailUrl
                      ? { thumbnailUrl: photo.thumbnailUrl }
                      : {}),
                    alt: t('photoAlt', {
                      name: detail.name,
                      index: index + 1,
                    }),
                  }))}
                  variant="tiles"
                  layout="strip"
                  coverLabel={t('coverPhoto')}
                />
              </Card>

              {reservations.length > 0 || soldOrders.length > 0 ? (
                <Card
                  aside={
                    <div
                      aria-label={t('salesTabs')}
                      className="rz-seg max-w-full overflow-x-auto"
                      role="group"
                    >
                      {SALES_TABS.map((tab) => {
                        const count =
                          tab.value === 'reserved'
                            ? reservations.length
                            : tab.value === 'sold'
                              ? soldOrders.length
                              : reservations.length + soldOrders.length
                        return (
                          <button
                            aria-pressed={salesTab === tab.value}
                            key={tab.value}
                            onClick={() => setSalesTab(tab.value)}
                            type="button"
                          >
                            {t(tab.label)}
                            <span className="rz-count">{count}</span>
                          </button>
                        )
                      })}
                    </div>
                  }
                  bodyClassName="p-0"
                  title={t('sales')}
                >
                  {salesRows.length === 0 ? (
                    <p className="text-app-dim m-0 p-4">
                      {salesTab === 'reserved'
                        ? t('noReserves')
                        : t('notSoldYet')}
                    </p>
                  ) : (
                    <>
                      <div className="rz-table-scroll relative">
                        <table className="rz-table">
                          <caption>{t('salesCaption')}</caption>
                          <thead>
                            <tr>
                              <th scope="col">{t('colOrder')}</th>
                              <th scope="col">{t('colCustomer')}</th>
                              <th scope="col">{t('colStatus')}</th>
                              <th className="rz-num" scope="col">
                                {t('colQuantity')}
                              </th>
                              {hasSalesAmounts ? (
                                <th className="rz-num" scope="col">
                                  {t('colSum')}
                                </th>
                              ) : null}
                            </tr>
                          </thead>
                          <tbody>
                            {salesRows.map((row) => (
                              <tr
                                className={cn(
                                  row.kind === 'reserved' &&
                                    links.orders &&
                                    'cursor-pointer',
                                )}
                                key={`${row.kind}-${row.orderId}`}
                                onClick={
                                  row.kind !== 'reserved' || !links.orders
                                    ? undefined
                                    : (event) => {
                                        const href = orderHref(row.orderId)
                                        if (
                                          href === null ||
                                          event.defaultPrevented ||
                                          event.button !== 0 ||
                                          event.metaKey ||
                                          event.ctrlKey ||
                                          event.shiftKey ||
                                          event.altKey ||
                                          (event.target instanceof Element &&
                                            event.target.closest(
                                              'a, button, input, select, textarea, label, summary, [role="button"], [role="link"], [contenteditable]',
                                            ))
                                        )
                                          return
                                        void navigate(href)
                                      }
                                }
                              >
                                <th className="py-2 align-top" scope="row">
                                  {orderHref(row.orderId) === null ? (
                                    <span className="font-mono">
                                      {t('orderNumber', {
                                        number: String(row.orderNumber),
                                      })}
                                    </span>
                                  ) : (
                                    <Link
                                      className="font-mono"
                                      to={orderHref(row.orderId) ?? '#'}
                                    >
                                      {t('orderNumber', {
                                        number: String(row.orderNumber),
                                      })}
                                    </Link>
                                  )}
                                  {row.date !== null ? (
                                    <span className="rz-caption block font-mono font-normal">
                                      <DateValue
                                        value={row.date}
                                        withTime={false}
                                      />
                                    </span>
                                  ) : null}
                                </th>
                                <td
                                  className="py-2 align-top"
                                  data-label={t('colCustomer')}
                                >
                                  <span className="text-app-ink block">
                                    {row.customerName ?? t('noCustomer')}
                                  </span>
                                </td>
                                <td
                                  className="py-2 align-top"
                                  data-label={t('colStatus')}
                                >
                                  {row.kind === 'reserved' && links.orders ? (
                                    <Link
                                      aria-label={`${t('reserve')} · ${t('orderNumber', { number: String(row.orderNumber) })}`}
                                      className="inline-flex rounded-full"
                                      to={orderHref(row.orderId) ?? '#'}
                                    >
                                      <StatusPill tone="warn">
                                        {t('reserve')}
                                      </StatusPill>
                                    </Link>
                                  ) : (
                                    <StatusPill
                                      tone={
                                        row.kind === 'reserved'
                                          ? 'warn'
                                          : 'danger'
                                      }
                                    >
                                      {row.kind === 'reserved'
                                        ? t('reserve')
                                        : t('sold')}
                                    </StatusPill>
                                  )}
                                </td>
                                <td
                                  className="rz-num py-2 align-top"
                                  data-label={t('colQuantity')}
                                >
                                  {row.quantity}
                                </td>
                                {hasSalesAmounts ? (
                                  <td
                                    className="rz-num py-2 align-top"
                                    data-label={t('colSum')}
                                  >
                                    {row.unitPrice !== null ? (
                                      <>
                                        <Amount
                                          currency={partCurrency}
                                          currencyDisplay="code"
                                          value={row.unitPrice * row.quantity}
                                        />
                                        {row.quantity === 1 ? null : (
                                          <span
                                            className="rz-caption block"
                                            title={t('colPrice')}
                                          >
                                            {row.quantity} ×{' '}
                                            <Amount
                                              currency={partCurrency}
                                              currencyDisplay="code"
                                              value={row.unitPrice}
                                            />
                                          </span>
                                        )}
                                      </>
                                    ) : null}
                                  </td>
                                ) : null}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {hasSalesAmounts ? (
                        <div className="rz-card__foot">
                          <span className="text-app-muted">
                            {t('totalSold')}
                          </span>
                          <span className="font-mono text-app-strong">
                            <Amount
                              currency={partCurrency}
                              currencyDisplay="code"
                              value={salesTotal}
                            />
                          </span>
                        </div>
                      ) : null}
                    </>
                  )}
                </Card>
              ) : null}

              <Card
                aside={
                  compat === null ? null : (
                    <span className="text-app-dim">
                      {t('carsCount', { count: compat.items.length })}
                    </span>
                  )
                }
                bodyClassName={
                  compat !== null && compat.items.length > 0 ? 'p-0' : ''
                }
                title={t('compatibility')}
              >
                {compat === null ? (
                  <SkeletonRows embedded label={t('loadingShort')} rows={2} />
                ) : compat.items.length === 0 ? (
                  <p className="text-app-dim m-0 text-pretty">
                    {t('compatEmpty')}
                  </p>
                ) : (
                  <dl className="rz-facts">
                    {compat.items.map((item) => (
                      <div key={item.id}>
                        <dt className="text-app-ink">
                          {[item.makeName, item.modelName]
                            .filter(Boolean)
                            .join(' ') || item.equipmentTypeName}
                        </dt>
                        <dd>
                          {item.generationName ? (
                            <div className="rz-caption">
                              {item.generationName}
                            </div>
                          ) : null}
                          <span className="font-mono">
                            {yearSpan(item.yearFrom, item.yearTo, t)}
                          </span>
                          {!isDonorCompatibility(item) &&
                          item.modelName === null ? (
                            <span className="rz-caption ml-2">
                              {t('anyModel')}
                            </span>
                          ) : null}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </Card>

              <Card
                aside={
                  history === null || history.events.length === 0 ? null : (
                    <div
                      aria-label={t('historyFilters')}
                      className="rz-seg max-w-full overflow-x-auto"
                      role="group"
                    >
                      {HISTORY_FILTERS.map((filter) => (
                        <button
                          aria-pressed={historyFilter === filter.value}
                          key={filter.value}
                          onClick={() => {
                            setHistoryFilter(filter.value)
                            setHistoryAll(false)
                          }}
                          type="button"
                        >
                          {t(filter.label)}
                        </button>
                      ))}
                    </div>
                  )
                }
                bodyClassName={
                  history !== null && shownHistory.length > 0 ? 'p-0' : ''
                }
                title={t('history')}
              >
                {history === null ? (
                  <SkeletonRows
                    columns={1}
                    label={t('loadingHistory')}
                    rows={3}
                  />
                ) : shownHistory.length === 0 ? (
                  <p className="text-app-dim m-0 text-pretty">
                    {history.events.length === 0
                      ? t('historyEmpty')
                      : t('historyFilteredEmpty')}
                  </p>
                ) : (
                  <>
                    {historyGroups.map((group) => (
                      <section
                        className="border-app-line border-t first:border-t-0"
                        key={group.date}
                      >
                        <h3 className="rz-eyebrow m-0 px-3 pt-3">
                          {group.date}
                        </h3>
                        <ol className="rz-timeline">
                          {group.items.map((event) => {
                            const kind = historyKind(
                              event.eventType,
                              event.data,
                            )
                            const change = historyChange(event.data)
                            const facts = historyDetails(
                              event.data,
                              locale,
                              event.eventType === 'sold' ? partCurrency : null,
                            )
                            return (
                              <li key={event.id}>
                                <span aria-hidden className="rz-timeline__icon">
                                  {HISTORY_ICON[kind]}
                                </span>
                                <span className="grid min-w-0 gap-1">
                                  <span className="text-pretty">
                                    <span className="font-medium text-app-strong">
                                      {historyLabel(event.eventType, locale)}
                                    </span>
                                    {event.order ? (
                                      <>
                                        {' '}
                                        <span className="text-app-muted font-mono">
                                          {t('orderNumber', {
                                            number: String(event.order.number),
                                          })}
                                        </span>
                                      </>
                                    ) : null}
                                  </span>
                                  {change === null ? null : (
                                    <span className="rz-change">
                                      <s>{change.from}</s>
                                      <span
                                        aria-hidden
                                        className="text-app-dim"
                                      >
                                        →
                                      </span>
                                      <span className="text-app-ink">
                                        {change.to}
                                      </span>
                                    </span>
                                  )}
                                  {change !== null ||
                                  facts.length === 0 ? null : (
                                    <span className="text-app-muted text-pretty">
                                      {facts.join(' · ')}
                                    </span>
                                  )}
                                  <span className="rz-caption">
                                    {event.user.name}
                                  </span>
                                </span>
                                <span className="rz-timeline__date">
                                  {format.time(event.createdAt) ?? ''}
                                </span>
                              </li>
                            )
                          })}
                        </ol>
                      </section>
                    ))}
                    {filteredHistory.length > HISTORY_LIMIT ? (
                      <div className="rz-card__foot justify-center bg-transparent">
                        <Button
                          onClick={() => setHistoryAll((value) => !value)}
                          size="sm"
                          variant="quiet"
                        >
                          {historyAll
                            ? t('collapse')
                            : t('showAll', { count: filteredHistory.length })}
                        </Button>
                      </div>
                    ) : null}
                  </>
                )}
              </Card>
            </div>

            <aside className="grid w-full max-w-[380px] min-w-0 flex-[1_1_280px] gap-4">
              <Card
                aside={
                  canManage && detail.effectiveSalePrice !== null ? (
                    <Button
                      ref={priceTrigger}
                      disabled={priceRestriction !== null}
                      title={priceRestriction ?? undefined}
                      size="sm"
                      onClick={() => setPriceOpen(true)}
                    >
                      {t('change')}
                    </Button>
                  ) : null
                }
                bodyClassName="grid gap-1.5"
                title={t('salePrice')}
              >
                {detail.effectiveSalePrice === null ? (
                  <>
                    <Notice block tone="warn">
                      <strong className="block font-semibold text-app-strong">
                        {t('noPriceTitle')}
                      </strong>
                      <span className="text-app-muted">{t('noPriceBody')}</span>
                    </Notice>
                    {canManage ? (
                      <Button
                        ref={priceTrigger}
                        disabled={priceRestriction !== null}
                        title={priceRestriction ?? undefined}
                        className="justify-self-start"
                        variant="primary"
                        onClick={() => setPriceOpen(true)}
                      >
                        {t('setPrice')}
                      </Button>
                    ) : null}
                  </>
                ) : (
                  <>
                    <p className="m-0 flex flex-wrap items-baseline gap-1.5">
                      <Amount
                        className="rz-display"
                        currency={partCurrency}
                        currencyDisplay="code"
                        value={detail.effectiveSalePrice}
                      />
                      <span className="rz-caption">
                        {t('perUnit', {
                          unit: unitLabel(detail.unit, locale),
                        })}
                      </span>
                    </p>
                    <p className="rz-caption m-0">
                      {detail.quantityAvailable > 0 ? (
                        <>
                          {t('freeStockWorth')}{' '}
                          <Amount
                            currency={partCurrency}
                            currencyDisplay="code"
                            value={
                              detail.effectiveSalePrice *
                              detail.quantityAvailable
                            }
                          />
                          {detail.quantityReserved > 0
                            ? t('moreReserved', {
                                count: detail.quantityReserved,
                                unit: unitLabel(detail.unit, locale),
                              })
                            : ''}
                        </>
                      ) : detail.quantityReserved > 0 ? (
                        t('noneFreeReserved', {
                          count: detail.quantityReserved,
                          unit: unitLabel(detail.unit, locale),
                        })
                      ) : (
                        t('allSold')
                      )}
                    </p>
                    {detail.desiredSalePrice !== null &&
                    detail.desiredSalePrice !== detail.effectiveSalePrice ? (
                      <p className="rz-caption m-0">
                        {t('desired')}{' '}
                        <Amount
                          currency={partCurrency}
                          currencyDisplay="code"
                          value={detail.desiredSalePrice}
                        />
                      </p>
                    ) : null}
                  </>
                )}
                {priceRestriction ? (
                  <p className="rz-caption m-0">{priceRestriction}</p>
                ) : null}
              </Card>

              <Card
                aside={
                  <span className="text-app-dim">
                    {t('received', {
                      count: detail.quantityTotal,
                      unit: unitLabel(detail.unit, locale),
                    })}
                  </span>
                }
                bodyClassName="p-0"
                title={t('stock')}
              >
                <dl className="rz-kpis m-0 grid-cols-3 rounded-none border-0">
                  <StockTile
                    label={t('tileAvailable')}
                    sub={
                      detail.quantityAvailable > 0
                        ? t('canSell')
                        : t('noneFree')
                    }
                    value={detail.quantityAvailable}
                  />
                  <StockTile
                    label={t('tileReserved')}
                    sub={
                      detail.quantityReserved > 0
                        ? t('ordersCount', { count: reservations.length })
                        : t('none')
                    }
                    tone="warn"
                    value={detail.quantityReserved}
                  />
                  <StockTile
                    label={t('tileSold')}
                    sub={
                      detail.quantitySoldTotal > 0
                        ? t('ordersCount', { count: soldOrders.length })
                        : t('neverSold')
                    }
                    value={detail.quantitySoldTotal}
                  />
                </dl>
                {detail.quantityAvailable === 1 ? (
                  <div className="rz-card__foot justify-start">
                    <span className="text-app-muted">{t('lastUnit')}</span>
                  </div>
                ) : detail.quantityAvailable === 0 &&
                  detail.quantityReserved > 0 ? (
                  <div className="rz-card__foot justify-start">
                    <span className="text-state-warn text-pretty">
                      {t('allReserved')}
                    </span>
                  </div>
                ) : null}
              </Card>

              {showOlxMarketplace && (
                <PartMarketplaceCard
                  key={olxScopeKey}
                  partId={partId}
                  qrCode={detail.qrCode}
                  href={
                    canViewOlx || olxSettingsHref ? `${partHref}/olx` : null
                  }
                  hasStock={detail.quantityAvailable > 0}
                  canManagePublications={canViewOlx}
                  canSeeDiagnostics={olxSettingsHref !== null}
                />
              )}
              <PartLocationCard
                zones={zones}
                allowed={links.inventory}
                failed={zonesFailed}
                inStock={inStock}
                canMove={canManage && links.inventory}
                onMove={() => {
                  if (inStock) setPlacementOpen(true)
                }}
                onRetry={() => {
                  setZones(null)
                  setZonesFailed(false)
                  onPlacementSaved()
                }}
              />
              <PartNotesCard
                key={partId}
                partId={partId}
                notes={detail.notes}
                canEdit={canManage && detail.quantityAvailable > 0}
                beforeSave={() => requireLatestMutation({ quota: false })}
                onSaved={onNotesSaved}
                footer={
                  detail.createdByName ? (
                    <dl className="rz-facts border-app-line border-t">
                      <div>
                        <dt>{t('createdBy')}</dt>
                        <dd>
                          {detail.createdByName}{' '}
                          <span className="rz-caption font-mono">
                            · <DateValue value={detail.createdAt} />
                          </span>
                        </dd>
                      </div>
                    </dl>
                  ) : undefined
                }
              />
            </aside>
          </div>
        )}
      </div>

      <ConfirmDialog
        confirmLabel={tc('delete')}
        consequence={t('deleteConsequence')}
        destructive
        error={deleteError}
        onConfirm={() => void remove()}
        onOpenChange={setConfirmingDelete}
        open={confirmingDelete}
        pending={deleting}
        title={t('deleteTitle')}
      />
    </div>
  )
}

interface PartFormValues {
  sourceType: string
  sourceId: string
  name: string
  quantity: string
  unit: string
  condition: string
  notes: string
  publicDescription: string
  oemCode: string
  partType: string
  categoryId?: number | null
  desiredSalePrice: string
  placement?: PartPlacement
}

const emptyPartForm: PartFormValues = {
  sourceType: 'car',
  sourceId: '',
  name: '',
  quantity: '1',
  unit: PIECES_UNIT,
  condition: 'good',
  notes: '',
  publicDescription: '',
  oemCode: '',
  partType: '',
  desiredSalePrice: '',
}

type PartMediaStatus =
  | 'selected'
  | 'uploading'
  | 'uploaded'
  | 'upload-error'
  | 'removing'
  | 'remove-error'

interface PartMediaItem {
  id: string
  name: string
  status: PartMediaStatus
  existing: boolean
  file?: File
  storageKey?: string
  url?: string
  previewUrl?: string
}

const committedPhotoKeys = (items: PartMediaItem[]) =>
  items.flatMap((item) =>
    item.status === 'uploaded' && item.storageKey ? [item.storageKey] : [],
  )

const safeMediaUrl = (value: string | undefined) => {
  if (!value) return null
  try {
    const url = new URL(value, window.location.origin)
    return url.protocol === 'http:' ||
      url.protocol === 'https:' ||
      url.protocol === 'blob:'
      ? url.href
      : null
  } catch {
    return null
  }
}

const mediaMetaLabel = (item: PartMediaItem, locale: Locale) =>
  item.file
    ? formatFileSize(item.file.size, locale)
    : translate(partFormMessages, locale, 'savedPhoto')

/** Section of a form: one heading, one purpose, one surface. */
function PartMediaFields({
  deferUploads = false,
  description,
  items,
  requireLatestMutation,
  setItems,
  title,
  variant = 'panel',
}: {
  deferUploads?: boolean
  description?: ReactNode
  items: PartMediaItem[]
  requireLatestMutation: ReturnType<
    typeof useLatestMutationGuard
  >['requireLatestMutation']
  setItems: React.Dispatch<React.SetStateAction<PartMediaItem[]>>
  title?: ReactNode
  variant?: 'panel' | 'plain'
}) {
  const t = useT(partFormMessages)
  const { locale } = useLocale()
  const sequenceRef = useRef(0)
  const mountedRef = useRef(true)
  const itemsRef = useRef(items)
  useEffect(() => {
    itemsRef.current = items
  }, [items])
  useEffect(
    () => () => {
      mountedRef.current = false
      for (const item of itemsRef.current) {
        if (item.previewUrl && typeof URL.revokeObjectURL === 'function')
          URL.revokeObjectURL(item.previewUrl)
      }
    },
    [],
  )

  const updateItem = (id: string, update: Partial<PartMediaItem>) => {
    if (!mountedRef.current) return
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...update } : item)),
    )
  }
  const upload = async (item: PartMediaItem) => {
    if (!item.file) return
    updateItem(item.id, { status: 'uploading' })
    try {
      const scope = requireLatestMutation({ quota: false })
      const uploaded = await mediaApi.upload(item.file, 'parts', {
        signal: scope.signal,
      })
      updateItem(item.id, {
        status: 'uploaded',
        storageKey: uploaded.storageKey,
        url: uploaded.url,
      })
    } catch {
      updateItem(item.id, { status: 'upload-error' })
    }
  }
  const addFiles = (files: FileList | null) => {
    if (!files?.length) return
    const additions = Array.from(files, (file) => {
      const previewUrl =
        typeof URL.createObjectURL === 'function'
          ? URL.createObjectURL(file)
          : null
      return {
        id: `new-media-${sequenceRef.current++}`,
        name: file.name,
        status: deferUploads ? ('selected' as const) : ('uploading' as const),
        existing: false,
        file,
        ...(previewUrl ? { previewUrl } : {}),
      }
    })
    setItems((current) => [...current, ...additions])
    if (!deferUploads) additions.forEach((item) => void upload(item))
  }
  const remove = async (item: PartMediaItem) => {
    if (item.previewUrl && typeof URL.revokeObjectURL === 'function')
      URL.revokeObjectURL(item.previewUrl)
    if (item.existing || !item.storageKey) {
      setItems((current) => current.filter(({ id }) => id !== item.id))
      return
    }
    updateItem(item.id, { status: 'removing' })
    try {
      const scope = requireLatestMutation({ quota: false })
      await mediaApi.remove(item.storageKey, { signal: scope.signal })
      if (mountedRef.current)
        setItems((current) => current.filter(({ id }) => id !== item.id))
    } catch {
      updateItem(item.id, { status: 'remove-error' })
    }
  }
  const statusLabel = (item: PartMediaItem) => {
    if (item.status === 'selected') return t('mediaSelected')
    if (item.status === 'uploading') return t('mediaUploading')
    if (item.status === 'uploaded') return t('mediaUploaded')
    if (item.status === 'upload-error') return t('mediaUploadError')
    if (item.status === 'removing') return t('mediaRemoving')
    return t('mediaRemoveError')
  }
  const failed = items.some(
    (item) => item.status === 'upload-error' || item.status === 'remove-error',
  )
  return (
    <SectionPanel
      description={
        description ??
        (deferUploads ? t('mediaDeferDescription') : t('mediaDescription'))
      }
      title={title ?? t('photos')}
      variant={variant}
    >
      <Field hint={t('photoHint')} label={t('photoLabel')}>
        <PhotoFileField
          aria-label={t('photoLabel')}
          multiple
          onChange={(event) => {
            addFiles(event.currentTarget.files)
            event.currentTarget.value = ''
          }}
        />
      </Field>
      {failed ? (
        <Notice role="status" tone="warn">
          {t('mediaFailed')}
        </Notice>
      ) : null}
      {items.length ? (
        <ul aria-label={t('selectedPhotos')} className="grid gap-2">
          {items.map((item) => {
            const previewUrl = safeMediaUrl(item.previewUrl ?? item.url)
            const url = safeMediaUrl(item.url)
            return (
              <li
                className="rz-inset flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 py-2"
                key={item.id}
              >
                {previewUrl ? (
                  <img
                    alt={t('previewAlt', { name: item.name })}
                    className="size-14 shrink-0 rounded-control object-cover"
                    src={previewUrl}
                  />
                ) : null}
                <div className="min-w-0 flex-1 basis-40">
                  <p className="text-app-ink m-0 break-words">
                    {item.name} · {statusLabel(item)}
                  </p>
                  <p className="rz-caption m-0">
                    {mediaMetaLabel(item, locale)}
                  </p>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {url ? (
                    <Button asChild variant="quiet">
                      <a className="min-w-0 max-w-full shrink" href={url}>
                        <ExternalLink aria-hidden />
                        <span className="truncate">{item.name}</span>
                      </a>
                    </Button>
                  ) : null}
                  {item.status === 'upload-error' ? (
                    <Button
                      aria-label={t('retryName', { name: item.name })}
                      onClick={() => void upload(item)}
                    >
                      {t('retry')}
                    </Button>
                  ) : null}
                  {item.status === 'remove-error' ? (
                    <Button
                      aria-label={t('retryRemoveName', { name: item.name })}
                      onClick={() => void remove(item)}
                    >
                      {t('retryRemove')}
                    </Button>
                  ) : null}
                  {item.status !== 'uploading' && item.status !== 'removing' ? (
                    <Button
                      aria-label={t('removeName', { name: item.name })}
                      onClick={() => void remove(item)}
                      variant="danger"
                    >
                      {t('remove')}
                    </Button>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-app-dim text-body">{t('noPhotos')}</p>
      )}
    </SectionPanel>
  )
}

type PartFieldErrors = Partial<
  Record<'name' | 'quantity' | 'desiredSalePrice' | 'sourceId', string>
>

function partFieldErrors(
  values: PartFormValues,
  {
    requireSource,
    locale,
    currency = null,
  }: {
    requireSource: boolean
    locale: Locale
    /** Accounting currency: the price keeps to its precision, as in Core. */
    currency?: string | null
  },
): PartFieldErrors {
  const t = (
    key:
      | 'nameRequired'
      | 'quantityInvalid'
      | 'priceInvalid'
      | 'chooseCar'
      | 'chooseIntake',
  ) => translate(partFormMessages, locale, key)
  const errors: PartFieldErrors = {}
  if (!values.name.trim()) errors.name = t('nameRequired')
  const quantity = Number(values.quantity)
  if (!Number.isInteger(quantity) || quantity <= 0)
    errors.quantity = t('quantityInvalid')
  const price = optionalNumber(values.desiredSalePrice)
  if (price !== undefined && (!Number.isFinite(price) || price < 0))
    errors.desiredSalePrice = t('priceInvalid')
  else if (price !== undefined) {
    const precision = amountPrecisionError(price, currency, locale)
    if (precision !== null) errors.desiredSalePrice = precision
  }
  if (requireSource && !values.sourceId.trim())
    errors.sourceId =
      values.sourceType === 'car' ? t('chooseCar') : t('chooseIntake')
  return errors
}

/** Where the part came from, as one chip that leads to the source. */
function SourceChip({
  href,
  kind,
  meta,
  name,
}: {
  href: string | null
  kind: 'car' | 'batch' | 'unknown'
  meta: string
  name: string
}) {
  const t = useT(partDetailMessages)
  const Icon =
    kind === 'car' ? CarIcon : kind === 'batch' ? Package : CircleMinus
  const label = t(
    kind === 'car'
      ? 'sourceFromCar'
      : kind === 'batch'
        ? 'sourceBatch'
        : 'sourceUnknown',
  )
  const body = (
    <>
      <Icon aria-hidden className="text-app-dim size-3.5 shrink-0" />
      <span className="text-app-muted whitespace-nowrap">{label}</span>
      <span className="font-medium whitespace-nowrap text-app-strong">
        {name}
      </span>
      {meta === '' ? null : <span className="rz-code rz-code--sm">{meta}</span>}
      {href === null ? null : (
        <ChevronRight aria-hidden className="text-app-dim size-3" />
      )}
    </>
  )
  const className =
    'border-app-line inline-flex h-control items-center gap-2 rounded-control border px-2'

  return href === null ? (
    <span className={className}>{body}</span>
  ) : (
    <Link className={`${className} hover:bg-app-hover`} to={href}>
      {body}
    </Link>
  )
}

/** Reservation rows expose the fields supplied by PartReservationDto. */
const SALES_TABS = [
  { value: 'all', label: 'tabAll' },
  { value: 'reserved', label: 'tabReserved' },
  { value: 'sold', label: 'tabSold' },
] as const

/** How many events the history shows before it has to be asked for more. */
const HISTORY_LIMIT = 5

const HISTORY_FILTERS = [
  { value: 'all', label: 'filterAll' },
  { value: 'sale', label: 'filterSales' },
  { value: 'price', label: 'filterPrice' },
  { value: 'stock', label: 'filterStock' },
] as const

/** A glyph per kind, so a long history can be skimmed. */
const HISTORY_ICON: Record<HistoryKind, ReactNode> = {
  sale: <ShoppingBag aria-hidden className="size-3" />,
  price: <Tag aria-hidden className="size-3" />,
  stock: <MapPin aria-hidden className="size-3" />,
}

type DetailT = Translate<(typeof partDetailMessages)['uk']>

/**
 * A compatibility's years, as one span: a single year stays a single year.
 * Years go in as strings so no locale groups them like quantities.
 */
const yearSpan = (
  from: number | null | undefined,
  to: number | null | undefined,
  t: DetailT,
): string => {
  if (from == null && to == null) return '—'
  if (from != null && to != null)
    return from === to
      ? String(from)
      : t('yearRange', { from: String(from), to: String(to) })
  if (from != null) return t('yearFrom', { year: String(from) })
  if (to != null) return t('yearTo', { year: String(to) })
  return '—'
}

/**
 * Core represents warehouse-level placement with a system zone. Show the
 * warehouse and the absence of a physical zone instead of hiding the location.
 */
const placementLabel = (
  zones: PartInventoryZone[] | null,
  allowed: boolean,
  t: DetailT,
): string => {
  if (!allowed) return t('placementNeedsModule')
  if (zones === null) return t('loadingShort')
  if (zones.length === 0) return t('notPlaced')
  return zones
    .map((zone) =>
      [
        zone.warehouseName,
        ...(zone.isSystemUnassigned
          ? [t('locationWarehouseLevel')]
          : [zone.zoneName, zone.sectionName, zone.shelfName]),
      ]
        .filter(Boolean)
        .join(' · '),
    )
    .join(', ')
}

/**
 * The part opened beside the list (v2 module 11, frame 1.2): the facts a
 * person checks before deciding to open the full record — stock, price,
 * place, source, the latest history. Prev/next walk the current page; the
 * expand button opens the full record. Read-only by design.
 */
function PartPeek({
  partId,
  rows,
  onOpen,
  onClose,
  tenantSlug,
  links,
}: {
  partId: string
  rows: readonly PartSearchItem[]
  onOpen: (id: string) => void
  onClose: () => void
  tenantSlug: string
  links: { cars: boolean; inventory: boolean }
}) {
  const t = useT(partDetailMessages)
  const tl = useT(partsListMessages)
  const { locale } = useLocale()
  const format = useFormat()
  const { currency } = useAccountingCurrency()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [state, setState] = useState<
    | { kind: 'loading' }
    | { kind: 'error' }
    | {
        kind: 'ready'
        detail: PartDetail
        history: Awaited<ReturnType<typeof partsApi.history>> | null
        zones: PartInventoryZone[] | null
      }
  >({ kind: 'loading' })

  useEffect(() => {
    // Keyed by part id in the parent, so a new part starts from 'loading'.
    const controller = new AbortController()
    void Promise.all([
      partsApi.get(partId, { signal: controller.signal }),
      partsApi.history(partId, { signal: controller.signal }).catch(() => null),
      links.inventory
        ? inventoryApi
            .getPartZones(partId, { signal: controller.signal })
            .catch(() => [])
        : Promise.resolve(null),
    ]).then(
      ([detail, history, zones]) => {
        if (!controller.signal.aborted)
          setState({ kind: 'ready', detail, history, zones })
      },
      () => {
        if (!controller.signal.aborted) setState({ kind: 'error' })
      },
    )
    return () => controller.abort()
  }, [links.inventory, partId])

  useEffect(() => {
    headingRef.current?.focus()
  }, [partId])

  const index = rows.findIndex((row) => row.id === partId)
  const previous = index > 0 ? rows[index - 1] : undefined
  const next =
    index >= 0 && index < rows.length - 1 ? rows[index + 1] : undefined
  const fallbackName = rows[index]?.name ?? t('titleFallback')
  const name = state.kind === 'ready' ? state.detail.name : fallbackName
  const fullHref = `/app/${tenantSlug}/parts/${partId}`

  return (
    <aside
      aria-busy={state.kind === 'loading'}
      aria-label={tl('peekLabel', { name })}
      className="rz-peek"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          onClose()
        }
      }}
    >
      <div className="rz-peek__head">
        <div className="flex items-center gap-1">
          <span className="rz-eyebrow flex-1">{tl('peekEyebrow')}</span>
          <Button
            aria-label={tl('peekPrevious')}
            disabled={previous === undefined}
            onClick={() => previous && onOpen(previous.id)}
            size="icon"
            variant="quiet"
          >
            <ChevronUp aria-hidden />
          </Button>
          <Button
            aria-label={tl('peekNext')}
            disabled={next === undefined}
            onClick={() => next && onOpen(next.id)}
            size="icon"
            variant="quiet"
          >
            <ChevronDown aria-hidden />
          </Button>
          <Button asChild size="icon" variant="quiet">
            <Link aria-label={tl('peekOpen')} to={fullHref}>
              <Maximize2 aria-hidden />
            </Link>
          </Button>
          <Button
            aria-label={tl('peekClose')}
            onClick={onClose}
            size="icon"
            variant="quiet"
          >
            <X aria-hidden />
          </Button>
        </div>
        <h2 className="rz-h-title outline-none" ref={headingRef} tabIndex={-1}>
          {name}
        </h2>
        {state.kind === 'ready' ? (
          <>
            <div className="rz-btn-row items-center">
              {state.detail.oemCode ? (
                <span className="rz-code pr-2">
                  {t('oem', { code: state.detail.oemCode })}
                </span>
              ) : null}
              {statusPresentation(state.detail.status, locale).label ===
              '' ? null : (
                <StatusPill
                  tone={statusPresentation(state.detail.status, locale).tone}
                >
                  {statusPresentation(state.detail.status, locale).label}
                </StatusPill>
              )}
              {state.detail.condition ? (
                <span className="text-app-muted">
                  {conditionLabel(state.detail.condition, locale)}
                </span>
              ) : null}
            </div>
            <div className="rz-btn-row">
              <Button asChild>
                <Link to={`/app/${tenantSlug}/stickers?part=${partId}`}>
                  <Printer aria-hidden />
                  {t('printSticker')}
                </Link>
              </Button>
            </div>
          </>
        ) : state.kind === 'loading' ? (
          <PartPeekHeaderSkeleton />
        ) : null}
      </div>

      {state.kind === 'loading' ? (
        <PartPeekSkeleton />
      ) : state.kind === 'error' ? (
        <div className="rz-peek__section">
          <Notice tone="danger">{tl('peekLoadFailed')}</Notice>
        </div>
      ) : (
        <>
          <section className="rz-peek__section" aria-label={t('stock')}>
            <h3 className="rz-label m-0">{t('stock')}</h3>
            <dl className="rz-kpis m-0 grid-cols-3">
              <StockTile
                label={t('tileAvailable')}
                sub={
                  state.detail.quantityAvailable > 0
                    ? t('canSell')
                    : t('noneFree')
                }
                value={state.detail.quantityAvailable}
              />
              <StockTile
                label={t('tileReserved')}
                sub={
                  state.detail.quantityReserved > 0
                    ? t('ordersCount', {
                        count: state.detail.reservations?.length ?? 0,
                      })
                    : t('none')
                }
                tone="warn"
                value={state.detail.quantityReserved}
              />
              <StockTile
                label={t('tileSold')}
                sub={
                  state.detail.quantitySoldTotal > 0
                    ? t('ordersCount', {
                        count: state.detail.soldOrders?.length ?? 0,
                      })
                    : t('neverSold')
                }
                value={state.detail.quantitySoldTotal}
              />
            </dl>
          </section>
          <dl className="rz-facts m-0 border-app-line border-b">
            <div>
              <dt>{t('salePrice')}</dt>
              <dd>
                {state.detail.effectiveSalePrice === null ? (
                  <span className="text-app-muted">{t('noPriceTitle')}</span>
                ) : (
                  <>
                    <Amount
                      className="text-app-strong font-mono"
                      currency={currency}
                      currencyDisplay="code"
                      value={state.detail.effectiveSalePrice}
                    />{' '}
                    <span className="rz-caption">
                      {t('perUnit', {
                        unit: unitLabel(state.detail.unit, locale),
                      })}
                    </span>
                  </>
                )}
              </dd>
            </div>
            <div>
              <dt>{t('placement')}</dt>
              <dd>{placementLabel(state.zones, links.inventory, t)}</dd>
            </div>
            <div>
              <dt>{tl('colCar')}</dt>
              <dd>
                {state.detail.carId ? (
                  links.cars ? (
                    <Link to={`/app/${tenantSlug}/cars/${state.detail.carId}`}>
                      {[
                        state.detail.carBrand,
                        state.detail.carModel,
                        state.detail.carYear,
                      ]
                        .filter(Boolean)
                        .join(' ') ||
                        (state.detail.carCode ?? t('sourceCarFallback'))}
                    </Link>
                  ) : (
                    [
                      state.detail.carBrand,
                      state.detail.carModel,
                      state.detail.carYear,
                    ]
                      .filter(Boolean)
                      .join(' ') ||
                    (state.detail.carCode ?? t('sourceCarFallback'))
                  )
                ) : state.detail.intakeId ? (
                  t('sourceIntake')
                ) : (
                  t('sourceNone')
                )}
              </dd>
            </div>
          </dl>
          <section className="rz-peek__section" aria-label={t('history')}>
            <h3 className="rz-label m-0">{t('history')}</h3>
            {(state.history?.events ?? []).length === 0 ? (
              <p className="rz-caption m-0">{t('historyEmpty')}</p>
            ) : (
              <ol className="rz-timeline -mx-3">
                {(state.history?.events ?? []).slice(0, 3).map((event) => (
                  <li key={event.id}>
                    <span aria-hidden className="rz-timeline__icon">
                      {HISTORY_ICON[historyKind(event.eventType, event.data)]}
                    </span>
                    <span className="min-w-0">
                      <span className="text-app-strong font-medium">
                        {historyLabel(event.eventType, locale)}
                      </span>
                      {event.order ? (
                        <span className="text-app-muted font-mono">
                          {' '}
                          {t('orderNumber', {
                            number: String(event.order.number),
                          })}
                        </span>
                      ) : null}
                    </span>
                    <span className="rz-timeline__date">
                      {format.date(event.createdAt) ?? ''}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </aside>
  )
}

/** One of the three counts a part is split into, as a `.rz-kpi` cell. */
function StockTile({
  label,
  sub,
  tone = 'plain',
  value,
}: {
  label: string
  sub: string
  tone?: 'warn' | 'plain'
  value: number
}) {
  return (
    <div className="rz-kpi p-3">
      <dt className="rz-kpi__label">{label}</dt>
      <dd className="m-0 grid gap-1.5">
        <span
          className={cn(
            'font-mono text-page tabular-nums',
            value === 0
              ? 'text-app-dim'
              : tone === 'warn'
                ? 'text-state-warn'
                : 'text-app-strong',
          )}
        >
          {value}
        </span>
        <span className="rz-kpi__meta text-pretty">{sub}</span>
      </dd>
    </div>
  )
}

/** A part belongs to one car or intake. */
const SOURCE_KINDS = [
  { value: 'car', label: 'kindCarLabel', hint: 'kindCarHint' },
  { value: 'batch', label: 'kindBatchLabel', hint: 'kindBatchHint' },
] as const

function SourceTile({
  kind,
  onPick,
  picked,
}: {
  kind: (typeof SOURCE_KINDS)[number]
  onPick: () => void
  picked: boolean
}) {
  const t = useT(partFormMessages)
  return (
    <button
      aria-pressed={picked}
      className={cn(
        'rz-choice-card w-full bg-transparent text-left',
        picked && 'border-brand bg-brand-soft',
      )}
      onClick={onPick}
      type="button"
    >
      <span
        aria-hidden
        className={cn('rz-radio mt-0.5 shrink-0', picked && 'border-brand')}
      >
        {picked ? <span className="bg-brand size-1.5 rounded-full" /> : null}
      </span>
      <span className="grid min-w-0 gap-1">
        <span className="font-semibold text-app-strong">{t(kind.label)}</span>
        <span className="rz-caption text-pretty">{t(kind.hint)}</span>
      </span>
    </button>
  )
}

function PartFields({
  values,
  setValues,
  sourceOptions,
  canViewCars,
  canViewIntakes,
  compatibility,
  errors,
  edit,
  price,
  variant = 'panel',
}: {
  /** Accounting currency of the asking price: suffix, gate and notes. */
  price: PriceSlots
  /** The vehicles to save with the new part. */
  compatibility?:
    | { rows: CompatibilityRow[]; setRows: (rows: CompatibilityRow[]) => void }
    | undefined
  values: PartFormValues
  setValues: (values: PartFormValues) => void
  sourceOptions: SourceOptions
  canViewCars: boolean
  canViewIntakes: boolean
  errors: PartFieldErrors
  edit?: boolean
  /** Framed page sections or plain sections inside an existing surface. */
  variant?: 'panel' | 'plain'
}) {
  const cabinet = useCabinet()
  const location = useLocation()
  const t = useT(partFormMessages)
  const { locale } = useLocale()
  const cabinetRoot = `/app/${cabinet.targetTenant!.slug}`
  const sourceCreateKind =
    values.sourceType === 'car'
      ? ('cars' as const)
      : values.sourceType === 'batch'
        ? ('intakes' as const)
        : null
  const sourceCreateLink =
    !edit &&
    sourceCreateKind !== null &&
    evaluateModuleAccess(
      cabinetModules[sourceCreateKind],
      accessState(cabinet),
      'mutation',
    ).kind === 'allowed'
      ? sourceCreateKind
      : null
  const field =
    (name: keyof PartFormValues) =>
    (
      event: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setValues({ ...values, [name]: event.target.value })
  const sourceCar =
    values.sourceType === 'car'
      ? (sourceOptions.cars.find((car) => car.id === values.sourceId) ?? null)
      : null
  const showCompatibility = !edit
  const step = (number: string, title: string) =>
    !edit ? (
      <span className="flex items-baseline gap-2.5">
        <span aria-hidden className="text-brand-text font-mono text-micro">
          {number}
        </span>
        {title}
      </span>
    ) : (
      title
    )
  return (
    <>
      <SectionPanel
        description={t('sourceDescription')}
        title={step('01', t('sourceStep'))}
        variant={variant}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {!edit ? (
            <fieldset className="col-span-full grid gap-2 sm:grid-cols-2">
              <legend className="sr-only">{t('sourceType')}</legend>
              {SOURCE_KINDS.filter(
                (kind) =>
                  (kind.value !== 'car' || canViewCars) &&
                  (kind.value !== 'batch' || canViewIntakes),
              ).map((kind) => (
                <SourceTile
                  key={kind.value}
                  kind={kind}
                  onPick={() =>
                    setValues({
                      ...values,
                      sourceType: kind.value,
                      sourceId: '',
                    })
                  }
                  picked={values.sourceType === kind.value}
                />
              ))}
            </fieldset>
          ) : (
            <SelectPicker
              label={t('sourceType')}
              searchable={false}
              hint={edit ? t('sourceTypeEditHint') : t('sourceTypeCreateHint')}
              disabled={edit ?? false}
              value={values.sourceType}
              options={[
                ...(canViewCars || values.sourceType === 'car'
                  ? [{ value: 'car', label: t('optionCar') }]
                  : []),
                ...(canViewIntakes || values.sourceType === 'batch'
                  ? [{ value: 'batch', label: t('optionBatch') }]
                  : []),
              ]}
              onValueChange={(value) =>
                setValues({ ...values, sourceType: value, sourceId: '' })
              }
              showLabel
            />
          )}
          {values.sourceType === 'car' && canViewCars ? (
            <SelectPicker
              label={t('sourceCar')}
              error={errors.sourceId}
              hint={edit ? t('carEditHint') : t('carCreateHint')}
              disabled={(edit ?? false) || sourceOptions.carsUnavailable}
              value={values.sourceId}
              options={[
                { value: '', label: t('chooseCarOption') },
                ...sourceOptions.cars.map((item) => ({
                  value: item.id,
                  label: carLabel(item),
                })),
                ...(values.sourceId &&
                !sourceOptions.cars.some((item) => item.id === values.sourceId)
                  ? [{ value: values.sourceId, label: t('carOutside') }]
                  : []),
              ]}
              onValueChange={(value) =>
                setValues({ ...values, sourceId: value })
              }
              required={!edit}
              showLabel
            />
          ) : values.sourceType === 'batch' && canViewIntakes ? (
            <SelectPicker
              label={t('sourceBatch')}
              error={errors.sourceId}
              hint={edit ? t('batchEditHint') : t('batchCreateHint')}
              disabled={(edit ?? false) || sourceOptions.intakesUnavailable}
              value={values.sourceId}
              options={[
                { value: '', label: t('chooseBatchOption') },
                ...sourceOptions.intakes.map((item) => ({
                  value: item.id,
                  label: intakeLabel(item, locale),
                })),
                ...(values.sourceId &&
                !sourceOptions.intakes.some(
                  (item) => item.id === values.sourceId,
                )
                  ? [{ value: values.sourceId, label: t('batchOutside') }]
                  : []),
              ]}
              onValueChange={(value) =>
                setValues({ ...values, sourceId: value })
              }
              required={!edit}
              showLabel
            />
          ) : null}
        </div>
        {sourceCreateLink &&
        (sourceCreateLink !== 'cars' || !values.sourceId) ? (
          <div className="grid gap-1.5">
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link
                  onClick={() =>
                    savePartDraft({
                      root: cabinetRoot,
                      values: { ...values, sourceId: '' },
                      compatibility: compatibility?.rows ?? [],
                    })
                  }
                  to={sourceCreateHref(
                    cabinetRoot,
                    sourceCreateLink,
                    `${location.pathname}${location.search}`,
                  )}
                >
                  <Plus aria-hidden />
                  {sourceCreateLink === 'cars'
                    ? t('createCar')
                    : t('createBatch')}
                </Link>
              </Button>
            </div>
            <p className="rz-caption m-0 text-pretty">
              {t('createReturnHint')}
            </p>
          </div>
        ) : null}
        {values.sourceType === 'car' && !canViewCars ? (
          <Notice role="status" tone="warn">
            {t('carNoPermission')}
          </Notice>
        ) : null}
        {values.sourceType === 'batch' && !canViewIntakes ? (
          <Notice role="status" tone="warn">
            {t('batchNoPermission')}
          </Notice>
        ) : null}
        {values.sourceType === 'car' &&
        canViewCars &&
        sourceOptions.carsUnavailable ? (
          <Notice role="status" tone="warn">
            {t('carsUnavailable')}
          </Notice>
        ) : null}
        {values.sourceType === 'batch' &&
        canViewIntakes &&
        sourceOptions.intakesUnavailable ? (
          <Notice role="status" tone="warn">
            {t('batchesUnavailable')}
          </Notice>
        ) : null}
      </SectionPanel>
      <SectionPanel
        description={t('describeDescription')}
        title={step('02', t('describeStep'))}
        variant={variant}
      >
        <Field error={errors.name} label={t('name')} required>
          <TextInput
            aria-label={t('name')}
            onChange={field('name')}
            value={values.name}
          />
        </Field>
        <PartCategoryPicker
          suggest
          name={values.name}
          value={values.categoryId}
          onChange={(categoryId) => setValues({ ...values, categoryId })}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field hint={t('partTypeHint')} label={t('partType')}>
            <TextInput
              aria-label={t('partType')}
              onChange={field('partType')}
              value={values.partType}
            />
          </Field>
          <Field hint={t('oemHint')} label={t('oem')}>
            <TextInput
              aria-label={t('oem')}
              maxLength={100}
              onChange={field('oemCode')}
              value={values.oemCode}
            />
          </Field>
        </div>
        <Field hint={t('notesHint')} label={t('notes')}>
          <TextArea
            className="resize-none"
            aria-label={t('notes')}
            onChange={field('notes')}
            rows={3}
            value={values.notes}
          />
        </Field>
        <Field hint={t('publicDescriptionHint')} label={t('publicDescription')}>
          <TextArea
            onChange={field('publicDescription')}
            rows={3}
            value={values.publicDescription}
          />
        </Field>
      </SectionPanel>
      <SectionPanel
        description={t('conditionDescription')}
        title={step('03', t('conditionStep'))}
        variant={variant}
      >
        {!edit ? (
          <>
            <div
              aria-label={t('conditionStep')}
              className="grid gap-2 sm:grid-cols-3"
              role="radiogroup"
            >
              {partConditions(locale).map((option) => (
                <ConditionTile
                  key={option.value}
                  label={option.label}
                  onPick={() =>
                    setValues({ ...values, condition: option.value })
                  }
                  picked={values.condition === option.value}
                  value={option.value}
                />
              ))}
            </div>
            <p className="rz-caption m-0 text-pretty">
              {t('conditionVisible')}
            </p>
          </>
        ) : (
          <PillGroup
            className="flex-wrap"
            label={t('conditionStep')}
            onChange={(condition) => setValues({ ...values, condition })}
            options={partConditions(locale)}
            value={values.condition}
          />
        )}
      </SectionPanel>
      <SectionPanel
        description={t('quantityDescription')}
        title={step('04', t('quantityStep'))}
        variant={variant}
      >
        <div className="grid items-start gap-3 sm:grid-cols-3">
          <Field error={errors.quantity} label={t('quantity')} required>
            <QuantityStepper
              label={t('quantityInStock')}
              min={1}
              onChange={(next) =>
                setValues({ ...values, quantity: String(next) })
              }
              value={Number(values.quantity) || 1}
            />
          </Field>
          <Field hint={t('unitHint')} label={t('unit')}>
            <TextInput
              aria-label={t('unit')}
              readOnly
              value={unitLabel(PIECES_UNIT, locale)}
            />
          </Field>
          <Field
            error={errors.desiredSalePrice}
            hint={price.hint ?? t('priceOptional')}
            label={t('desiredPrice')}
          >
            <MoneyInput
              aria-label={t('desiredPrice')}
              currency={price.currency}
              disabled={price.disabled}
              inputMode="decimal"
              min="0"
              onChange={field('desiredSalePrice')}
              step="0.01"
              type="number"
              value={values.desiredSalePrice}
            />
          </Field>
        </div>
        {price.note}
      </SectionPanel>
      {showCompatibility ? (
        <SectionPanel
          description={
            sourceCar === null
              ? t('compatDescription')
              : t('compatFromSourceDescription')
          }
          title={step('05', t('compatStep'))}
          variant={variant}
        >
          {sourceCar === null ? null : (
            <div className="rz-inset flex items-center gap-3">
              <span aria-hidden className="rz-state__icon shrink-0">
                <Lock className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-app-strong">
                  {sourceCar.brand} {sourceCar.model}{' '}
                  <span className="text-app-dim">·</span>{' '}
                  <span className="text-app-ink font-mono font-medium">
                    {sourceCar.year}
                  </span>
                </span>
                <span className="rz-caption mt-0.5 block text-pretty">
                  {t('compatFromSource')}
                </span>
              </span>
            </div>
          )}
          {compatibility && (
            <CompatibilityRows
              rows={compatibility.rows}
              setRows={compatibility.setRows}
              precedingRows={sourceCar === null ? 0 : 1}
            />
          )}
        </SectionPanel>
      ) : null}
    </>
  )
}

/**
 * Source error codes Core sends on create, read in the interface language.
 * Other codes use the shared error translations; a failure without a code gets
 * the form's generic sentence.
 */
const SOURCE_ERROR_KEYS: Readonly<
  Record<string, 'archivedSource' | 'invalidSourceType'>
> = {
  PART_SOURCE_ARCHIVED: 'archivedSource',
  INVALID_PART_SOURCE_TYPE: 'invalidSourceType',
}

const createFailureMessage = (failure: unknown, locale: Locale): string => {
  const problem = normalizeApiProblem(failure)
  const code = problem.code?.toUpperCase()
  if (code === undefined)
    return translate(partFormMessages, locale, 'createFailed')
  const known = SOURCE_ERROR_KEYS[code]
  return known
    ? translate(partFormMessages, locale, known)
    : localizeApiError(problem, locale)
}

function validFormNumbers(values: PartFormValues) {
  const quantity = Number(values.quantity)
  const price = optionalNumber(values.desiredSalePrice)
  return {
    quantity,
    price,
    valid:
      Number.isInteger(quantity) &&
      quantity > 0 &&
      (price === undefined || (Number.isFinite(price) && price >= 0)),
  }
}

function PartForm({
  title,
  canViewCars,
  canViewIntakes,
  requireLatestMutation,
}: {
  title: string
  canViewCars: boolean
  canViewIntakes: boolean
  requireLatestMutation: ReturnType<
    typeof useLatestMutationGuard
  >['requireLatestMutation']
}) {
  const carMutation = useLatestMutationGuard(cabinetModules.cars)
  const intakeMutation = useLatestMutationGuard(cabinetModules.intakes)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const cabinet = useCabinet()
  const t = useT(partFormMessages)
  const tPlacement = useT(placementMessages)
  const tc = useT(commonMessages)
  const toast = useOptionalToast()
  const { locale } = useLocale()
  const base = `/app/${cabinet.targetTenant?.slug ?? ''}/parts`
  const canPlace =
    allowedToView(cabinetModules.inventory, cabinet) &&
    Boolean(cabinet.snapshot?.permissions.has('inventory.zones.manage'))
  const placementOptions = usePlacementOptions(
    canPlace,
    cabinet.targetTenant?.id,
  )
  // Coming back from creating a car or intake restores what was typed.
  const [draft] = useState(() =>
    searchParams.get(DRAFT_PARAM) === '1'
      ? readPartDraft<PartFormValues>(`/app/${cabinet.targetTenant!.slug}`)
      : null,
  )
  useEffect(() => {
    if (draft) clearPartDraft()
  }, [draft])
  const [compatRows, setCompatRows] = useState<CompatibilityRow[]>(
    () => draft?.compatibility.filter((row) => !isBlankRow(row)) ?? [],
  )
  // A part started from a car's page arrives with that car already chosen,
  // so nobody has to find it again in the source list.
  const [values, setValues] = useState<PartFormValues>(() => {
    const base = draft ? { ...emptyPartForm, ...draft.values } : emptyPartForm
    const presetCar = searchParams.get('car_id')
    const presetIntake = searchParams.get('intake_id')
    if (presetCar) return { ...base, sourceType: 'car', sourceId: presetCar }
    if (presetIntake)
      return { ...base, sourceType: 'batch', sourceId: presetIntake }
    return draft ? base : { ...base, sourceType: canViewCars ? 'car' : 'batch' }
  })
  const [mediaItems, setMediaItems] = useState<PartMediaItem[]>([])
  const sourceOptions = useSourceOptions(
    canViewCars && values.sourceType === 'car',
    canViewIntakes && values.sourceType === 'batch',
  )
  const pendingRef = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  // A car given by link but missing from the active list is most likely
  // archived; say so now rather than after the whole form is filled.
  const [archivedCarId, setArchivedCarId] = useState<string | null>(null)
  const outsideCarId =
    canViewCars &&
    values.sourceType === 'car' &&
    values.sourceId &&
    !sourceOptions.carsUnavailable &&
    !sourceOptions.cars.some((car) => car.id === values.sourceId)
      ? values.sourceId
      : null
  useEffect(() => {
    if (!outsideCarId) return
    const controller = new AbortController()
    void carsApi.get(outsideCarId, { signal: controller.signal }).then(
      (car) => {
        if (!controller.signal.aborted && car.status === 'archived')
          setArchivedCarId(car.id)
      },
      () => undefined,
    )
    return () => controller.abort()
  }, [outsideCarId])
  const archivedSource =
    values.sourceType === 'car' && archivedCarId === values.sourceId
  const mediaPending = mediaItems.some(
    (item) => item.status !== 'uploaded' && item.status !== 'selected',
  )
  const requireSource = true
  const guard = useFirstPriceGuard()
  const errors = showErrors
    ? partFieldErrors(values, {
        requireSource,
        locale,
        currency: guard.currency,
      })
    : {}
  const price = usePriceSlots(guard, {
    values: [values.desiredSalePrice],
    onAccept: (accepted) => void submit(undefined, accepted),
    // The typed part survives the trip to the currency setting.
    draftKept: true,
    onLeave: () =>
      savePartDraft({
        root: `/app/${cabinet.targetTenant!.slug}`,
        values,
        compatibility: compatRows,
      }),
  })
  const submit = async (
    event?: React.FormEvent,
    accepted?: SupportedCurrency | null,
  ) => {
    event?.preventDefault()
    if (pendingRef.current || mediaPending) return
    const parsed = validFormNumbers(values)
    if (
      Object.keys(
        partFieldErrors(values, {
          requireSource,
          locale,
          currency: guard.currency,
        }),
      ).length > 0
    ) {
      setShowErrors(true)
      setError(t('createInvalid'))
      return
    }
    const compatibilityProblem = rowsProblem(compatRows, locale)
    if (compatibilityProblem !== null) {
      setError(compatibilityProblem)
      return
    }
    setShowErrors(false)
    const condition = optional(values.condition)
    const notes = optional(values.notes)
    const oemCode = optional(values.oemCode)
    const partType = optional(values.partType)
    const request: CreatePartRequest = {
      sourceType: values.sourceType,
      ...(values.sourceType === 'car' ? { carId: values.sourceId.trim() } : {}),
      ...(values.sourceType === 'batch'
        ? { intakeId: values.sourceId.trim() }
        : {}),
      name: values.name.trim(),
      quantity: parsed.quantity,
      unit: PIECES_UNIT,
      photoKeys: [],
      ...(condition !== undefined ? { condition } : {}),
      ...(notes !== undefined ? { notes } : {}),
      ...(values.publicDescription.trim()
        ? { publicDescription: values.publicDescription }
        : {}),
      ...(oemCode !== undefined ? { oemCode } : {}),
      ...(partType !== undefined ? { partType } : {}),
      ...(values.categoryId != null ? { categoryId: values.categoryId } : {}),
      // No price without an accounting currency; the part itself still saves.
      ...(parsed.price !== undefined && !price.disabled
        ? { desiredSalePrice: parsed.price }
        : {}),
    }
    const pricing = price.hasPrice && !price.disabled
    pendingRef.current = true
    setPending(true)
    setError(null)
    try {
      if (
        guard.needsCheck(pricing) &&
        !(await guard.beforeSave(pricing, accepted))
      )
        return
      const scope = requireLatestMutation()
      if (request.sourceType === 'car')
        carMutation.requireLatestMutation({
          permission: 'cars.view',
          quota: false,
        })
      if (request.sourceType === 'batch')
        intakeMutation.requireLatestMutation({
          permission: 'intakes.view',
          quota: false,
        })
      if (request.sourceType === 'car') {
        const car = await carsApi.get(request.carId!, { signal: scope.signal })
        if (car.status === 'archived') {
          setError(t('archivedCarBlocked'))
          return
        }
      }
      const selected = mediaItems.filter(
        (item) => item.status === 'selected' && item.file,
      )
      let readyMedia = mediaItems
      if (selected.length > 0) {
        const selectedIds = new Set(selected.map((item) => item.id))
        setMediaItems((current) =>
          current.map((item) =>
            selectedIds.has(item.id) ? { ...item, status: 'uploading' } : item,
          ),
        )
        const uploads = await Promise.allSettled(
          selected.map(async (item) => ({
            item,
            uploaded: await mediaApi.upload(item.file!, 'parts', {
              signal: scope.signal,
            }),
          })),
        )
        const byId = new Map(
          uploads.map((result, index) => [selected[index]!.id, result]),
        )
        readyMedia = mediaItems.map((item) => {
          const result = byId.get(item.id)
          if (!result) return item
          if (result.status === 'rejected')
            return { ...item, status: 'upload-error' as const }
          return {
            ...item,
            status: 'uploaded' as const,
            storageKey: result.value.uploaded.storageKey,
            url: result.value.uploaded.url,
          }
        })
        setMediaItems(readyMedia)
        if (uploads.some((result) => result.status === 'rejected')) {
          setError(t('mediaPartialFailed'))
          return
        }
      }
      request.photoKeys = committedPhotoKeys(readyMedia)
      const compatibility = compatibilityInputs(compatRows)
      if (compatibility.length > 0) request.compatibilities = compatibility
      const created = await partsApi.create(request, { signal: scope.signal })
      const placement = values.placement
      let placementFailed = false
      if (canPlace && placement?.zoneId) {
        try {
          await inventoryApi.replacePartZones(
            created.id,
            [placement.zoneId],
            { signal: scope.signal },
            placement.shelfId || undefined,
            placement.sectionId || undefined,
          )
        } catch {
          placementFailed = true
        }
      }
      if (scope.signal.aborted) return
      guard.afterSave(pricing)
      toast?.show({
        tone: placementFailed ? 'danger' : 'ok',
        message: placementFailed ? tPlacement('saveFailed') : t('created'),
      })
      void navigate(
        cabinetPath(cabinet.targetTenant!.slug, 'parts', created.id),
        { replace: true },
      )
    } catch (failure) {
      setError(createFailureMessage(failure, locale))
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }
  // The footer says the single next thing to fix, in the order the form reads.
  const archivedMessage = t('archivedSource')
  const blocking = {
    ...partFieldErrors(values, {
      requireSource,
      locale,
      currency: guard.currency,
    }),
    ...(archivedSource ? { sourceId: archivedMessage } : {}),
  }
  const footerNote = mediaPending
    ? t('waitForPhotos')
    : (blocking.name ??
      blocking.quantity ??
      blocking.sourceId ??
      blocking.desiredSalePrice ??
      rowsProblem(compatRows, locale) ??
      t('photosLater'))
  const ready =
    Object.keys(blocking).length === 0 &&
    rowsProblem(compatRows, locale) === null

  return (
    <FormPage
      backTo={base}
      backLabel={t('backToParts')}
      busy={pending}
      footerNote={
        <div className="grid gap-2">
          {price.saveNotes}
          <p
            className={cn(
              'm-0 text-caption text-pretty',
              ready ? 'text-app-muted' : 'text-state-warn',
            )}
          >
            {footerNote}
          </p>
        </div>
      }
      actions={
        <div className="ml-auto flex items-center gap-2.5">
          <Button
            disabled={pending}
            onClick={() => void navigate(base)}
            type="button"
          >
            {tc('cancel')}
          </Button>
          <Button
            aria-busy={pending || mediaPending}
            disabled={pending || mediaPending}
            form={CREATE_PART_FORM}
            type="submit"
            variant="primary"
          >
            {t('createPart')}
          </Button>
        </div>
      }
      context={t('sheetEyebrow')}
      title={title}
    >
      <form
        className="grid gap-4"
        id={CREATE_PART_FORM}
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        <p className="rz-caption m-0 text-pretty">
          {t('requiredFields')} <span className="text-brand-text">*</span>.{' '}
          {t('restLater')}
        </p>
        <PartFields
          canViewCars={canViewCars}
          canViewIntakes={canViewIntakes}
          compatibility={{ rows: compatRows, setRows: setCompatRows }}
          errors={
            archivedSource ? { ...errors, sourceId: archivedMessage } : errors
          }
          price={price}
          setValues={setValues}
          sourceOptions={sourceOptions}
          values={values}
          variant="panel"
        />
        {canPlace ? (
          <SectionPanel
            title={
              <span className="flex items-baseline gap-2.5">
                <span
                  aria-hidden
                  className="text-brand-text font-mono text-micro"
                >
                  06
                </span>
                {tPlacement('title')}
              </span>
            }
            description={tPlacement('hint')}
            variant="panel"
          >
            <PartPlacementPicker
              value={values.placement ?? emptyPartPlacement}
              onChange={(placement) => setValues({ ...values, placement })}
              options={placementOptions}
            />
          </SectionPanel>
        ) : null}
        <PartMediaFields
          deferUploads
          items={mediaItems}
          requireLatestMutation={requireLatestMutation}
          setItems={setMediaItems}
          title={
            <span className="flex items-baseline gap-2.5">
              <span
                aria-hidden
                className="text-brand-text font-mono text-micro"
              >
                {canPlace ? '07' : '06'}
              </span>
              {t('photos')}
            </span>
          }
          variant="panel"
        />
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </form>
    </FormPage>
  )
}

const CREATE_PART_FORM = 'create-part-form'

function PartEdit({
  partId,
  canViewCars,
  canViewIntakes,
  requireLatestMutation,
}: {
  partId: string
  canViewCars: boolean
  canViewIntakes: boolean
  requireLatestMutation: ReturnType<
    typeof useLatestMutationGuard
  >['requireLatestMutation']
}) {
  const t = useT(partFormMessages)
  const td = useT(partDetailMessages)
  const tl = useT(lostResponseMessages)
  const tc = useT(commonMessages)
  const toast = useOptionalToast()
  const mountedRef = useRef(true)
  const { locale } = useLocale()
  const [values, setValues] = useState<PartFormValues | null>(null)
  const [publicDescriptionTouched, setPublicDescriptionTouched] =
    useState(false)
  const [detail, setDetail] = useState<PartDetail | null>(null)
  const priceRestriction = partEditingRestriction(detail?.status, locale)
  const [compatState, setCompatState] = useState<{
    partId: string
    data: PartCompatibilities | null
    error: boolean
  } | null>(null)
  const compat = compatState?.partId === partId ? compatState : null
  const [compatDraft, setCompatDraft] = useState<CompatibilityRow[] | null>(
    null,
  )
  const [compatConflict, setCompatConflict] = useState(false)
  const [compatAttempt, setCompatAttempt] = useState(0)
  const initialCompatibility = useMemo(
    () => editableCompatibility(compat?.data?.items ?? []),
    [compat?.data],
  )
  const compatRows =
    compatDraft ?? Array.from(initialCompatibility.values(), ({ row }) => row)
  const changedRows = compatRows.filter(
    (row) => initialCompatibility.get(row.key)?.row !== row,
  )
  const compatibilityChanged =
    changedRows.some(
      (row) => initialCompatibility.has(row.key) || !isBlankRow(row),
    ) ||
    Array.from(initialCompatibility.keys()).some((key) =>
      compatRows.every((row) => row.key !== key),
    )
  const readOnlyCompatibility =
    compat?.data?.items.filter((item) => !isEditableCompatibility(item)) ?? []
  const needsCompatibility =
    values?.sourceType.toLowerCase() === 'free' &&
    readOnlyCompatibility.length === 0
  const missingCompatibility =
    needsCompatibility &&
    compatibilityChanged &&
    compatRows.every(
      (row) =>
        initialCompatibility.get(row.key)?.row !== row && isBlankRow(row),
    )
  const retryCompatibility = () => {
    setCompatDraft(null)
    setCompatConflict(false)
    setCompatState(null)
    setError(null)
    setCompatAttempt((attempt) => attempt + 1)
  }
  const [mediaItems, setMediaItems] = useState<PartMediaItem[]>([])
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const pendingRef = useRef(false)
  const lastSavedPart = useRef<{
    payloadKey: string
    categoryId: number | null
  } | null>(null)
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  const mediaPending = mediaItems.some((item) => item.status !== 'uploaded')
  const guard = useFirstPriceGuard()
  const errors =
    showErrors && values
      ? partFieldErrors(values, {
          requireSource: false,
          locale,
          currency: guard.currency,
        })
      : {}
  const price = usePriceSlots(guard, {
    values: [values?.desiredSalePrice],
    onAccept: (accepted) => void save(undefined, accepted),
  })
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    void partsApi.compatibilities(partId, { signal: controller.signal }).then(
      (result) => {
        if (!controller.signal.aborted)
          setCompatState({ partId, data: result, error: false })
      },
      () => {
        if (!controller.signal.aborted)
          setCompatState({ partId, data: null, error: true })
      },
    )
    return () => controller.abort()
  }, [partId, compatAttempt])
  useEffect(() => {
    const controller = new AbortController()
    void partsApi.get(partId, { signal: controller.signal }).then(
      (part) => {
        if (controller.signal.aborted) return
        if (!part) {
          setError(translate(partFormMessages, locale, 'editLoadFailed'))
          return
        }
        setValues({
          sourceType: part.source,
          sourceId: part.carId ?? part.intakeId ?? '',
          name: part.name,
          quantity: String(part.quantityTotal),
          unit: PIECES_UNIT,
          condition: part.condition,
          notes: part.notes ?? '',
          publicDescription: part.publicDescription ?? '',
          oemCode: part.oemCode ?? '',
          partType: part.partType ?? '',
          categoryId: part.categoryId ?? null,
          desiredSalePrice:
            part.desiredSalePrice == null ? '' : String(part.desiredSalePrice),
        })
        setDetail(part)
        setMediaItems(
          (part.photos ?? []).map((photo, index) => ({
            id: `existing-media-${photo.id}`,
            name: translate(partFormMessages, locale, 'existingPhoto', {
              n: index + 1,
            }),
            status: 'uploaded',
            existing: true,
            storageKey: photo.storageKey,
            url: photo.url,
          })),
        )
        setError(null)
      },
      () => {
        if (!controller.signal.aborted)
          setError(translate(partFormMessages, locale, 'editLoadFailed'))
      },
    )
    return () => controller.abort()
    // The locale only words the messages; a language switch must not refetch
    // the part and throw away what is being edited.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partId])
  const save = async (
    event?: React.FormEvent,
    accepted?: SupportedCurrency | null,
  ) => {
    event?.preventDefault()
    if (!values || pendingRef.current || mediaPending || compatConflict) return
    const parsed = validFormNumbers(values)
    if (
      Object.keys(
        partFieldErrors(values, {
          requireSource: false,
          locale,
          currency: guard.currency,
        }),
      ).length > 0 ||
      missingCompatibility ||
      rowsProblem(changedRows, locale) !== null
    ) {
      setShowErrors(true)
      setStatus(null)
      setError(t('saveInvalid'))
      return
    }
    setShowErrors(false)
    pendingRef.current = true
    setPending(true)
    setStatus(null)
    setError(null)
    const pricing =
      price.hasPrice && !price.disabled && priceRestriction === null
    const categoryId = values.categoryId ?? null
    const payload: UpdatePartRequest = {
      name: values.name.trim(),
      oemCode: optional(values.oemCode) ?? null,
      condition: optional(values.condition) ?? null,
      notes: optional(values.notes) ?? null,
      ...(publicDescriptionTouched
        ? { publicDescription: values.publicDescription }
        : {}),
      quantity: parsed.quantity,
      partType: optional(values.partType) ?? null,
      unit: PIECES_UNIT,
      photoKeys: committedPhotoKeys(mediaItems),
      // Without an accounting currency the price is left as it is.
      desiredSalePrice:
        price.disabled || priceRestriction !== null
          ? { isSet: false }
          : { isSet: true, value: parsed.price ?? null },
    }
    const payloadKey = JSON.stringify([payload, categoryId])
    const finishSave = async (signal: AbortSignal) => {
      if (!mountedRef.current || signal.aborted) return
      requireLatestMutation({ quota: false })
      lastSavedPart.current = { payloadKey, categoryId }
      if (compat?.data && compatibilityChanged) {
        const version = compat.data.version
        const inputs = replacementCompatibilityInputs(
          compatRows,
          initialCompatibility,
        )
        try {
          await partsApi.replaceCompatibilities(partId, version, inputs, {
            signal,
          })
        } catch (failure) {
          if (!mountedRef.current || signal.aborted) return
          const problem = normalizeApiProblem(failure)
          const fresh =
            problem.kind === 'conflict' || isLostResponse(failure)
              ? await partsApi
                  .compatibilities(partId, { signal })
                  .catch(() => null)
              : null
          if (!mountedRef.current || signal.aborted) return
          if (!fresh || !matchesSavedCompatibility(fresh.items, inputs)) {
            setCompatConflict(
              problem.kind === 'conflict' ||
                (fresh !== null && fresh.version !== version),
            )
            setStatus(null)
            setError(
              t(
                problem.kind === 'validation'
                  ? 'compatSaveInvalid'
                  : 'compatSaveFailed',
              ),
            )
            return
          }
        }
      }
      if (!mountedRef.current || signal.aborted) return
      guard.afterSave(pricing)
      toast?.show({ tone: 'ok', message: t('saved') })
      void navigate(backTo, { replace: true })
    }
    try {
      if (
        guard.needsCheck(pricing) &&
        !(await guard.beforeSave(pricing, accepted))
      )
        return
      const scope = requireLatestMutation({ quota: false })
      const saved = lastSavedPart.current
      if (saved?.payloadKey !== payloadKey) {
        const previousCategoryId = saved
          ? saved.categoryId
          : (detail?.categoryId ?? null)
        await partsApi.update(
          partId,
          {
            ...payload,
            ...(categoryId !== previousCategoryId ? { categoryId } : {}),
          },
          { signal: scope.signal },
        )
      }
      if (scope.signal.aborted) return
      await finishSave(scope.signal)
    } catch (failure) {
      if (!mountedRef.current) return
      if (!isLostResponse(failure)) {
        const problem = normalizeApiProblem(failure)
        const fieldMessage = Object.values(problem.fieldErrors ?? {}).flat()[0]
        setError(
          fieldMessage ??
            (problem.status !== undefined && problem.status < 500
              ? problem.message
              : t('saveFailed')),
        )
        return
      }
      // The PATCH may have landed: read the part back first. Saving the same
      // values again is safe, and the form keeps them meanwhile.
      setStatus(tl('checking'))
      try {
        const scope = requireLatestMutation({ quota: false })
        const fresh = await partsApi.get(partId, { signal: scope.signal })
        if (!mountedRef.current || scope.signal.aborted) return
        const photoKeys = committedPhotoKeys(mediaItems)
        const storedPhotoKeys = (fresh.photos ?? []).map(
          (photo) => photo.storageKey,
        )
        const landed =
          fresh.name === values.name.trim() &&
          (fresh.oemCode ?? null) === (optional(values.oemCode) ?? null) &&
          fresh.quantityTotal === parsed.quantity &&
          (fresh.notes ?? null) ===
            (optional(values.notes) ?? detail?.notes ?? null) &&
          (!publicDescriptionTouched ||
            fresh.publicDescription ===
              (values.publicDescription.trim()
                ? values.publicDescription
                : '')) &&
          (fresh.condition ?? null) ===
            (optional(values.condition) ?? detail?.condition ?? null) &&
          (fresh.categoryId ?? null) === (values.categoryId ?? null) &&
          (fresh.partType ?? null) ===
            (optional(values.partType) ?? detail?.partType ?? null) &&
          storedPhotoKeys.length === photoKeys.length &&
          storedPhotoKeys.every((key, index) => key === photoKeys[index]) &&
          (price.disabled || fresh.desiredSalePrice === (parsed.price ?? null))
        if (landed) await finishSave(scope.signal)
        else {
          setStatus(null)
          setError(tl('notSaved'))
        }
      } catch {
        if (!mountedRef.current) return
        setStatus(null)
        setError(tl('checkFailed'))
      }
    } finally {
      pendingRef.current = false
      if (mountedRef.current) setPending(false)
    }
  }
  const navigate = useNavigate()
  const tenantSlug = useParams<{ tenant: string }>().tenant ?? ''
  const base = `/app/${tenantSlug}/parts`
  const backTo = `${base}/${partId}`
  const remove = async () => {
    if (deleting) return
    setDeleting(true)
    setDeleteError(null)
    try {
      const scope = requireLatestMutation({ quota: false })
      await partsApi.delete(partId, { signal: scope.signal })
      setConfirmingDelete(false)
      void navigate(base, { replace: true })
    } catch {
      setDeleteError(t('deleteFailed'))
    } finally {
      setDeleting(false)
    }
  }

  const editStep = (number: string, title: string) => (
    <span className="flex items-baseline gap-2.5">
      <span aria-hidden className="text-brand-text font-mono text-micro">
        {number}
      </span>
      {title}
    </span>
  )

  return (
    <FormPage
      backTo={backTo}
      backLabel={t('backToPart')}
      busy={pending || deleting}
      description={
        detail?.name ??
        (!error ? <Skeleton className="h-3 w-56 max-w-full" /> : undefined)
      }
      context={t('sheetEyebrow')}
      actions={
        <div className="flex w-full items-center justify-end gap-2.5">
          <Button
            disabled={pending || deleting}
            onClick={() => void navigate(backTo)}
            type="button"
          >
            {tc('cancel')}
          </Button>
          <Button
            aria-busy={pending || mediaPending}
            disabled={
              pending || mediaPending || values === null || compatConflict
            }
            form="part-edit"
            type="submit"
            variant="primary"
          >
            {t('saveChanges')}
          </Button>
        </div>
      }
      title={t('editTitle')}
    >
      <div className="grid gap-5">
        {status ? <Notice tone="info">{status}</Notice> : null}
        {error ? <Notice tone="danger">{error}</Notice> : null}

        {values ? (
          <form
            className="grid gap-4"
            id="part-edit"
            noValidate
            onSubmit={(event) => void save(event)}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2">
              <span className="text-app-muted text-caption">
                {t('available')}{' '}
                <span className="text-app-ink font-mono tabular-nums">
                  {detail?.quantityAvailable ?? 0}{' '}
                  {unitLabel(values.unit, locale)}
                </span>
              </span>
              <span className="text-app-muted text-caption">
                {t('reserved')}{' '}
                <span className="text-app-ink font-mono tabular-nums">
                  {detail?.quantityReserved ?? 0}{' '}
                  {unitLabel(values.unit, locale)}
                </span>
              </span>
              {detail?.qrCode ? (
                <span className="rz-code max-w-full">
                  <span className="text-app-dim">{t('qrCode')}</span>
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {detail.qrCode}
                  </span>
                </span>
              ) : null}
              <Button asChild size="sm" className="sm:ml-auto">
                <Link to={`/app/${tenantSlug}/stickers?part=${partId}`}>
                  <Printer aria-hidden />
                  {t('printSticker')}
                </Link>
              </Button>
            </div>
            <div className="grid gap-4">
              <SectionPanel
                aside={
                  <span className="text-app-dim text-body">
                    {t('notEditable')}
                  </span>
                }
                title={editStep('01', t('sourceStep'))}
                variant="panel"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="grid min-w-0 gap-1">
                    <span className="font-semibold break-words text-app-strong">
                      {detail?.carId && detail.carCode
                        ? t('fromCar', { code: detail.carCode })
                        : detail?.intakeId
                          ? t('fromIntake')
                          : sourceLabel(values.sourceType, locale)}
                    </span>
                    {detail?.carId && detail.carBrand ? (
                      <span className="text-app-muted text-body">
                        {detail.carBrand} {detail.carModel}
                      </span>
                    ) : null}
                  </div>
                  {detail?.carId && canViewCars ? (
                    <Button asChild>
                      <Link to={`/app/${tenantSlug}/cars/${detail.carId}`}>
                        {t('openCar')}
                        <ExternalLink aria-hidden />
                      </Link>
                    </Button>
                  ) : detail?.intakeId && canViewIntakes ? (
                    <Button asChild>
                      <Link
                        to={`/app/${tenantSlug}/intakes/${detail.intakeId}`}
                      >
                        {t('openIntake')}
                        <ExternalLink aria-hidden />
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </SectionPanel>

              <SectionPanel
                title={editStep('02', t('describeStep'))}
                variant="panel"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field error={errors.name} label={t('name')} required>
                    <TextInput
                      name="name"
                      onChange={(event) =>
                        setValues((current) =>
                          current
                            ? { ...current, name: event.target.value }
                            : current,
                        )
                      }
                      required
                      value={values.name}
                    />
                  </Field>
                  <PartCategoryPicker
                    name={values.name}
                    value={values.categoryId}
                    onChange={(categoryId) =>
                      setValues((current) =>
                        current ? { ...current, categoryId } : current,
                      )
                    }
                  />
                  <Field label={t('partType')}>
                    <TextInput
                      name="partType"
                      onChange={(event) =>
                        setValues((current) =>
                          current
                            ? { ...current, partType: event.target.value }
                            : current,
                        )
                      }
                      value={values.partType}
                    />
                  </Field>
                  <Field hint={t('oemHint')} label={t('oem')}>
                    <TextInput
                      className="font-mono"
                      maxLength={100}
                      name="oemCode"
                      onChange={(event) =>
                        setValues((current) =>
                          current
                            ? { ...current, oemCode: event.target.value }
                            : current,
                        )
                      }
                      value={values.oemCode}
                    />
                  </Field>
                  <Field label={t('notes')}>
                    <TextArea
                      className="resize-none"
                      name="notes"
                      onChange={(event) =>
                        setValues((current) =>
                          current
                            ? { ...current, notes: event.target.value }
                            : current,
                        )
                      }
                      rows={2}
                      value={values.notes}
                    />
                  </Field>
                  <Field
                    className="sm:col-span-2"
                    hint={t('publicDescriptionHint')}
                    label={t('publicDescription')}
                  >
                    <TextArea
                      name="publicDescription"
                      onChange={(event) => {
                        setPublicDescriptionTouched(true)
                        setValues((current) =>
                          current
                            ? {
                                ...current,
                                publicDescription: event.target.value,
                              }
                            : current,
                        )
                      }}
                      rows={3}
                      value={values.publicDescription}
                    />
                  </Field>
                </div>
              </SectionPanel>

              <SectionPanel
                title={editStep('03', t('conditionStep'))}
                variant="panel"
              >
                <div className="grid gap-4">
                  <p className="text-app-muted text-body">
                    {t('conditionDescription')}
                  </p>
                  <div
                    aria-label={t('conditionStep')}
                    className="grid gap-2 sm:grid-cols-3"
                    role="radiogroup"
                  >
                    {partConditions(locale).map((option) => (
                      <ConditionTile
                        key={option.value}
                        label={option.label}
                        onPick={() =>
                          setValues((current) =>
                            current
                              ? { ...current, condition: option.value }
                              : current,
                          )
                        }
                        picked={values.condition === option.value}
                        value={option.value}
                      />
                    ))}
                  </div>
                  <p className="rz-caption m-0 text-pretty">
                    {t('conditionVisible')}
                  </p>
                </div>
              </SectionPanel>

              <SectionPanel
                description={t('quantityDescription')}
                title={editStep('04', t('quantityStep'))}
                variant="panel"
              >
                <div className="grid gap-3">
                  <div className="grid items-start gap-3 sm:grid-cols-3">
                    <Field
                      error={errors.quantity}
                      label={t('quantity')}
                      required
                    >
                      <QuantityStepper
                        label={t('quantityInStock')}
                        min={0}
                        onChange={(next) =>
                          setValues((current) =>
                            current
                              ? { ...current, quantity: String(next) }
                              : current,
                          )
                        }
                        value={Number(values.quantity) || 0}
                      />
                    </Field>
                    <Field hint={t('unitHint')} label={t('unit')}>
                      <TextInput
                        name="unit"
                        readOnly
                        value={unitLabel(values.unit, locale)}
                      />
                    </Field>
                    <Field
                      error={errors.desiredSalePrice}
                      hint={priceRestriction ?? price.hint}
                      label={t('desiredPrice')}
                    >
                      <MoneyInput
                        currency={price.currency}
                        disabled={price.disabled || priceRestriction !== null}
                        inputMode="decimal"
                        name="desiredSalePrice"
                        onChange={(event) =>
                          setValues((current) =>
                            current
                              ? {
                                  ...current,
                                  desiredSalePrice: event.target.value,
                                }
                              : current,
                          )
                        }
                        value={values.desiredSalePrice}
                      />
                    </Field>
                  </div>
                  {price.note}
                  {price.saveNotes}
                </div>
              </SectionPanel>

              <SectionPanel
                description={
                  missingCompatibility
                    ? undefined
                    : t(
                        needsCompatibility
                          ? 'compatRequired'
                          : 'compatDescription',
                      )
                }
                title={editStep('05', t('compatStep'))}
                variant="panel"
              >
                {compat?.error ? (
                  <Notice
                    tone="danger"
                    action={
                      <Button size="sm" onClick={retryCompatibility}>
                        {t('retry')}
                      </Button>
                    }
                  >
                    {t('compatLoadFailed')}
                  </Notice>
                ) : compat === null ? (
                  <p className="text-app-muted text-body">
                    {td('loadingShort')}
                  </p>
                ) : (
                  <div className="grid gap-3">
                    {readOnlyCompatibility.map((item) => (
                      <div
                        className="rz-inset flex items-center gap-3"
                        key={item.id}
                      >
                        <Lock
                          aria-hidden
                          className="text-app-muted size-4 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="m-0 font-semibold text-app-strong">
                            {item.makeName ?? item.equipmentTypeName}
                            {item.modelName ? ` ${item.modelName}` : ''}
                            {item.generationName
                              ? ` · ${item.generationName}`
                              : ''}
                            {item.yearFrom != null || item.yearTo != null
                              ? ` · ${yearSpan(item.yearFrom, item.yearTo, td)}`
                              : ''}
                          </p>
                          <p className="rz-caption mt-0.5 mb-0">
                            {isDonorCompatibility(item)
                              ? t('compatFromSourceLocked')
                              : t('compatReadOnlyRow')}
                          </p>
                        </div>
                      </div>
                    ))}
                    <CompatibilityRows
                      rows={compatRows}
                      setRows={setCompatDraft}
                      precedingRows={readOnlyCompatibility.length}
                      shouldValidate={(row) =>
                        initialCompatibility.get(row.key)?.row !== row
                      }
                      disabled={pending || deleting || compatConflict}
                    />
                    {missingCompatibility && (
                      <Notice tone="danger">{t('compatRequired')}</Notice>
                    )}
                    {compatConflict && (
                      <Notice
                        tone="warn"
                        action={
                          <Button size="sm" onClick={retryCompatibility}>
                            {t('reloadCompatibility')}
                          </Button>
                        }
                      >
                        {t('compatConflict')}
                      </Notice>
                    )}
                  </div>
                )}
              </SectionPanel>

              <PartMediaFields
                description={t('photosUploadNow')}
                title={editStep('06', t('photos'))}
                items={mediaItems}
                requireLatestMutation={requireLatestMutation}
                setItems={setMediaItems}
                variant="panel"
              />
            </div>

            <PanelFooter
              leading={
                detail && detail.quantityReserved > 0
                  ? t('deleteBlocked')
                  : t('deleteAllowed')
              }
            >
              <Button
                disabled={pending || deleting}
                onClick={() => setConfirmingDelete(true)}
                type="button"
                variant="danger"
              >
                <Trash2 aria-hidden />
                {t('deletePart')}
              </Button>
            </PanelFooter>
          </form>
        ) : !error ? (
          <div aria-busy="true">
            <p className="sr-only" role="status">
              {td('loading')}
            </p>
            <PartFormSkeleton edit footer={false} />
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        confirmLabel={tc('delete')}
        consequence={t('deleteConsequence')}
        destructive
        error={deleteError}
        onConfirm={() => void remove()}
        onOpenChange={setConfirmingDelete}
        open={confirmingDelete}
        pending={deleting}
        title={t('deleteTitle')}
      />
    </FormPage>
  )
}
