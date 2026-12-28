import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Pencil } from 'lucide-react'
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router'
import { normalizeApiProblem } from '@/api/errors'
import {
  olxLiveApi,
  type OlxPublicationJob,
  type RetryOlxPublicationJob,
} from '@/api/olx-live'
import {
  ActionMenu,
  Button,
  ConfirmDialog,
  ErrorState,
  EmptyState,
  Notice,
  SkeletonRows,
  StatusPill,
  useOptionalToast,
} from '@/components/app'
import { commonMessages, useT } from '@/i18n'
import { Kpi } from '../redesign-kpi'
import { tenantRequestScope } from '../tenant-request-scope'
import { OlxBatchResults, type OlxBatchResult } from './OlxBatchSheet'
import {
  OlxQueueBack,
  OlxQueueFilters,
  OlxQueueHistory,
  OlxQueueRefresh,
  OlxQueueResults,
  OlxQueueStatus,
  OlxQueueSummary,
} from './OlxQueueLayout'
import { OlxQueueRepairSheet } from './OlxQueueRepairSheet'
import { olxBatchMessages } from './olx-batch-messages'
import {
  olxAdvertStatusKey,
  olxIssueKeys,
  olxLiveMessages,
} from './olx-live-messages'
import {
  olxPublicationFailures,
  olxPublicationMessages,
  readOlxProviderIssue,
  olxProviderFieldLabel,
} from './olx-publication-messages'

function processedCount(job: OlxPublicationJob) {
  return job.results.filter(({ status }) => status !== 'skipped').length
}

export interface OlxQueueNavigationState {
  owner: string
  jobId: string
  review: OlxBatchResult[]
}

const filters = [
  'all',
  'queued',
  'accepted',
  'failed',
  'pending',
  'skipped',
] as const
type QueueFilter = (typeof filters)[number]
type QueueStatus =
  | Exclude<QueueFilter, 'all' | 'accepted'>
  | 'sending'
  | 'payment'
  | 'submitted'
  | 'linked'
type QueueRow = Omit<OlxBatchResult, 'status'> & {
  position: number
  status: QueueStatus
  revision: string
  error: string | null
  errorFields: string[] | null
  observedStatus: string | null
  oem: string | null
}

function resultStatus(
  result: OlxPublicationJob['results'][number],
): QueueStatus {
  const { status, error, observedStatus } = result
  // OLX can assign an advert ID even when it won't activate the listing.
  if (status === 'submitted' || status === 'linked') {
    if (
      error === 'OLX_PAYMENT_REQUIRED' ||
      observedStatus === 'limited' ||
      observedStatus === 'unpaid'
    )
      return 'payment'
    if (
      observedStatus === 'blocked' ||
      observedStatus === 'moderated' ||
      observedStatus === 'removed_by_moderator'
    )
      return 'failed'
    return status
  }
  if (status === 'failed' || status === 'pending' || status === 'skipped')
    return status
  return 'queued'
}

function rowFilter(status: QueueStatus): QueueFilter {
  if (status === 'sending') return 'queued'
  if (status === 'payment') return 'failed'
  if (status === 'submitted' || status === 'linked') return 'accepted'
  return status
}

function publicationCounts(job: OlxPublicationJob) {
  const counts = {
    all: job.parts.length,
    queued: job.parts.length - job.results.length,
    accepted: 0,
    failed: 0,
    pending: 0,
    skipped: 0,
  }
  for (const result of job.results) counts[rowFilter(resultStatus(result))]++
  return counts
}

export function OlxPublicationQueue({
  owner,
  queueHref,
  partsHref,
  listingHref,
  activeAccountId,
  canSeeDiagnostics = false,
}: {
  owner: string
  queueHref: string
  partsHref: string
  listingHref?: string | undefined
  activeAccountId?: string | null | undefined
  canSeeDiagnostics?: boolean
}) {
  const [params] = useSearchParams()
  const jobId = params.get('job')
  const id = jobId === '' ? null : jobId
  const showHistory = params.has('history')
  const fromBatch = useLocation().state as OlxQueueNavigationState | null
  const review =
    fromBatch?.jobId === id && fromBatch.owner === owner ? fromBatch.review : []
  return (
    <QueueView
      key={id ? `job:${id}` : String(showHistory)}
      id={id}
      showHistory={showHistory}
      review={review}
      queueHref={queueHref}
      partsHref={partsHref}
      listingHref={listingHref}
      activeAccountId={activeAccountId}
      canSeeDiagnostics={canSeeDiagnostics}
    />
  )
}

function QueueView({
  id,
  showHistory,
  review,
  queueHref,
  partsHref,
  listingHref,
  activeAccountId,
  canSeeDiagnostics,
}: {
  id: string | null
  showHistory: boolean
  review: OlxBatchResult[]
  queueHref: string
  partsHref: string
  listingHref?: string | undefined
  activeAccountId?: string | null | undefined
  canSeeDiagnostics: boolean
}) {
  const t = useT(olxBatchMessages)
  const tl = useT(olxLiveMessages)
  const tp = useT(olxPublicationMessages)
  const tc = useT(commonMessages)
  const navigate = useNavigate()
  const toast = useOptionalToast()
  const [repair, setRepair] = useState<{
    row: QueueRow
    trigger: HTMLButtonElement | null
  } | null>(null)
  const rowMenuTriggers = useRef(new Map<string, HTMLButtonElement>())
  const [filter, setFilter] = useState<QueueFilter>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const retryLifetime = useRef<AbortController | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    retryLifetime.current = controller
    return () => controller.abort()
  }, [])
  const jobHref = (jobId: string) =>
    `${queueHref}?job=${encodeURIComponent(jobId)}`
  const [attempt, setAttempt] = useState(0)
  const [retrySelection, setRetrySelection] = useState<ReadonlySet<string>>(
    new Set(),
  )
  const [confirmRetry, setConfirmRetry] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState<string | null>(null)
  const retryRequest = useRef<{ key: string; operationId: string } | null>(null)
  const [read, setRead] = useState<{
    attempt: number
    data?: OlxPublicationJob | OlxPublicationJob[]
    checkedAt?: string
    failed?: boolean
  }>({ attempt: -1 })
  const jobs = Array.isArray(read.data) ? read.data : null
  const job = Array.isArray(read.data) ? null : read.data
  const pending = read.attempt !== attempt
  const failed = !pending && read.failed

  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    void (async () => {
      try {
        const data = id
          ? await olxLiveApi.publicationJob(id, { signal })
          : await olxLiveApi.publicationJobs({ signal })
        if (!signal.aborted)
          setRead({ attempt, data, checkedAt: new Date().toISOString() })
      } catch {
        if (!signal.aborted)
          setRead((previous) => ({ ...previous, attempt, failed: true }))
      }
    })()
    return () => controller.abort()
  }, [id, attempt])

  function refresh() {
    setAttempt((value) => value + 1)
  }

  const retryable = new Set(
    job?.status === 'completed' || job?.status === 'stopped'
      ? job.results
          .filter(
            ({ status }) =>
              status === 'failed' ||
              status === 'skipped' ||
              status === 'pending',
          )
          .map(({ partId }) => partId)
      : [],
  )
  const selectedForRetry = [...retryable].filter((partId) =>
    retrySelection.has(partId),
  )

  async function submitRetry(
    jobId: string,
    partIds: string[],
    signal: AbortSignal,
    expectedRevisions?: NonNullable<
      RetryOlxPublicationJob['expectedRevisions']
    >,
  ) {
    const key = JSON.stringify([jobId, partIds, expectedRevisions])
    if (retryRequest.current?.key !== key)
      retryRequest.current = { key, operationId: crypto.randomUUID() }
    const next = await olxLiveApi.retryPublicationJob(
      jobId,
      {
        operationId: retryRequest.current.operationId,
        partIds,
        ...(expectedRevisions ? { expectedRevisions } : {}),
      },
      { signal },
    )
    if (signal.aborted) return
    if (expectedRevisions)
      toast?.show({ tone: 'ok', message: t('queueRepairQueued') })
    void navigate(jobHref(next.id))
  }

  function retryFailure(failure: unknown) {
    switch (normalizeApiProblem(failure).code) {
      case 'OLX_BATCH_IN_PROGRESS':
        return t('jobAlreadyRunning')
      case 'OLX_BATCH_RETRY_INVALID':
        return t('retryUnavailable')
      case 'OLX_CONNECTION_CHANGED':
      case 'OLX_NOT_CONNECTED':
      case 'OLX_RECONNECT_REQUIRED':
        return t('connectionChanged')
      case 'FORBIDDEN':
      case 'OLX_WRITE_SCOPE_REQUIRED':
        return t('permissionChanged')
      case 'OLX_DRAFT_CHANGED':
        return t('queueRepairChanged')
      default:
        return t('jobStartFailed')
    }
  }

  async function enqueueRetry() {
    const lifetime = retryLifetime.current
    if (!id || retrying || !lifetime || selectedForRetry.length === 0) return
    const signal = AbortSignal.any([lifetime.signal, tenantRequestScope.signal])
    setRetrying(true)
    setRetryError(null)
    try {
      await submitRetry(id, selectedForRetry, signal)
    } catch (failure) {
      if (!signal.aborted) setRetryError(retryFailure(failure))
    } finally {
      if (!signal.aborted) setRetrying(false)
    }
  }

  function statusPill(
    status: string,
    counts: ReturnType<typeof publicationCounts>,
  ) {
    return (
      <OlxQueueStatus
        status={status}
        needsAttention={counts.failed > 0 || counts.pending > 0}
      />
    )
  }

  function issues(
    error: string | undefined | null,
    fields: readonly string[] = [],
  ) {
    const labels = (canSeeDiagnostics ? fields : []).map((issue) => {
      const local = olxIssueKeys.find((code) => code === issue)
      if (local) return tl(local)
      const { field, reason } = readOlxProviderIssue(issue)
      const label = olxProviderFieldLabel(field)
      const explanation = tp(reason ?? 'provider_invalid')
      return label ? `${tp(label)} · ${explanation}` : explanation
    })
    if (labels.length) return [...new Set(labels)]
    if (!error) return fields.length > 0 ? [tp('diagnosticsRestricted')] : []
    switch (error) {
      case 'OLX_RATE_LIMITED':
        return [t('rateLimit')]
      case 'OLX_PAYMENT_REQUIRED':
        return [tp('limitedHint')]
      case 'OLX_NOT_CONNECTED':
      case 'OLX_CONNECTION_CHANGED':
      case 'OLX_RECONNECT_REQUIRED':
        return [t('connectionChanged')]
      case 'FORBIDDEN':
      case 'OLX_DISABLED':
      case 'OLX_WRITE_DISABLED':
      case 'OLX_WRITE_SCOPE_REQUIRED':
        return [t('permissionChanged')]
      case 'OLX_NOT_REPLACEABLE':
        return [tp('replacementChanged')]
      case 'OLX_PART_EXCLUDED':
        return [tp('partExcluded')]
      case 'OLX_DRAFT_CHANGED':
      case 'OLX_PART_CHANGED':
        return [tp('changed')]
      case 'OLX_ADVERT_UNAVAILABLE':
      case 'OLX_REQUEST_REJECTED':
      case 'OLX_WRITE_REJECTED':
        return [
          tp(
            canSeeDiagnostics
              ? olxPublicationFailures[error]!
              : 'diagnosticsRestricted',
          ),
        ]
      case 'OLX_MULTIPLE_MATCHES':
        return [t('retryMultipleMatches')]
      case 'OLX_RESULT_UNKNOWN':
      case 'OLX_UNAVAILABLE':
        return [tp('unknownHint')]
      default:
        return [
          canSeeDiagnostics ? t('failedAction') : tp('diagnosticsRestricted'),
        ]
    }
  }

  const results = new Map(job?.results.map((result) => [result.partId, result]))
  const rows = (job?.parts ?? []).map(
    ({ partId, revision }, index): QueueRow => {
      const result = results.get(partId)
      const status = result
        ? resultStatus(result)
        : job?.inFlightPartId === partId
          ? 'sending'
          : 'queued'
      return {
        id: partId,
        position: index + 1,
        revision,
        oem: job?.partOems?.[partId] ?? null,
        error: result?.error ?? null,
        errorFields: result?.errorFields ?? null,
        observedStatus: result?.observedStatus ?? null,
        name: job?.partNames[partId],
        advertId: result?.advertId ?? null,
        status,
        issues: issues(
          status === 'payment' ? 'OLX_PAYMENT_REQUIRED' : result?.error,
          result?.errorFields ?? [],
        ),
      }
    },
  )

  const labels = {
    all: t('queueAll'),
    queued: t('jobQueued'),
    accepted: t('queueAccepted'),
    failed: t('queueRejected'),
    pending: t('queueReconcile'),
    skipped: t('skipped'),
  }
  const counts = job ? publicationCounts(job) : null
  const term = query.trim().toLocaleLowerCase()
  const filtered = rows.filter(
    (row) =>
      (filter === 'all' || rowFilter(row.status) === filter) &&
      [row.name, row.oem].some((value) =>
        (value ?? '').toLocaleLowerCase().includes(term),
      ),
  )
  const remainder = job?.status === 'stopped' ? 'skipped' : 'pending'
  const done = job ? processedCount(job) : 0
  const refreshButton = (
    <OlxQueueRefresh detail={id !== null} busy={pending} onRefresh={refresh} />
  )

  const active = showHistory
    ? undefined
    : jobs?.find(({ status }) => status === 'queued' || status === 'running')
  if (active) return <Navigate replace to={jobHref(active.id)} />

  return (
    <div className="grid min-w-0 gap-4" aria-busy={pending}>
      {id && <OlxQueueBack to={`${queueHref}?history=1`} />}
      {failed && <ErrorState title={t('jobLoadFailed')} onRetry={refresh} />}
      {job && counts ? (
        <>
          {job.error && (
            <Notice tone="warn">{issues(job.error).join(' ')}</Notice>
          )}
          <OlxQueueFilters
            searchLabel={t('queueSearch')}
            query={query}
            onSearch={(query) => {
              setQuery(query)
              setPage(1)
            }}
            options={filters.map((value) => ({
              value,
              label: `${labels[value]} · ${counts[value]}`,
            }))}
            filter={filter}
            onFilter={(filter) => {
              setFilter(filter)
              setPage(1)
            }}
          />
          <OlxQueueSummary
            createdAt={job.createdAt}
            checkedAt={read.checkedAt}
            author={job.requestedByName}
            status={statusPill(job.status, counts)}
            refresh={refreshButton}
            processed={done}
            total={rows.length}
            background={
              job.status === 'queued' || job.status === 'running'
                ? t('jobContinues')
                : undefined
            }
            footer={
              retryable.size > 0 ? (
                <Button
                  variant="primary"
                  disabled={selectedForRetry.length === 0 || pending || failed}
                  onClick={() => {
                    setRetryError(null)
                    setConfirmRetry(true)
                  }}
                >
                  {t('retryAction')}
                  {selectedForRetry.length > 0 &&
                    ` · ${selectedForRetry.length}`}
                </Button>
              ) : undefined
            }
            metrics={
              <>
                <Kpi
                  label={t('submittedGroup')}
                  value={counts.accepted}
                  tone="ok"
                  meta={null}
                />
                <Kpi
                  label={labels.failed}
                  value={counts.failed}
                  tone="danger"
                  meta={null}
                />
                <Kpi
                  label={labels[remainder]}
                  value={counts[remainder]}
                  tone="warn"
                  meta={null}
                />
              </>
            }
          />
          <OlxQueueResults
            caption={t('result')}
            rows={filtered}
            page={page}
            onPage={setPage}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'number',
                label: '№',
                hideNarrow: true,
                cell: (row) => (
                  <span className="rz-num text-app-muted">{row.position}</span>
                ),
              },
              {
                key: 'part',
                label: t('queuePart'),
                variant: 'primary',
                cell: (row) => (
                  <div className="grid gap-0.5">
                    <span>{row.name ?? row.id}</span>
                    {row.oem && (
                      <span className="rz-caption font-mono">{row.oem}</span>
                    )}
                  </div>
                ),
              },
              {
                key: 'status',
                label: t('queueStatus'),
                cell: (row) => {
                  const status = rowFilter(row.status)
                  const tone =
                    row.status === 'payment' || status === 'pending'
                      ? 'warn'
                      : status === 'accepted'
                        ? 'ok'
                        : status === 'failed'
                          ? 'danger'
                          : row.status === 'sending'
                            ? 'info'
                            : 'neutral'
                  return (
                    <StatusPill tone={tone}>
                      {row.status === 'payment'
                        ? t('paymentGroup')
                        : row.status === 'linked'
                          ? t('linkedGroup')
                          : status === 'accepted'
                            ? t('submittedGroup')
                            : row.status === 'sending'
                              ? t('queueSending')
                              : labels[status]}
                    </StatusPill>
                  )
                },
              },
              {
                key: 'result',
                label: t('queueResult'),
                cell: (row) => (
                  <div className="grid gap-1">
                    {row.advertId && (
                      <span className="font-mono tabular-nums">
                        {t('advert', { id: row.advertId })}
                      </span>
                    )}
                    {row.observedStatus && (
                      <span className="rz-caption">
                        {t('queueProviderStatus', {
                          status: tl(olxAdvertStatusKey(row.observedStatus)),
                        })}
                      </span>
                    )}
                    {row.issues?.length ? (
                      <span className="rz-caption">
                        {row.issues.join(' · ')}
                      </span>
                    ) : (
                      !row.advertId &&
                      !row.observedStatus && (
                        <span className="text-app-muted">—</span>
                      )
                    )}
                  </div>
                ),
              },
              {
                key: 'actions',
                label: tc('actions'),
                align: 'end',
                headerHidden: true,
                cell: (row) => (
                  <div className="rz-btn-row justify-end">
                    {retryable.has(row.id) && (
                      <label className="inline-flex size-8 items-center justify-center">
                        <input
                          type="checkbox"
                          className="rz-check"
                          checked={retrySelection.has(row.id)}
                          disabled={pending || retrying || failed}
                          aria-label={t(
                            row.status === 'pending'
                              ? 'retryVerifyPart'
                              : 'retrySelectPart',
                            { name: row.name ?? row.id },
                          )}
                          onChange={(event) => {
                            const next = new Set(retrySelection)
                            if (event.target.checked) next.add(row.id)
                            else next.delete(row.id)
                            setRetrySelection(next)
                          }}
                        />
                      </label>
                    )}
                    {job.accountId &&
                    job.accountId === activeAccountId &&
                    row.status === 'failed' &&
                    retryable.has(row.id) &&
                    (row.error === 'OLX_WRITE_REJECTED' ||
                      row.error === 'OLX_CONTENT_INVALID' ||
                      row.error === 'OLX_DRAFT_CHANGED') ? (
                      <ActionMenu
                        label={`${tc('actions')} · ${row.name ?? row.id}`}
                        triggerRef={(node) => {
                          if (node) rowMenuTriggers.current.set(row.id, node)
                          else rowMenuTriggers.current.delete(row.id)
                        }}
                        actions={[
                          {
                            key: 'repair',
                            label: t('queueRepair'),
                            icon: <Pencil aria-hidden />,
                            disabled: pending || retrying || failed === true,
                            onSelect: () =>
                              setRepair({
                                row,
                                trigger:
                                  rowMenuTriggers.current.get(row.id) ?? null,
                              }),
                          },
                          {
                            key: 'part',
                            label: t('queueRepairOpenPart'),
                            icon: <ArrowUpRight aria-hidden />,
                            onSelect: () =>
                              void navigate(
                                `${partsHref}/${encodeURIComponent(row.id)}`,
                              ),
                          },
                        ]}
                      />
                    ) : (
                      <Button
                        asChild
                        size="sm"
                        variant="quiet"
                        aria-label={`${t('details')} · ${row.name ?? row.id}`}
                      >
                        <Link
                          to={`${partsHref}/${encodeURIComponent(row.id)}/olx`}
                        >
                          <ArrowUpRight aria-hidden />
                        </Link>
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
          {review.length > 0 && (
            <OlxBatchResults rows={review} partsHref={partsHref} busy={false} />
          )}
        </>
      ) : id === null && jobs?.length === 0 ? (
        <EmptyState
          title={t('jobEmpty')}
          description={t('jobEmptyHint')}
          actions={refreshButton}
        />
      ) : id === null && jobs ? (
        <OlxQueueHistory
          refresh={refreshButton}
          showAuthor
          acceptedLabel={labels.accepted}
          failedLabel={labels.failed}
          rows={jobs.map((item) => {
            const counts = publicationCounts(item)
            return {
              id: item.id,
              href: jobHref(item.id),
              createdAt: item.createdAt,
              retryOfJobId: item.retryOfJobId,
              author: item.requestedByName,
              total: counts.all,
              accepted: counts.accepted,
              failed: counts.failed,
              processed: processedCount(item),
              status: statusPill(item.status, counts),
            }
          })}
        />
      ) : pending ? (
        <SkeletonRows label={tl('loading')} rows={3} />
      ) : null}
      {job?.accountId && job.accountId === activeAccountId && repair && (
        <OlxQueueRepairSheet
          partId={repair.row.id}
          partLabel={[repair.row.name ?? repair.row.id, repair.row.oem]
            .filter(Boolean)
            .join(' · ')}
          partHref={`${partsHref}/${encodeURIComponent(repair.row.id)}`}
          listingHref={listingHref}
          accountId={job.accountId}
          jobRevision={repair.row.revision}
          canSeeDiagnostics={canSeeDiagnostics}
          providerFields={
            canSeeDiagnostics && repair.row.error === 'OLX_WRITE_REJECTED'
              ? repair.row.errorFields
              : null
          }
          trigger={repair.trigger}
          onClose={() => setRepair(null)}
          onRetry={(revision, signal) =>
            submitRetry(job.id, [repair.row.id], signal, {
              [repair.row.id]: revision,
            })
          }
          retryFailure={retryFailure}
        />
      )}
      <ConfirmDialog
        open={confirmRetry}
        onOpenChange={setConfirmRetry}
        title={t('retryTitle')}
        consequence={t('retryConsequence', { count: selectedForRetry.length })}
        confirmLabel={t('retryAction')}
        destructive={false}
        pending={retrying}
        error={retryError}
        onConfirm={() => void enqueueRetry()}
      />
    </div>
  )
}
