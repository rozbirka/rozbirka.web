import type { ReactNode } from 'react'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { Link } from 'react-router'
import {
  Button,
  DataTable,
  DateValue,
  Pagination,
  SearchInput,
  SectionPanel,
  Segmented,
  StatusPill,
  type DataTableProps,
  type SegmentedOption,
} from '@/components/app'
import { commonMessages, useT } from '@/i18n'
import { Kpi, KpiStrip } from '../redesign-kpi'
import { olxBatchMessages } from './olx-batch-messages'

export function OlxQueueBack({ to }: { to: string }) {
  const t = useT(olxBatchMessages)
  return (
    <div>
      <Button asChild variant="quiet">
        <Link to={to}>
          <ArrowLeft aria-hidden /> {t('queueHistory')}
        </Link>
      </Button>
    </div>
  )
}

export function OlxQueueRefresh({
  detail,
  busy,
  onRefresh,
}: {
  detail: boolean
  busy: boolean
  onRefresh: () => void
}) {
  const t = useT(olxBatchMessages)
  const tc = useT(commonMessages)
  return (
    <Button aria-busy={busy} disabled={busy} onClick={onRefresh}>
      <RefreshCw aria-hidden /> {detail ? t('jobRefresh') : tc('refresh')}
    </Button>
  )
}

export function OlxQueueFilters<Filter extends string>({
  searchLabel,
  query,
  onSearch,
  options,
  filter,
  onFilter,
}: {
  searchLabel: string
  query: string
  onSearch: (query: string) => void
  options: readonly SegmentedOption<Filter>[]
  filter: Filter
  onFilter: (filter: Filter) => void
}) {
  const t = useT(olxBatchMessages)
  return (
    <div className="rz-toolbar">
      <SearchInput
        aria-label={searchLabel}
        className="min-w-0"
        placeholder={searchLabel}
        value={query}
        onChange={(event) => onSearch(event.target.value)}
      />
      <Segmented
        label={t('queueStatus')}
        name="olx-queue-status"
        as="toggle"
        className="flex-1"
        options={options}
        value={filter}
        onChange={onFilter}
      />
    </div>
  )
}

export function OlxQueueStatus({
  status,
  needsAttention,
}: {
  status: string
  needsAttention: boolean
}) {
  const t = useT(olxBatchMessages)
  if (status === 'completed') {
    return (
      <StatusPill tone={needsAttention ? 'warn' : 'ok'}>
        {t(needsAttention ? 'jobCompletedWithIssues' : 'jobCompleted')}
      </StatusPill>
    )
  }
  if (status === 'stopped')
    return <StatusPill tone="warn">{t('jobStopped')}</StatusPill>
  return (
    <StatusPill tone="info">
      {t(status === 'queued' ? 'jobQueued' : 'processing')}
    </StatusPill>
  )
}

export function OlxQueueSummary({
  createdAt,
  checkedAt,
  author,
  status,
  refresh,
  processed,
  total,
  metrics,
  relatedJob,
  background,
  footer,
}: {
  createdAt: string
  checkedAt?: string | undefined
  author?: string | null | undefined
  status: ReactNode
  refresh: ReactNode
  processed: number
  total: number
  metrics: ReactNode
  relatedJob?: ReactNode
  background?: string | undefined
  footer?: ReactNode
}) {
  const t = useT(olxBatchMessages)
  const progress = t('progress', { done: processed, total })
  return (
    <SectionPanel
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span>
            {t('queueJobDate')} <DateValue value={createdAt} />
          </span>
          {status}
        </span>
      }
      description={
        <>
          {author && <>{t('queueStartedBy', { name: author })} · </>}
          {t('queueChecked')} <DateValue value={checkedAt} />
          {relatedJob && <> · {relatedJob}</>}
        </>
      }
      aside={refresh}
      className="[&_.rz-kpis]:border-0 [&_.rz-kpis]:rounded-none max-md:[&_.rz-kpi:not(:first-child)]:hidden"
      footer={footer}
    >
      <KpiStrip>
        <Kpi
          label={t('queueProcessed')}
          value={processed}
          unit={t('queueOfTotal', { total })}
          meta={
            <>
              <span className="sr-only" role="status">
                {progress}
              </span>
              {total > 0 && (
                <span
                  role="progressbar"
                  aria-label={progress}
                  aria-valuenow={processed}
                  aria-valuemin={0}
                  aria-valuemax={total}
                  className="rz-meter rz-meter--brand mt-2"
                >
                  <span style={{ width: `${(processed / total) * 100}%` }} />
                </span>
              )}
            </>
          }
        />
        {metrics}
      </KpiStrip>
      {background && <p className="rz-caption m-0">{background}</p>}
    </SectionPanel>
  )
}

export function OlxQueueResults<Row>({
  rows,
  page,
  onPage,
  ...table
}: Pick<DataTableProps<Row>, 'caption' | 'columns' | 'rowKey' | 'selection'> & {
  rows: readonly Row[]
  page: number
  onPage: (page: number) => void
}) {
  const t = useT(olxBatchMessages)
  const pageSize = 10
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const offset = (currentPage - 1) * pageSize
  return (
    <DataTable
      {...table}
      density="compact"
      rows={rows.slice(offset, offset + pageSize)}
      empty={<p className="rz-caption m-0 p-4">{t('queueNoMatches')}</p>}
      footer={
        rows.length > 0 && (
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            total={rows.length}
            pageSize={pageSize}
            onPage={onPage}
          />
        )
      }
    />
  )
}

export function OlxQueueHistory({
  rows,
  refresh,
  showAuthor = false,
  acceptedLabel,
  failedLabel,
}: {
  rows: readonly {
    id: string
    href: string
    createdAt: string
    retryOfJobId?: string | null | undefined
    author?: string | null | undefined
    total: number
    accepted: number
    failed: number
    processed: number
    status: ReactNode
  }[]
  refresh: ReactNode
  showAuthor?: boolean
  acceptedLabel: string
  failedLabel: string
}) {
  const t = useT(olxBatchMessages)
  return (
    <SectionPanel title={t('queueHistory')} aside={refresh}>
      <DataTable
        caption={t('queueHistory')}
        rows={rows}
        rowKey={(row) => row.id}
        density="compact"
        columns={[
          {
            key: 'date',
            label: t('queueDate'),
            variant: 'primary',
            cell: (row) => (
              <span className="rz-cell-main flex-wrap gap-y-1">
                <Link
                  className="text-app-strong hover:text-brand-text"
                  to={row.href}
                >
                  <DateValue value={row.createdAt} />
                </Link>
                {row.retryOfJobId && (
                  <span className="rz-caption">{t('retryJob')}</span>
                )}
              </span>
            ),
          },
          ...(showAuthor
            ? [
                {
                  key: 'author',
                  label: t('queueAuthor'),
                  cell: (row: (typeof rows)[number]) => row.author ?? '—',
                },
              ]
            : []),
          {
            key: 'positions',
            label: t('queuePositions'),
            align: 'end',
            cell: (row) => row.total,
          },
          {
            key: 'accepted',
            label: acceptedLabel,
            align: 'end',
            cell: (row) => row.accepted,
          },
          {
            key: 'failed',
            label: failedLabel,
            align: 'end',
            cell: (row) => row.failed,
          },
          {
            key: 'progress',
            label: t('queueProcessed'),
            align: 'end',
            cell: (row) => `${row.processed}/${row.total}`,
          },
          {
            key: 'status',
            label: t('queueStatus'),
            cell: (row) => row.status,
          },
        ]}
      />
    </SectionPanel>
  )
}
