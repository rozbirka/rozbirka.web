import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { normalizeApiProblem } from '@/api/errors'
import { olxLiveApi, type OlxImportJob } from '@/api/olx-live'
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Notice,
  SkeletonRows,
  StatusPill,
} from '@/components/app'
import { useFormat, useT } from '@/i18n'
import { Kpi } from '../redesign-kpi'
import { tenantRequestScope } from '../tenant-request-scope'
import { olxBatchMessages } from './olx-batch-messages'
import {
  OlxQueueBack,
  OlxQueueFilters,
  OlxQueueHistory,
  OlxQueueRefresh,
  OlxQueueResults,
  OlxQueueStatus,
  OlxQueueSummary,
} from './OlxQueueLayout'
import {
  olxImportFailure,
  olxImportMessages,
  type ImportMessage,
} from './olx-import-messages'

const filters = [
  'all',
  'queued',
  'imported',
  'existing',
  'failed',
  'unprocessed',
] as const
type ImportFilter = (typeof filters)[number]
type ImportItem = OlxImportJob['items'][number]

function rowFilter(
  status: string,
  stopped: boolean,
): Exclude<ImportFilter, 'all'> {
  if (status === 'updated') return 'imported'
  if (status === 'imported' || status === 'existing' || status === 'failed')
    return status
  return stopped && status === 'queued' ? 'unprocessed' : 'queued'
}

function importCounts(job: OlxImportJob | undefined) {
  const items = job?.items ?? []
  const counts = {
    all: items.length,
    queued: 0,
    imported: 0,
    existing: 0,
    failed: 0,
    unprocessed: 0,
  }
  for (const { status } of items)
    counts[rowFilter(status, job?.status === 'stopped')]++
  return counts
}

const itemStates = {
  queued: 'queued',
  processing: 'processing',
  imported: 'imported',
  updated: 'updated',
  existing: 'existingPart',
  failed: 'failedItem',
} as const satisfies Record<string, ImportMessage>

export function OlxImportQueue(props: {
  href: string
  partsHref: string
  activeAccountId: string | null
}) {
  const [params] = useSearchParams()
  const jobId = params.get('job')
  const id = jobId === '' ? null : jobId
  return <ImportQueueView key={id ?? 'history'} id={id} {...props} />
}

function ImportQueueView({
  id,
  href,
  partsHref,
  activeAccountId,
}: {
  id: string | null
  href: string
  partsHref: string
  activeAccountId: string | null
}) {
  const t = useT(olxImportMessages)
  const tb = useT(olxBatchMessages)
  const { number } = useFormat()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<ImportFilter>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [read, setRead] = useState<{
    attempt: number
    failed: boolean
    jobs: OlxImportJob[]
    checkedAt?: string | undefined
  }>()
  const [retrySelection, setRetrySelection] = useState<ReadonlySet<string>>(
    () => new Set(),
  )
  const [confirmRetry, setConfirmRetry] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState<ImportMessage | null>(null)
  const retryOperations = useRef(new Map<string, string>())
  const retryRequest = useRef<AbortController | null>(null)
  const retryTrigger = useRef<HTMLButtonElement | null>(null)
  const pending = read?.attempt !== attempt
  const refresh = () => setAttempt((previous) => previous + 1)
  const job = id ? read?.jobs[0] : undefined
  const retryable = new Set(
    job?.accountId === activeAccountId &&
      (job.status === 'completed' || job.status === 'stopped')
      ? job.items
          .filter(
            (item) =>
              item.status === 'failed' ||
              (job.status === 'stopped' && item.status === 'queued'),
          )
          .map((item) => item.advertId)
      : [],
  )
  const selectedForRetry = [...retryable].filter((advertId) =>
    retrySelection.has(advertId),
  )

  useEffect(() => () => retryRequest.current?.abort(), [])

  async function retrySelected() {
    if (
      !id ||
      pending ||
      read?.failed ||
      retryRequest.current ||
      selectedForRetry.length === 0
    )
      return

    const key = JSON.stringify(selectedForRetry)
    const operationId = retryOperations.current.get(key) ?? crypto.randomUUID()
    retryOperations.current.set(key, operationId)
    const controller = new AbortController()
    const signal = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    retryRequest.current = controller
    setRetrying(true)
    setRetryError(null)
    try {
      const next = await olxLiveApi.retryImportJob(
        id,
        { operationId, advertIds: selectedForRetry },
        { signal },
      )
      if (!signal.aborted) {
        setConfirmRetry(false)
        void navigate(jobHref(next.id))
      }
    } catch (problem) {
      if (!signal.aborted)
        setRetryError(
          olxImportFailure(normalizeApiProblem(problem).code, 'retryFailed'),
        )
    } finally {
      retryRequest.current = null
      if (!signal.aborted) setRetrying(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    const request = id
      ? olxLiveApi.importJob(id, { signal }).then((job) => [job])
      : olxLiveApi.importJobs({ signal })
    void request.then(
      (jobs) => {
        if (!signal.aborted)
          setRead({
            attempt,
            jobs,
            failed: false,
            checkedAt: new Date().toISOString(),
          })
      },
      () => {
        if (!signal.aborted)
          setRead((previous) => ({
            attempt,
            jobs: previous?.jobs ?? [],
            checkedAt: previous?.checkedAt,
            failed: true,
          }))
      },
    )
    return () => controller.abort()
  }, [id, attempt])

  function jobHref(jobId: string) {
    return `${href}&job=${encodeURIComponent(jobId)}`
  }

  const labels = {
    all: tb('queueAll'),
    queued: tb('jobQueued'),
    imported: t(
      job?.items.every((item) => item.fillMissingFields)
        ? 'updated'
        : 'imported',
    ),
    existing: t('existingPart'),
    failed: t('errors'),
    unprocessed: t('unprocessed'),
  }
  const counts = importCounts(job)
  const remainder = job?.status === 'stopped' ? 'unprocessed' : 'existing'
  const term = query.trim().replace(/^№\s*/, '')
  const rows = (job?.items ?? [])
    .map((item, index) => ({ ...item, position: index + 1 }))
    .filter(
      (item) =>
        (filter === 'all' ||
          rowFilter(item.status, job?.status === 'stopped') === filter) &&
        item.advertId.includes(term),
    )
  const refreshButton = (
    <OlxQueueRefresh
      detail={id !== null}
      busy={pending || retrying}
      onRefresh={refresh}
    />
  )

  return (
    <div className="grid min-w-0 gap-4" aria-busy={pending}>
      {id && <OlxQueueBack to={href} />}
      {read?.failed && <ErrorState title={t('jobsFailed')} onRetry={refresh} />}
      {job ? (
        <>
          {job.error && (
            <Notice tone="warn">
              {t(olxImportFailure(job.error, 'advertFailed'))}
            </Notice>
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
            checkedAt={read?.checkedAt}
            status={
              <OlxQueueStatus
                status={job.status}
                needsAttention={counts.failed > 0}
              />
            }
            refresh={refreshButton}
            processed={job.processed}
            total={job.total}
            relatedJob={
              job.retryOfJobId && (
                <Link className="rz-link" to={jobHref(job.retryOfJobId)}>
                  {t('originalJob')}
                </Link>
              )
            }
            background={
              job.status === 'queued' || job.status === 'running'
                ? t('background')
                : undefined
            }
            metrics={
              <>
                <Kpi
                  label={labels.imported}
                  value={counts.imported}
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
            footer={
              retryable.size > 0 ? (
                <Button
                  ref={retryTrigger}
                  variant="primary"
                  disabled={
                    pending ||
                    read?.failed ||
                    retrying ||
                    selectedForRetry.length === 0
                  }
                  onClick={() => {
                    setRetryError(null)
                    setConfirmRetry(true)
                  }}
                >
                  {t('retrySelected')}
                  {selectedForRetry.length > 0 &&
                    ` · ${selectedForRetry.length}`}
                </Button>
              ) : undefined
            }
          />
          <OlxQueueResults
            caption={t('results')}
            rows={rows}
            page={page}
            onPage={setPage}
            rowKey={(item) => item.advertId}
            {...(retryable.size > 0
              ? {
                  selection: {
                    selected: retrySelection,
                    onChange: setRetrySelection,
                    rowLabel: (item: ImportItem) =>
                      t('pickRetryAdvert', { id: item.advertId }),
                    unavailable: (item: ImportItem) =>
                      pending ||
                      retrying ||
                      read?.failed ||
                      !retryable.has(item.advertId)
                        ? t('retryUnavailable')
                        : undefined,
                  },
                }
              : {})}
            columns={[
              {
                key: 'number',
                label: '№',
                hideNarrow: true,
                cell: ({ position }) => (
                  <span className="rz-num text-app-muted">{position}</span>
                ),
              },
              {
                key: 'advert',
                label: t('advertColumn'),
                variant: 'primary',
                cell: ({ advertId }) => (
                  <span className="font-mono tabular-nums">№ {advertId}</span>
                ),
              },
              {
                key: 'status',
                label: tb('queueStatus'),
                cell: ({ status }) => (
                  <StatusPill
                    tone={
                      status === 'failed'
                        ? 'danger'
                        : status === 'imported' ||
                            status === 'updated' ||
                            status === 'existing'
                          ? 'ok'
                          : status === 'processing'
                            ? 'info'
                            : 'neutral'
                    }
                  >
                    {job.status === 'stopped' && status === 'queued'
                      ? labels.unprocessed
                      : t(
                          itemStates[status as keyof typeof itemStates] ??
                            'failedItem',
                        )}
                  </StatusPill>
                ),
              },
              {
                key: 'result',
                label: tb('queueResult'),
                cell: ({ quantity, error, fillMissingFields }) => (
                  <div className="grid gap-1">
                    {!fillMissingFields && (
                      <span className="rz-caption">
                        {t('quantityColumn')}{' '}
                        <span className="font-mono tabular-nums">
                          {number(quantity) ?? '—'}
                        </span>
                      </span>
                    )}
                    {error && (
                      <span className="rz-caption">
                        {t(olxImportFailure(error, 'advertFailed'))}
                      </span>
                    )}
                  </div>
                ),
              },
              {
                key: 'part',
                label: t('partColumn'),
                align: 'end',
                headerHidden: true,
                cell: ({ partId }) =>
                  partId && (
                    <div className="rz-btn-row justify-end">
                      <Button
                        asChild
                        size="sm"
                        variant="quiet"
                        aria-label={t('openPart')}
                      >
                        <Link to={`${partsHref}/${encodeURIComponent(partId)}`}>
                          <ArrowUpRight aria-hidden />
                        </Link>
                      </Button>
                    </div>
                  ),
              },
            ]}
          />
          <ConfirmDialog
            open={confirmRetry}
            onOpenChange={setConfirmRetry}
            title={t('retryTitle')}
            consequence={t('retryConfirm', { count: selectedForRetry.length })}
            confirmLabel={t('retryTitle')}
            onConfirm={() => void retrySelected()}
            confirmDisabled={
              pending || read?.failed || selectedForRetry.length === 0
            }
            pending={retrying}
            destructive={false}
            error={retryError ? t(retryError) : null}
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              retryTrigger.current?.focus()
            }}
          />
        </>
      ) : !id && read?.jobs.length ? (
        <OlxQueueHistory
          refresh={refreshButton}
          acceptedLabel={t('succeeded')}
          failedLabel={labels.failed}
          rows={read.jobs.map((item) => {
            const outcome = importCounts(item)
            return {
              id: item.id,
              href: jobHref(item.id),
              createdAt: item.createdAt,
              retryOfJobId: item.retryOfJobId,
              total: item.total,
              accepted: outcome.imported,
              failed: outcome.failed,
              processed: item.processed,
              status: (
                <OlxQueueStatus
                  status={item.status}
                  needsAttention={outcome.failed > 0}
                />
              ),
            }
          })}
        />
      ) : !read ? (
        <SkeletonRows rows={3} label={tb('queueHistory')} />
      ) : !id && !read.failed ? (
        <EmptyState title={t('emptyJobs')} actions={refreshButton} />
      ) : null}
    </div>
  )
}
