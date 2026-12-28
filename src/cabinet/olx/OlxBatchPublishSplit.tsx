import {
  CircleAlert,
  CircleCheck,
  CircleX,
  Link2,
  LoaderCircle,
} from 'lucide-react'
import type { ComponentProps } from 'react'
import { Link } from 'react-router'
import { Amount, Button, Notice, Skeleton, StatusPill } from '@/components/app'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'
import type { OlxBatchResult } from './OlxBatchSheet'
import { OlxReplacementDraft } from './OlxReplacementDraft'
import { OlxBatchPartDetail } from './OlxBatchPartDetail'
import { olxBatchMessages } from './olx-batch-messages'
import { splitGroups, type OlxBatchStatus } from './olx-batch-split'

function RowIcon({ status }: { status: OlxBatchStatus }) {
  const className = 'mt-0.5 size-4 shrink-0'
  if (status === 'ready')
    return (
      <CircleCheck aria-hidden className={cn(className, 'text-state-ok')} />
    )
  if (status === 'failed')
    return (
      <CircleX aria-hidden className={cn(className, 'text-state-danger')} />
    )
  if (status === 'linked')
    return <Link2 aria-hidden className={cn(className, 'text-app-muted')} />
  return (
    <CircleAlert aria-hidden className={cn(className, 'text-state-warn')} />
  )
}

export function OlxBatchPublishSplit({
  rows,
  waiting = [],
  selected,
  partsHref,
  busy,
  onSelect,
  partDetail,
  onNavigate,
}: {
  rows: readonly OlxBatchResult[]
  /** Selected parts the running check has not reached yet, in their order. */
  waiting?: readonly { id: string; name?: string | undefined }[]
  selected: OlxBatchResult | undefined
  partsHref: string
  busy: boolean
  onSelect: (row: OlxBatchResult) => void
  /** How the detail pane previews and edits a part it can publish or fix. */
  partDetail: Omit<
    ComponentProps<typeof OlxBatchPartDetail>,
    'row' | 'partHref' | 'onNavigate'
  >
  onNavigate: () => void
}) {
  const t = useT(olxBatchMessages)
  const group = selected
    ? splitGroups.find((item) => item.status === selected.status)
    : undefined
  const issues = selected?.issues ? [...new Set(selected.issues)] : []

  return (
    <div className="grid min-w-0 overflow-hidden rounded-control border border-app-line md:h-[calc(100dvh-236px)] md:min-h-[360px] md:grid-cols-[300px_minmax(0,1fr)]">
      <nav
        aria-label={t('partsList')}
        className="grid max-h-72 min-w-0 content-start gap-4 overflow-y-auto border-b border-app-line px-2 py-3 md:max-h-none md:border-r md:border-b-0"
      >
        {splitGroups.map((item) => {
          const items = rows.filter((row) => row.status === item.status)
          if (items.length === 0) return null
          const label = `${t(item.heading)} · ${items.length}`
          return (
            <section
              key={item.status}
              aria-label={label}
              className="grid min-w-0 gap-0.5"
            >
              <h3 className="m-0 flex items-center gap-2 px-2.5 pb-1.5">
                <span className="rz-label flex-1">{t(item.heading)}</span>
                <span className="rz-caption rz-mono" aria-hidden>
                  {items.length}
                </span>
              </h3>
              <ul role="list" className="m-0 grid list-none gap-0.5 p-0">
                {items.map((row) => {
                  const current = row.id === selected?.id
                  const rowIssues = row.issues ? [...new Set(row.issues)] : []
                  return (
                    <li key={row.id} className="min-w-0">
                      <button
                        type="button"
                        aria-current={current ? 'true' : undefined}
                        disabled={busy && !current}
                        onClick={() => onSelect(row)}
                        className={cn(
                          'flex w-full min-w-0 items-start gap-2.5 rounded-control px-2.5 py-2 text-left',
                          'hover:bg-app-hover disabled:cursor-default disabled:opacity-60',
                          current &&
                            'bg-app-selected shadow-[inset_2px_0_0_var(--rz-brand)] hover:bg-app-selected',
                        )}
                      >
                        <RowIcon status={row.status} />
                        <span className="grid min-w-0 flex-1 gap-0.5">
                          <span className="rz-strong truncate font-semibold">
                            {row.name ?? row.id}
                          </span>
                          {rowIssues.length > 0 ? (
                            <span className="rz-caption line-clamp-2 break-words">
                              {rowIssues.join(' · ')}
                            </span>
                          ) : row.status === 'ready' && row.preview ? (
                            <span className="rz-caption truncate">
                              {row.oem ? `${row.oem} · ` : ''}
                              <Amount
                                value={row.preview.part.price ?? null}
                                currency={row.preview.part.currency ?? null}
                                currencyDisplay="code"
                              />
                            </span>
                          ) : row.advertId ? (
                            <span className="rz-caption">
                              {t('advert', { id: row.advertId })}
                            </span>
                          ) : null}
                        </span>
                        {row.status === 'blocked' && rowIssues.length > 0 && (
                          <span
                            className="rz-pill rz-pill--warn shrink-0"
                            title={t('issuesCount', {
                              count: rowIssues.length,
                            })}
                          >
                            <span aria-hidden>{rowIssues.length}</span>
                            <span className="sr-only">
                              {t('issuesCount', { count: rowIssues.length })}
                            </span>
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
        {waiting.length > 0 && (
          <section
            aria-label={`${t('waitingGroup')} · ${waiting.length}`}
            className="grid min-w-0 gap-0.5"
          >
            <h3 className="m-0 flex items-center gap-2 px-2.5 pb-1.5">
              <span className="rz-label flex-1">{t('waitingGroup')}</span>
              <span className="rz-caption rz-mono" aria-hidden>
                {waiting.length}
              </span>
            </h3>
            <ul role="list" className="m-0 grid list-none gap-0.5 p-0">
              {waiting.map((part) => (
                <li
                  key={part.id}
                  className="flex min-w-0 items-start gap-2.5 px-2.5 py-2 opacity-70"
                >
                  <LoaderCircle
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-app-muted motion-safe:animate-spin"
                  />
                  <span className="rz-strong min-w-0 flex-1 truncate font-semibold">
                    {part.name ?? part.id}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </nav>
      {selected &&
      ((selected.status === 'ready' && selected.ready && selected.preview) ||
        (selected.status === 'blocked' &&
          selected.draft &&
          waiting.length === 0)) ? (
        <section
          aria-label={selected.name ?? selected.id}
          className="flex min-h-0 min-w-0 flex-col"
        >
          <OlxBatchPartDetail
            key={selected.id}
            row={selected}
            partHref={`${partsHref}/${encodeURIComponent(selected.id)}/olx`}
            onNavigate={onNavigate}
            {...partDetail}
          />
        </section>
      ) : (
        <section
          aria-label={
            selected ? (selected.name ?? selected.id) : t('partsList')
          }
          className="grid min-w-0 content-start gap-4 overflow-y-auto p-4"
        >
          {selected && group ? (
            <>
              <header className="grid min-w-0 gap-1.5">
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                  <h3 className="rz-strong m-0 min-w-0 flex-1 break-words text-base font-semibold">
                    {selected.name ?? selected.id}
                  </h3>
                  <StatusPill tone={group.tone}>{t(group.heading)}</StatusPill>
                </div>
                {selected.advertId && (
                  <span className="rz-caption">
                    {t('advert', { id: selected.advertId })}
                  </span>
                )}
              </header>
              {issues.length > 0 && (
                <div className="grid gap-1.5">
                  <span className="rz-label">{t('issuesTitle')}</span>
                  <ul role="list" className="m-0 grid list-none gap-1.5 p-0">
                    {issues.map((issue) => (
                      <li
                        key={issue}
                        className="flex items-start gap-2 break-words text-sm"
                      >
                        <CircleAlert
                          aria-hidden
                          className={cn(
                            'mt-0.5 size-4 shrink-0',
                            selected.status === 'failed'
                              ? 'text-state-danger'
                              : 'text-state-warn',
                          )}
                        />
                        <span className="min-w-0">{issue}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {selected.status === 'ready' ? (
                <Notice tone="info">{t('readyDetail')}</Notice>
              ) : selected.status === 'blocked' && waiting.length > 0 ? (
                <p className="rz-caption m-0">{t('fixAfterCheck')}</p>
              ) : selected.status === 'replacement' && selected.replacement ? (
                <OlxReplacementDraft
                  key={selected.id}
                  publication={selected.replacement}
                  accountId={partDetail.accountId}
                  disabled={busy || partDetail.disabled}
                  onPendingChange={partDetail.onPendingChange}
                  onSaved={partDetail.onSaved}
                />
              ) : selected.status === 'linked' ? (
                <p className="rz-caption m-0">{t('linkedDetail')}</p>
              ) : selected.status === 'failed' && selected.retryableRead ? (
                <Notice tone="warn">{t('retryReadHint')}</Notice>
              ) : selected.status === 'blocked' ||
                selected.status === 'failed' ||
                selected.status === 'payment' ||
                selected.status === 'pending' ||
                selected.status === 'skipped' ? (
                <Notice
                  tone={selected.status === 'failed' ? 'danger' : 'warn'}
                  action={
                    busy ? undefined : (
                      <Button asChild size="sm">
                        <Link
                          to={`${partsHref}/${encodeURIComponent(selected.id)}/olx`}
                          onClick={onNavigate}
                        >
                          {t('queueRepairOpenPart')}
                        </Link>
                      </Button>
                    )
                  }
                >
                  {t(
                    selected.status === 'blocked' ? 'fixInPart' : 'checkInPart',
                  )}
                </Notice>
              ) : null}
            </>
          ) : (
            <div aria-busy="true" className="grid min-w-0 content-start gap-4">
              <div
                aria-hidden
                className="flex items-start justify-between gap-3"
              >
                <Skeleton className="h-5 w-3/5" />
                <Skeleton className="h-5 w-24" />
              </div>
              <div aria-hidden className="grid grid-cols-4 gap-2">
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton
                    key={index}
                    className="aspect-[4/3] h-auto w-full"
                  />
                ))}
              </div>
              {Array.from({ length: 3 }, (_, index) => (
                <div aria-hidden key={index} className="grid gap-2">
                  <Skeleton className="w-2/5" />
                  <Skeleton className="h-control w-full" />
                </div>
              ))}
              <p className="rz-caption m-0">{t('detailLoading')}</p>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
