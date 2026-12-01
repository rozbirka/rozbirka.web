import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { Link2, PackagePlus, RefreshCw } from 'lucide-react'
import { Link } from 'react-router'
import { normalizeApiProblem } from '@/api/errors'
import {
  olxLiveApi,
  type OlxAdvert,
  type OlxImportAdvert,
  type OlxImportJob,
} from '@/api/olx-live'
import {
  Amount,
  BulkBar,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  DateValue,
  EmptyState,
  ErrorState,
  Notice,
  PanelFooter,
  RecordIdentity,
  SkeletonRows,
  StatusPill,
  SearchInput,
  Segmented,
  Sheet,
  Toolbar,
} from '@/components/app'
import { PartSearchPicker } from '@/components/parts/PartSearchPicker'
import { useFormat, useT } from '@/i18n'
import { useCabinet } from '../CabinetContext'
import { RedesignTitle } from '../redesign-shell'
import { tenantRequestScope } from '../tenant-request-scope'
import { olxAdvertLinkError } from './olx-advert-link-error'
import { filterOlxAdverts } from './olx-advert-search'
import {
  olxAdvertStatusKey,
  olxAdvertTone,
  olxLiveMessages,
} from './olx-live-messages'
import { olxPublicationMessages } from './olx-publication-messages'
import { OlxImportBatchForm, OlxImportPartForm } from './OlxImportPartForm'
import { olxImportMessages } from './olx-import-messages'
import { olxReconciliationMessages } from './olx-reconciliation-messages'
import {
  readOlxAdvertCollection,
  useOlxAdvertSearch,
} from './use-olx-advert-collection'

const filters = ['all', 'unlinked', 'linked'] as const
type Filter = (typeof filters)[number]
type Action = 'link' | 'complete'
type Message = keyof typeof olxReconciliationMessages.uk
type DialogError =
  | { reconciliation: Message }
  | { publication: keyof typeof olxPublicationMessages.uk }
const desktopLayout = '(min-width: 64rem)'
const maxImportAdverts = 100

function canImportAdvert(advert: OlxAdvert) {
  return (
    !advert.linkedPart &&
    (advert.status === 'active' ||
      advert.status === 'unpaid' ||
      advert.status === 'limited')
  )
}

function canSelectAdvert(advert: OlxAdvert) {
  return !advert.linkedPart && advert.status !== 'deleted'
}

function subscribeToLayout(change: () => void) {
  const media = window.matchMedia?.(desktopLayout)
  media?.addEventListener('change', change)
  return () => media?.removeEventListener('change', change)
}

function usesDesktopLayout() {
  return window.matchMedia?.(desktopLayout).matches ?? true
}

export function OlxReconciliationPanel({
  accountId,
  initialCompletedAt,
  canManage,
  canReadParts,
  canImport,
  onImportStarted,
  importQueueHref,
  partsHref,
  canWrite,
  tabs,
  showHeader = true,
  onCompleted,
}: {
  accountId: string
  initialCompletedAt: string | null
  canManage: boolean
  canReadParts: boolean
  canImport: boolean
  onImportStarted: (job: OlxImportJob) => void
  importQueueHref?: string
  partsHref: string
  canWrite: boolean
  tabs: ReactNode
  showHeader?: boolean
  onCompleted?: (completedAt: string) => void
}) {
  const t = useT(olxReconciliationMessages)
  const tl = useT(olxLiveMessages)
  const tp = useT(olxPublicationMessages)
  const ti = useT(olxImportMessages)
  const { number } = useFormat()
  const { targetTenant } = useCabinet()
  const tenantSignal = tenantRequestScope.signal
  const desktop = useSyncExternalStore(
    subscribeToLayout,
    usesDesktopLayout,
    () => true,
  )
  const [request, setRequest] = useState({
    page: 1,
    all: false,
    refresh: false,
  })
  const [result, setResult] = useState<{
    accountId: string
    tenantSignal: AbortSignal
    request: typeof request
    items: OlxAdvert[]
    hasMore: boolean
    failed: boolean
  } | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const advertSearch = useOlxAdvertSearch(search, accountId)
  const [advertId, setAdvertId] = useState<string | null>(null)
  const [partQuery, setPartQuery] = useState('')
  const [part, setPart] = useState<{ id: string; name: string } | null>(null)
  const [confirm, setConfirm] = useState<Action | null>(null)
  const [error, setError] = useState<DialogError | null>(null)
  const [busy, setBusy] = useState(false)
  const [importing, setImporting] = useState(false)
  const [imported, setImported] = useState<OlxImportAdvert | null>(null)
  const [pickedAdverts, setPickedAdverts] = useState<ReadonlySet<string>>(
    () => new Set(),
  )
  const [batchAdverts, setBatchAdverts] = useState<OlxAdvert[] | null>(null)
  const [linkedNotice, setLinkedNotice] = useState(false)
  const [reviewed, setReviewed] = useState<ReadonlySet<string>>(() => new Set())
  const [completedAt, setCompletedAt] = useState(initialCompletedAt)
  const mutation = useRef<AbortController | null>(null)
  const listStart = useRef<HTMLDivElement>(null)
  const partPanel = useRef<HTMLDivElement>(null)
  const completedNotice = useRef<HTMLDivElement>(null)
  const dialogTrigger = useRef<HTMLButtonElement | null>(null)
  const advertTrigger = useRef<HTMLButtonElement | null>(null)
  const browseResult =
    result?.accountId === accountId && result.tenantSignal === tenantSignal
      ? result
      : null
  const browseLoaded = browseResult?.request === request
  const browseItems = browseResult?.items ?? []
  const loaded = advertSearch.active
    ? advertSearch.current !== undefined
    : browseLoaded
  const failed = advertSearch.active
    ? advertSearch.current === null
    : browseResult?.failed === true
  const items = advertSearch.active
    ? (advertSearch.current?.adverts ?? [])
    : browseItems
  const fillMissingFields = filter === 'linked'
  const canQueueAdvert = fillMissingFields
    ? (item: OlxAdvert) =>
        Boolean(item.linkedPart?.partId) && item.status !== 'deleted'
    : canImportAdvert
  const importSelection = items.filter(
    (item) => pickedAdverts.has(item.id) && canQueueAdvert(item),
  )
  const importSelectionIds = new Set(importSelection.map(({ id }) => id))
  const importLimitExceeded = importSelection.length > maxImportAdverts
  const selected = items.find(
    (item) => item.id === advertId && canSelectAdvert(item),
  )
  const canLink = canReadParts && canWrite
  const visible = filterOlxAdverts(items, search).filter(
    (item) =>
      filter === 'all' || (filter === 'linked') === Boolean(item.linkedPart),
  )

  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, tenantSignal])
    void readOlxAdvertCollection(request, accountId, false, signal).then(
      (page) => {
        if (signal.aborted) return
        setResult((previous) => {
          const adverts = new Map(
            (request.page > 1 &&
            previous?.accountId === accountId &&
            previous.tenantSignal === tenantSignal
              ? previous.items
              : []
            ).map((item) => [item.id, item]),
          )
          for (const advert of page.adverts) adverts.set(advert.id, advert)
          return {
            accountId,
            tenantSignal,
            request,
            items: [...adverts.values()],
            hasMore: page.hasMore,
            failed: false,
          }
        })
      },
      () => {
        if (!signal.aborted)
          setResult((previous) => ({
            accountId,
            tenantSignal,
            request,
            items:
              previous?.accountId === accountId &&
              previous.tenantSignal === tenantSignal
                ? previous.items
                : [],
            hasMore:
              previous?.accountId === accountId &&
              previous.tenantSignal === tenantSignal &&
              previous.hasMore,
            failed: true,
          }))
      },
    )
    return () => controller.abort()
  }, [request, accountId, tenantSignal])

  useEffect(() => () => mutation.current?.abort(), [])

  useEffect(() => {
    if (advertId && desktop) partPanel.current?.focus()
  }, [advertId, desktop])

  function chooseAdvert(id: string | null) {
    setAdvertId(id)
    setPart(null)
    setPartQuery('')
    setImporting(false)
    setImported(null)
    setLinkedNotice(false)
  }

  function refresh(page: number, all = false, forceRefresh = false) {
    if (page === 1) chooseAdvert(null)
    setRequest({ page, all, refresh: forceRefresh })
  }

  function refreshResults(page: number, all = false) {
    if (advertSearch.active) {
      chooseAdvert(null)
      advertSearch.retry(true)
    } else refresh(page, all, true)
  }

  function markReviewed(id: string) {
    setReviewed((current) =>
      current.has(id) ? current : new Set(current).add(id),
    )
  }

  function recordLink(
    advert: OlxAdvert,
    matched: { id: string; name: string | null },
    showNotice = true,
  ) {
    setResult((current) =>
      current?.accountId === accountId && current.tenantSignal === tenantSignal
        ? {
            ...current,
            items: current.items.map((item) =>
              item.id === advert.id
                ? {
                    ...item,
                    linkedPart: { partId: matched.id, partName: matched.name },
                  }
                : item,
            ),
          }
        : current,
    )
    markReviewed(advert.id)
    chooseAdvert(null)
    setLinkedNotice(showNotice)
    if (advertSearch.active) advertSearch.retry()
  }

  async function submit() {
    if (mutation.current || !confirm) return
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, tenantSignal])
    mutation.current = controller
    setBusy(true)
    setError(null)
    try {
      if (confirm === 'complete' && canManage) {
        const result = await olxLiveApi.completeReconciliation(accountId, {
          signal,
        })
        if (signal.aborted) return
        setCompletedAt(result.completedAt)
        onCompleted?.(result.completedAt)
      } else if (confirm === 'link' && canLink && selected && part) {
        const publication = await olxLiveApi.publication(part.id, { signal })
        if (signal.aborted) return
        if (!publication.canLinkExisting && !publication.canWrite) {
          setError({ reconciliation: 'writeRequired' })
          return
        }
        if (
          !publication.canLinkExisting &&
          (publication.advertId ||
            !['draft', 'rejected'].includes(publication.state))
        ) {
          setError({ reconciliation: 'selectAnother' })
          return
        }
        try {
          await olxLiveApi.link(
            part.id,
            selected.id,
            publication.revision ?? null,
            {
              signal,
              expectedAccountId: accountId,
            },
          )
        } catch (problem) {
          if (signal.aborted) return
          const { kind } = normalizeApiProblem(problem)
          if (kind !== 'network' && kind !== 'timeout') throw problem
          const recovered = await olxLiveApi.publication(part.id, { signal })
          if (recovered.advertId !== selected.id) throw problem
        }
        if (signal.aborted) return
        recordLink(selected, part)
      }
      setConfirm(null)
    } catch (problem) {
      if (signal.aborted) return
      const code = normalizeApiProblem(problem).code
      if (confirm === 'link')
        setError({ publication: olxAdvertLinkError(problem) })
      else
        setError({
          reconciliation:
            code === 'OLX_CONNECTION_CHANGED' ||
            code === 'OLX_RECONNECT_REQUIRED'
              ? 'accountChanged'
              : 'completeError',
        })
    } finally {
      mutation.current = null
      if (!signal.aborted) setBusy(false)
    }
  }

  const linked = browseItems.filter((item) => item.linkedPart).length
  const accountTotalKnown =
    browseLoaded && !browseResult.failed && !browseResult.hasMore
  const progress = accountTotalKnown
    ? t('accountCount', {
        reviewed:
          number(browseItems.filter((item) => reviewed.has(item.id)).length) ??
          '',
        total: number(browseItems.length) ?? '',
        linked: number(linked) ?? '',
      })
    : t('count', {
        loaded: number(browseItems.length) ?? '',
        linked: number(linked) ?? '',
      })
  const selectedLabel = selected
    ? t('advert', { id: selected.id, title: selected.title })
    : null
  const canImportSelected = canImport && !!selected && canImportAdvert(selected)
  const importAction = canImportSelected && !importing && (
    <Button
      variant={canLink ? 'ghost' : 'primary'}
      disabled={busy || !loaded || failed}
      onClick={() => setImporting(true)}
    >
      <PackagePlus aria-hidden /> {ti('create')}
    </Button>
  )
  const importForm =
    selected && canImportSelected && importing ? (
      <OlxImportPartForm
        key={selected.id}
        accountId={accountId}
        advert={selected}
        accountingCurrency={targetTenant?.accountingCurrency ?? null}
        onBack={() => setImporting(false)}
        onPendingChange={setBusy}
        onImported={(result) => {
          recordLink(
            selected,
            { id: result.partId, name: result.created ? selected.title : null },
            false,
          )
          setImported(result)
          if (desktop) listStart.current?.focus()
        }}
      />
    ) : null
  const partPanelTitle =
    importForm || (canImportSelected && !canLink)
      ? ti('title')
      : t('matchingPart')
  const pairingHint =
    canLink && (canImportSelected ? ti('pairingHint') : t('skipHint'))
  const pickPart =
    selected && canLink ? (
      <PartSearchPicker
        key={selected.id}
        value={part}
        query={partQuery}
        onQueryChange={setPartQuery}
        onSelect={setPart}
        onClear={() => setPart(null)}
        currency={targetTenant?.accountingCurrency ?? null}
        disabled={busy}
        includeUnavailable
        disableOlxSubmissions
        inline
      />
    ) : null
  const pairActions = selected &&
    (canLink || canImportSelected) &&
    !importForm && (
      <>
        <Button
          variant="quiet"
          disabled={busy}
          onClick={() => {
            markReviewed(selected.id)
            const next = visible
              .slice(visible.indexOf(selected) + 1)
              .find(canLink ? canSelectAdvert : canImportAdvert)
            chooseAdvert(next?.id ?? null)
            if (desktop && !next) listStart.current?.focus()
          }}
        >
          {t('skip')}
        </Button>
        {importAction}
        {canLink && (
          <Button
            variant="primary"
            disabled={!part || busy || !loaded || failed}
            onClick={(event) => {
              dialogTrigger.current = event.currentTarget
              setError(null)
              setConfirm('link')
            }}
          >
            <Link2 aria-hidden /> {t('link')}
          </Button>
        )}
      </>
    )

  return (
    <div className="grid min-w-0 gap-3.5">
      {showHeader && (
        <RedesignTitle
          title="OLX"
          aside={
            browseResult && (
              <span className="rz-caption" role="status">
                {progress}
              </span>
            )
          }
        />
      )}
      {tabs}
      {completedAt ? (
        <div ref={completedNotice} tabIndex={-1}>
          <Notice tone="ok">
            <span>{t('completed')}</span> <DateValue value={completedAt} />
          </Notice>
        </div>
      ) : (
        <Notice
          action={
            canManage ? (
              <div className="self-start max-sm:basis-full max-sm:pl-6">
                <Button
                  size="sm"
                  disabled={busy || !browseLoaded || browseResult.failed}
                  onClick={(event) => {
                    dialogTrigger.current = event.currentTarget
                    setError(null)
                    setConfirm('complete')
                  }}
                >
                  {t('complete')}
                </Button>
              </div>
            ) : undefined
          }
          block
        >
          <p className="m-0 font-semibold">{t('title')}</p>
          <p className="m-0 mt-1 max-w-[96ch] text-pretty">{t('intro')}</p>
          {!canManage && (
            <p className="rz-caption m-0 mt-2">{t('manageRequired')}</p>
          )}
        </Notice>
      )}
      {!canLink && (
        <Notice>
          {t(canReadParts ? 'writeRequired' : 'viewPartsRequired')}
        </Notice>
      )}
      {linkedNotice && <Notice tone="ok">{t('linkSuccess')}</Notice>}
      {imported && (
        <Notice
          tone="ok"
          action={
            <Button asChild size="sm">
              <Link to={`${partsHref}/${encodeURIComponent(imported.partId)}`}>
                {ti('openPart')}
              </Link>
            </Button>
          }
        >
          {ti(imported.created ? 'success' : 'existing')}
        </Notice>
      )}

      <div ref={listStart} tabIndex={-1}>
        {canImport && importSelection.length > 0 ? (
          <BulkBar
            count={importSelection.length}
            noun={ti('advertsNoun')}
            onClear={() => setPickedAdverts(new Set())}
            onSelectPage={() =>
              setPickedAdverts(
                new Set([
                  ...importSelectionIds,
                  ...visible.filter(canQueueAdvert).map(({ id }) => id),
                ]),
              )
            }
            pageCount={visible.filter(canQueueAdvert).length}
            busy={busy ? ti('processing') : undefined}
            actions={[
              {
                key: 'import',
                label: ti(fillMissingFields ? 'completeImport' : 'batchAction'),
                unavailable: importLimitExceeded
                  ? ti('batchExceeded', { limit: maxImportAdverts })
                  : undefined,
                onRun: () => {
                  if (busy || !loaded || failed) return
                  chooseAdvert(null)
                  setBatchAdverts(importSelection)
                },
              },
            ]}
          />
        ) : (
          <Toolbar>
            <SearchInput
              aria-label={t('search')}
              className="w-full sm:max-w-80"
              placeholder={t('search')}
              value={search}
              disabled={busy}
              onChange={(event) => {
                setSearch(event.currentTarget.value)
                chooseAdvert(null)
              }}
            />
            <Segmented
              as="toggle"
              name="olx-link-filter"
              label={t('linkColumn')}
              options={filters.map((value) => ({
                value,
                label: t(value),
                disabled: busy,
              }))}
              value={filter}
              onChange={(value) => {
                setFilter(value)
                setPickedAdverts(new Set())
                chooseAdvert(null)
              }}
            />
            {importQueueHref && (
              <Button asChild size="sm">
                <Link to={importQueueHref}>{ti('queueLink')}</Link>
              </Button>
            )}
          </Toolbar>
        )}
      </div>
      {canImport && importLimitExceeded && (
        <Notice tone="warn">
          {ti('batchExceeded', { limit: maxImportAdverts })}
        </Notice>
      )}
      {batchAdverts && canImport && (
        <Sheet
          open
          title={ti(fillMissingFields ? 'completeImport' : 'batchTitle')}
          pending={busy}
          onOpenChange={(open) => {
            if (!open && !busy) setBatchAdverts(null)
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            listStart.current?.focus()
          }}
        >
          <OlxImportBatchForm
            accountId={accountId}
            adverts={batchAdverts}
            fillMissingFields={fillMissingFields}
            accountingCurrency={targetTenant?.accountingCurrency ?? null}
            onBack={() => setBatchAdverts(null)}
            onPendingChange={setBusy}
            onStarted={(job) => {
              setBatchAdverts(null)
              setPickedAdverts(new Set())
              onImportStarted(job)
            }}
          />
        </Sheet>
      )}

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,23.75rem)]">
        <Card
          title={
            <>
              {t('advertsTitle')}{' '}
              <span className="rz-caption font-normal">
                {!advertSearch.active && accountTotalKnown
                  ? t('accountUnlinked', {
                      count: number(items.length - linked) ?? '',
                    })
                  : items.length > 0
                    ? number(items.length)
                    : null}
              </span>
            </>
          }
          aside={
            !showHeader && browseResult ? (
              <span className="rz-caption" role="status">
                {progress}
              </span>
            ) : undefined
          }
          bodyClassName="p-0"
        >
          {visible.length > 0 && (
            <DataTable
              caption={t('advertsTitle')}
              columns={[
                {
                  key: 'advert',
                  label: t('advertColumn'),
                  variant: 'primary',
                  cell: (item) => {
                    const identity = (
                      <RecordIdentity
                        title={item.title}
                        subtitle={
                          <span className="flex flex-wrap items-baseline gap-x-1.5">
                            <span className="font-mono">№ {item.id}</span>
                            {item.price != null && (
                              <Amount
                                value={item.price}
                                currency={item.currency ?? null}
                              />
                            )}
                          </span>
                        }
                      />
                    )
                    return !(
                      (canLink && canSelectAdvert(item)) ||
                      (canImport && canImportAdvert(item))
                    ) ? (
                      identity
                    ) : (
                      <button
                        aria-pressed={selected?.id === item.id}
                        aria-haspopup={desktop ? undefined : 'dialog'}
                        className="hover:text-app-accent w-full min-w-0 py-2 text-left"
                        disabled={busy || !loaded || failed}
                        onClick={(event) => {
                          advertTrigger.current = event.currentTarget
                          chooseAdvert(item.id)
                        }}
                        type="button"
                      >
                        {identity}
                      </button>
                    )
                  },
                },
                {
                  key: 'status',
                  label: t('statusColumn'),
                  cell: (item) => (
                    <StatusPill tone={olxAdvertTone(item.status)}>
                      {tl(olxAdvertStatusKey(item.status))}
                    </StatusPill>
                  ),
                },
                {
                  key: 'link',
                  label: t('linkColumn'),
                  cell: (item) => (
                    <div className="grid gap-0.5 py-2">
                      <div>
                        <StatusPill tone={item.linkedPart ? 'ok' : 'neutral'}>
                          {t(item.linkedPart ? 'linkedStatus' : 'unlinked')}
                        </StatusPill>
                      </div>
                      {item.linkedPart?.partName && (
                        <span className="rz-caption break-words">
                          {item.linkedPart.partName}
                        </span>
                      )}
                    </div>
                  ),
                },
              ]}
              rows={visible}
              rowKey={(item) => item.id}
              {...(canImport
                ? {
                    selection: {
                      selected: importSelectionIds,
                      onChange: setPickedAdverts,
                      rowLabel: (item: OlxAdvert) =>
                        ti('pickAdvert', { title: item.title, id: item.id }),
                      unavailable: (item: OlxAdvert) =>
                        busy || !loaded || failed || !canQueueAdvert(item)
                          ? ti(
                              fillMissingFields
                                ? 'linkRequired'
                                : 'unavailableSelection',
                            )
                          : undefined,
                    },
                  }
                : {})}
              activeKey={selected?.id ?? null}
              rowClassName={(item) =>
                item.linkedPart ? 'opacity-70' : undefined
              }
              embedded
            />
          )}
          {!loaded ? (
            <div className="rz-card__body">
              <SkeletonRows rows={3} label={tl('loading')} />
            </div>
          ) : failed ? (
            <ErrorState
              title={t('loadError')}
              description={t('loadHint')}
              onRetry={() => refreshResults(request.page, request.all)}
            />
          ) : visible.length === 0 ? (
            <EmptyState
              title={
                advertSearch.exactId && items.length === 0
                  ? tp('linkAdvertUnavailable')
                  : t(
                      !advertSearch.active &&
                        accountTotalKnown &&
                        items.length === 0
                        ? 'empty'
                        : advertSearch.active || accountTotalKnown
                          ? 'noMatchesAll'
                          : 'noMatches',
                    )
              }
            />
          ) : null}
          {(browseResult !== null || advertSearch.active) && (
            <PanelFooter
              leading={
                !advertSearch.active && browseResult?.hasMore
                  ? t('searchScope')
                  : undefined
              }
            >
              <Button
                disabled={!loaded || busy}
                size="sm"
                onClick={() =>
                  refreshResults(1, request.all || accountTotalKnown)
                }
              >
                <RefreshCw aria-hidden /> {tl('refresh')}
              </Button>
              {!advertSearch.active &&
                browseResult?.hasMore &&
                !browseResult.failed && (
                  <>
                    <Button
                      disabled={!loaded || busy}
                      size="sm"
                      onClick={() => refresh(request.page + 1)}
                    >
                      {t('loadMore')}
                    </Button>
                    <Button
                      disabled={!loaded || busy}
                      size="sm"
                      onClick={() => refresh(1, true)}
                    >
                      {tl('advertLoadAll')}
                    </Button>
                  </>
                )}
            </PanelFooter>
          )}
        </Card>
        {desktop ? (
          <div className="grid min-w-0 gap-3.5" ref={partPanel} tabIndex={-1}>
            <Card
              title={
                <span className="grid gap-1">
                  {partPanelTitle}
                  {selectedLabel && !importForm && (
                    <span className="rz-caption font-normal">
                      {selectedLabel}
                    </span>
                  )}
                </span>
              }
              bodyClassName={importForm ? '' : pickPart ? 'p-0' : 'rz-muted'}
            >
              {importForm ?? pickPart ?? (!selected && t('chooseFirst'))}
            </Card>
            {pairActions && (
              <div className="rz-card">
                <div className="rz-card__body grid gap-3">
                  {pairingHint && (
                    <p className="rz-caption m-0">{pairingHint}</p>
                  )}
                  <div className="flex flex-wrap gap-2">{pairActions}</div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <Sheet
            open={pickPart !== null || canImportSelected}
            title={partPanelTitle}
            description={importForm ? undefined : selectedLabel}
            bodyClassName={importForm ? '' : 'px-0 pt-1'}
            footer={pairActions}
            pending={busy}
            onOpenChange={(open) => {
              if (!open && confirm === null) chooseAdvert(null)
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              const trigger = advertTrigger.current
              ;(trigger?.isConnected ? trigger : listStart.current)?.focus()
            }}
          >
            {importForm ?? pickPart}
            {!importForm && pairingHint && (
              <p className="rz-caption mx-4 my-0">{pairingHint}</p>
            )}
          </Sheet>
        )}
      </div>
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null)
        }}
        title={t(confirm === 'complete' ? 'completeTitle' : 'linkTitle')}
        consequence={
          confirm === 'complete'
            ? t('consequence')
            : selected && part
              ? t('pair', {
                  advert: t('advert', {
                    id: selected.id,
                    title: selected.title,
                  }),
                  part: part.name,
                })
              : ''
        }
        effects={
          confirm === 'complete'
            ? accountTotalKnown
              ? [progress]
              : [t('moreToReview')]
            : [t('linkContent'), t('keepContact'), t('keepInactive')]
        }
        confirmLabel={t(confirm === 'complete' ? 'complete' : 'link')}
        destructive={false}
        pending={busy}
        error={
          error
            ? 'publication' in error
              ? tp(error.publication)
              : t(error.reconciliation)
            : null
        }
        onConfirm={() => void submit()}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (dialogTrigger.current?.isConnected) dialogTrigger.current.focus()
          else if (linkedNotice) listStart.current?.focus()
          else if (completedAt) completedNotice.current?.focus()
        }}
      />
    </div>
  )
}
