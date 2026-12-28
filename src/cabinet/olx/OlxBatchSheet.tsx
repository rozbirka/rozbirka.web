import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { LoaderCircle } from 'lucide-react'
import { Link } from 'react-router'
import { normalizeApiProblem } from '@/api/errors'
import { olxApi, type OlxConnection } from '@/api/olx'
import {
  olxLiveApi,
  type OlxAttribute,
  type OlxCategory,
  type OlxLivePublication,
  type OlxPrepareContent,
  type OlxPreview,
  type OlxPublicationJob,
  type StartOlxPublicationJob,
} from '@/api/olx-live'
import {
  Button,
  ConfirmDialog,
  Field,
  Notice,
  SectionPanel,
  Segmented,
  SelectPicker,
  Sheet,
  SkeletonFields,
  TextInput,
} from '@/components/app'
import { commonMessages, useLocale, useT } from '@/i18n'
import { tenantRequestScope } from '../tenant-request-scope'
import { OlxAttributeField } from './OlxAttributeField'
import type { OlxBatchFixField } from './OlxBatchPartEditor'
import { OlxBatchPublishSplit } from './OlxBatchPublishSplit'
import { olxBatchMessages, olxBatchStopMessage } from './olx-batch-messages'
import { defaultSplitRow, orderedSplitRows } from './olx-batch-split'
import { createBatchReads } from './olx-batch-reads'
import { retryOlxRead, transientReadMessage } from './olx-batch-retry'
import { createBatchAutofill } from './olx-draft-autofill'
import { olxIssueKeys, olxLiveMessages } from './olx-live-messages'
import { olxPublicationMessages } from './olx-publication-messages'
import {
  canPrepareOlxDraft,
  emptyOlxContent,
  hasAttributeValue,
} from './olx-prepare-content'

export type OlxBatchMode = 'category' | 'publish'
export interface OlxBatchPart {
  id: string
  name: string | undefined
  /** Shown next to the price in the list, when the table row had one. */
  oem?: string | null
  expectedAdvertId?: string
}

type Status =
  | 'ready'
  | 'blocked'
  | 'replacement'
  | 'linked'
  | 'pending'
  | 'payment'
  | 'submitted'
  | 'assigned'
  | 'withdrawn'
  | 'excluded'
  | 'included'
  | 'failed'
  | 'skipped'
  | 'queued'

export interface OlxBatchResult extends OlxBatchPart {
  status: Status
  replacement?: OlxLivePublication
  advertId?: string | null
  issues?: string[]
  retryableRead?: boolean
  fixField?: OlxBatchFixField
  suggestedDescription?: string
  ready?: { content: OlxPrepareContent; revision: string | null; save: boolean }
  /** What the check found missing, by OLX field, to show just those fields. */
  problems?: { code: string; field: string }[]
  /** The prepared draft of a part that needs data and can be fixed here. */
  draft?: { content: OlxPrepareContent; revision: string | null }
  /** What the advert will show, from the same check that found it ready. */
  preview?: Pick<OlxPreview, 'part' | 'category'>
}

interface State {
  rows: OlxBatchResult[]
  complete: boolean
}
type Action = 'assign' | 'check'
// Core enforces the same limit when it accepts a publication job.
const maxPublicationJobParts = 100
type Message = keyof typeof olxBatchMessages.uk
interface Setup {
  account: OlxConnection
  categories: OlxCategory[]
}

const resultGroups = [
  {
    status: 'submitted',
    heading: 'submittedGroup',
    caption: 'submittedHint',
    badge: 'processing',
    badgeClass: 'text-state-info',
  },
  { status: 'replacement', heading: 'replacementGroup' },
  { status: 'assigned', heading: 'assigned' },
  { status: 'withdrawn', heading: 'withdrawnGroup' },
  { status: 'excluded', heading: 'excludedGroup' },
  { status: 'included', heading: 'includedGroup' },
  { status: 'blocked', heading: 'blockedGroup', action: 'fix' },
  {
    status: 'linked',
    heading: 'linkedGroup',
    badge: 'unchanged',
    badgeClass: 'text-app-muted',
  },
  { status: 'failed', heading: 'failedGroup', action: 'details' },
  { status: 'payment', heading: 'paymentGroup', action: 'details' },
  { status: 'pending', heading: 'pending', action: 'details' },
  { status: 'skipped', heading: 'skipped', action: 'details' },
  { status: 'queued', heading: 'jobQueued' },
  { status: 'ready', heading: 'readyGroup' },
] as const satisfies readonly {
  status: Status
  heading: Message
  caption?: Message
  badge?: Message
  badgeClass?: string
  action?: Message
}[]

function canWrite(account: OlxConnection | undefined) {
  return (
    account?.writesAvailable === true &&
    account.scope?.split(' ').includes('write') === true
  )
}

export function OlxBatchSheet({
  initialMode,
  parts,
  partsHref,
  reconciledAccountId,
  expectedAccountId,
  onChanged,
  onJobStarted,
  onClose,
  returnFocus,
}: {
  initialMode: OlxBatchMode
  parts: readonly OlxBatchPart[]
  partsHref: string
  reconciledAccountId?: string
  expectedAccountId?: string
  onChanged: () => void
  onJobStarted: (job: OlxPublicationJob, review: OlxBatchResult[]) => void
  onClose: () => void
  returnFocus: () => void
}) {
  const { locale } = useLocale()
  const t = useT(olxBatchMessages)
  const tl = useT(olxLiveMessages)
  const tp = useT(olxPublicationMessages)
  const tc = useT(commonMessages)
  const [mode, setMode] = useState(initialMode)
  const [setup, setSetup] = useState<Setup | null>(null)
  const [setupError, setSetupError] = useState<Message | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [categoryId, setCategoryId] = useState('')
  const [attributeCatalog, setAttributeCatalog] = useState<{
    categoryId: string
    items: OlxAttribute[] | null
  } | null>(null)
  const [attributeAttempt, setAttributeAttempt] = useState(0)
  const [sharedAttributes, setSharedAttributes] = useState<
    OlxPrepareContent['attributes']
  >({})
  const [waitingRequests, setWaitingRequests] = useState(0)
  function onBatchWait(waiting: boolean) {
    setWaitingRequests((count) => count + (waiting ? 1 : -1))
  }

  function createReview(signal: AbortSignal) {
    const reads = createBatchReads(signal, onBatchWait)
    return {
      reads,
      autofill: createBatchAutofill(signal, locale, reads),
      // Only these parts depend on the shared seller selector.
      defaults: new Map<string, OlxPrepareContent>(),
    }
  }
  type Review = ReturnType<typeof createReview>
  const [review, setReview] = useState<Review | null>(null)
  const [sellerType, setSellerType] = useState('')
  const [showSellerType, setShowSellerType] = useState(false)
  const [state, setState] = useState<State | null>(null)
  const [busy, setBusy] = useState<Action | 'start' | 'recheck' | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // A ready part can still be edited from its preview before publishing.
  const [readyEditing, setReadyEditing] = useState(false)
  const [fixSaving, setFixSaving] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [startError, setStartError] = useState<Message | null>(null)
  const startRequest = useRef<StartOlxPublicationJob | null>(null)
  const preparedRevisions = useRef(new Map<string, string>())
  const [stop, setStop] = useState<Message | null>(null)
  const scope = useRef<AbortSignal | null>(null)
  const working = useRef(false)
  const resultBody = useRef<HTMLDivElement>(null)
  const ready = state?.rows.filter((row) => row.status === 'ready') ?? []
  const exceedsJobLimit = ready.length > maxPublicationJobParts
  const canPublish = canWrite(setup?.account)
  const categoryDetails =
    attributeCatalog?.categoryId === categoryId ? attributeCatalog : null
  const batchAttributes = categoryDetails?.items?.filter(
    (attribute) => attribute.values.length > 0,
  )
  const result = Boolean(state?.complete)
  const reviewRows = state?.rows ?? []
  const selectedRow =
    reviewRows.find((row) => row.id === selectedId) ??
    defaultSplitRow(reviewRows)
  const splitLayout = mode === 'publish' && !result && Boolean(setup)
  const checking = busy === 'check'
  // Names are known from the selection, so unchecked parts are listed at once.
  const waiting = checking
    ? parts
        .filter((part) => !reviewRows.some((row) => row.id === part.id))
        .map((part) => ({ id: part.id, name: part.name }))
    : []

  useEffect(() => {
    if (mode !== 'category' || !categoryId || result) return
    const controller = new AbortController()
    const signal = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    void olxLiveApi.attributes(Number(categoryId), { signal }).then(
      (items) => {
        if (!signal.aborted) setAttributeCatalog({ categoryId, items })
      },
      () => {
        if (!signal.aborted) setAttributeCatalog({ categoryId, items: null })
      },
    )
    return () => controller.abort()
  }, [categoryId, attributeAttempt, mode, result])

  function changeCategory(value: string) {
    if (value === categoryId) return
    setCategoryId(value)
    setAttributeCatalog(null)
    setSharedAttributes({})
  }

  function previewIssue(issue: OlxPreviewIssue) {
    const key = olxIssueKeys.find((code) => code === issue.code)
    if (!key) return tl('checkIssue')
    if (key === 'attribute_required' && issue.field === 'state')
      return tl('missingState')
    if (
      key === 'attribute_required' ||
      key === 'attribute_invalid' ||
      key === 'attribute_unknown'
    )
      return `${tl(key)} (${issue.field})`
    return tl(key)
  }

  async function previewRow(
    part: OlxBatchPart,
    publication: OlxLivePublication,
    defaultSellerType: string,
    signal: AbortSignal,
    check: Review,
  ): Promise<OlxBatchResult> {
    if (publication.excluded)
      return {
        ...part,
        advertId: publication.advertId ?? null,
        status: 'excluded',
      }
    if (!canPrepareOlxDraft(publication))
      return {
        ...part,
        advertId: publication.advertId ?? null,
        status: publication.canReplace
          ? 'replacement'
          : publication.advertId
            ? 'linked'
            : 'pending',
        ...(publication.canReplace ? { replacement: publication } : {}),
      }

    const current = publication.content ?? emptyOlxContent
    const prepared =
      check.defaults.get(part.id) ??
      (publication.canWrite ? await check.autofill(part.id, current) : current)
    if (!current.advertiserType) check.defaults.set(part.id, prepared)
    signal.throwIfAborted()
    const content = {
      ...prepared,
      advertiserType: current.advertiserType || defaultSellerType,
    }
    const preview = await check.reads.preview(part.id, content)
    signal.throwIfAborted()
    const issues = preview.issues
    if (issues.some(({ code }) => code === 'advertiser_required'))
      setShowSellerType(true)
    const row = {
      id: part.id,
      name: preview.part.title,
      ...(part.oem ? { oem: part.oem } : {}),
    }
    if (issues.length > 0) {
      let fixField: OlxBatchFixField | undefined
      if (publication.canWrite && preview.part.status === 'available') {
        if (issues.some(({ code }) => code === 'price_required'))
          fixField = 'price'
        else if (issues.some(({ code }) => code === 'description_length'))
          fixField = 'description'
      }
      const editable =
        publication.canWrite && preview.part.status === 'available'
      return {
        ...row,
        status: 'blocked',
        issues: issues.map(previewIssue),
        problems: issues.map(({ code, field }) => ({ code, field })),
        ...(editable
          ? {
              draft: { content, revision: publication.revision ?? null },
              preview: {
                part: preview.part,
                ...(preview.category ? { category: preview.category } : {}),
              },
            }
          : {}),
        ...(fixField ? { fixField } : {}),
        ...(fixField === 'description' && !current.publicDescription?.trim()
          ? { suggestedDescription: content.publicDescription }
          : {}),
      }
    }
    if (!publication.canWrite)
      return { ...row, status: 'failed', issues: [t('permissionChanged')] }
    return {
      ...row,
      status: 'ready',
      preview: {
        part: preview.part,
        ...(preview.category ? { category: preview.category } : {}),
      },
      ready: {
        content,
        revision: publication.revision ?? null,
        save:
          !publication.revision ||
          prepared !== current ||
          content.advertiserType !== current.advertiserType,
      },
    }
  }

  function closeFix() {
    setFixSaving(false)
  }

  async function recheckFixedRow(part: OlxBatchPart) {
    closeFix()
    onChanged()
    const signal = scope.current
    if (!signal || signal.aborted || working.current || !review) return

    working.current = true
    review.reads.invalidate(part.id)
    review.defaults.delete(part.id)
    preparedRevisions.current.delete(part.id)
    setBusy('recheck')
    setStartError(null)
    try {
      const publication = await review.reads.publication(part.id)
      const checked = await previewRow(
        part,
        publication,
        sellerType,
        signal,
        review,
      )
      setState((current) => {
        if (!current) return current
        const rows = current.rows.map((row) =>
          row.id === part.id ? checked : row,
        )
        // Save and move on: once the part is ready, open the next one that
        // still needs data, below it first.
        const wasBlocked =
          current.rows.find((row) => row.id === part.id)?.status === 'blocked'
        if (wasBlocked && checked.status !== 'blocked') {
          const ordered = orderedSplitRows(current.rows)
          const from = ordered.findIndex((row) => row.id === part.id)
          const next = [...ordered.slice(from + 1), ...ordered.slice(0, from)]
            .map((row) => rows.find((item) => item.id === row.id))
            .find((row) => row?.status === 'blocked')
          setSelectedId(next?.id ?? part.id)
        }
        return { ...current, rows }
      })
    } catch (failure) {
      if (signal.aborted) return
      const problem = normalizeApiProblem(failure)
      const message = olxBatchStopMessage(problem)
      const transient = transientReadMessage(problem)
      if (message) setStop(message)
      setState(
        (current) =>
          current && {
            ...current,
            rows: current.rows.map((row) =>
              row.id === part.id
                ? {
                    ...part,
                    status: 'failed',
                    retryableRead: Boolean(transient),
                    issues: transient
                      ? [t(transient), t('repairCheckFailed')]
                      : [t(message ?? 'repairCheckFailed')],
                  }
                : row,
            ),
          },
      )
    } finally {
      working.current = false
      if (!signal.aborted) setBusy(null)
    }
  }

  async function run(
    action: Action,
    connection = setup,
    changedSellerType?: string,
  ) {
    const signal = scope.current
    const expectedAccountId = connection?.account.accountId
    if (!signal || signal.aborted || !expectedAccountId || working.current)
      return
    const category = connection.categories.find(
      ({ id }) => String(id) === categoryId,
    )
    if (action === 'assign' && (!category || !categoryDetails)) return
    if (action !== 'assign' && !canWrite(connection?.account)) return
    if (parts.length === 0) return
    const reuse =
      changedSellerType !== undefined &&
      review &&
      !startRequest.current &&
      !preparedRevisions.current.size
        ? review
        : null
    const check = reuse ?? createReview(signal)
    setReview(check)
    const previous = new Map(
      reuse ? state?.rows.map((row) => [row.id, row]) : [],
    )
    startRequest.current = null
    preparedRevisions.current.clear()
    setStartError(null)

    working.current = true
    setConfirm(false)
    setBusy(action)
    setStop(null)
    let changed = false
    let halt = false
    const results = new Map<string, OlxBatchResult>()
    setState({ rows: [...results.values()], complete: false })
    const options = { ...check.reads.options, expectedAccountId }
    const commonValues = Object.entries(sharedAttributes).filter(([, values]) =>
      hasAttributeValue(values),
    )

    for (const candidate of parts) {
      if (signal.aborted) break
      const unchanged = previous.get(candidate.id)
      if (unchanged && !check.defaults.has(candidate.id)) {
        results.set(candidate.id, unchanged)
        continue
      }
      let part = { ...candidate }
      let result: OlxBatchResult
      try {
        if (halt) result = { ...part, status: 'skipped' }
        else {
          if (!part.name)
            part = {
              ...part,
              name: await check.reads.part(part.id).then(
                (item) => item.name,
                () => undefined,
              ),
            }
          const publication = await check.reads.publication(part.id)
          const current = publication.content ?? emptyOlxContent
          if (action === 'check') {
            result = await previewRow(
              part,
              publication,
              changedSellerType ?? sellerType,
              signal,
              check,
            )
          } else if (!canPrepareOlxDraft(publication)) {
            result = {
              ...part,
              advertId: publication.advertId ?? null,
              status: publication.advertId ? 'linked' : 'pending',
            }
          } else if (category) {
            const sameCategory = current.categoryId === category.id
            const attributes = sameCategory ? current.attributes : {}
            const missingValues = commonValues.filter(
              ([code]) => !hasAttributeValue(attributes[code]),
            )
            if (
              !current.categoryConfirmed ||
              !sameCategory ||
              missingValues.length > 0
            ) {
              await olxLiveApi.saveDraft(
                part.id,
                {
                  ...current,
                  categoryId: category.id,
                  categoryConfirmed: true,
                  attributes: {
                    ...attributes,
                    ...Object.fromEntries(missingValues),
                  },
                },
                publication.revision ?? null,
                options,
              )
              changed = true
            }
            result = { ...part, status: 'assigned' }
          } else {
            result = { ...part, status: 'skipped' }
          }
        }
      } catch (failure) {
        if (signal.aborted) break
        const problem = normalizeApiProblem(failure)
        const message = olxBatchStopMessage(problem)
        if (message) {
          halt = true
          setStop(message)
        }
        const transient =
          action === 'check' ? transientReadMessage(problem) : undefined
        const reason = message ?? transient
        const issue = reason
          ? t(reason)
          : problem.code === 'OLX_DRAFT_CHANGED'
            ? tp('changed')
            : problem.code === 'OLX_CONTENT_INVALID' ||
                problem.code === 'OLX_INVALID_CONTENT' ||
                problem.code === 'OLX_PART_CHANGED'
              ? tp('invalid')
              : t(action === 'check' ? 'failedRead' : 'failedAction')
        result = {
          ...part,
          status: 'failed',
          retryableRead: Boolean(transient),
          issues: [issue],
        }
      }
      if (signal.aborted) break
      results.set(part.id, result)
      setState({ rows: [...results.values()], complete: false })
    }

    working.current = false
    if (signal.aborted) return
    setBusy(null)
    setState({ rows: [...results.values()], complete: action !== 'check' })
    if (changed) onChanged()
  }

  async function startJob() {
    const signal = scope.current
    const accountId = setup?.account.accountId
    if (
      !signal ||
      signal.aborted ||
      !accountId ||
      !canPublish ||
      working.current ||
      fixSaving ||
      exceedsJobLimit ||
      ready.length === 0
    )
      return
    working.current = true
    setBusy('start')
    setConfirm(false)
    setStartError(null)
    try {
      if (reconciledAccountId) {
        const current = await olxApi.connection({ signal, onBatchWait })
        if (
          current.accountId !== reconciledAccountId ||
          !current.reconciliationCompletedAt
        ) {
          setStop('connectionChanged')
          return
        }
        if (!canWrite(current)) {
          setStop('permissionChanged')
          return
        }
      }
      if (!startRequest.current) {
        const checked = []
        for (const row of ready) {
          if (!row.ready || signal.aborted) return
          let revision =
            preparedRevisions.current.get(row.id) ?? row.ready.revision
          if (row.ready.save && !preparedRevisions.current.has(row.id)) {
            const saved = await olxLiveApi.saveDraft(
              row.id,
              row.ready.content,
              revision,
              { signal, onBatchWait, expectedAccountId: accountId },
            )
            revision = saved.revision ?? null
            if (revision) preparedRevisions.current.set(row.id, revision)
          }
          if (!revision) throw new Error('Missing draft revision.')
          checked.push({ partId: row.id, revision })
        }
        startRequest.current = {
          operationId: crypto.randomUUID(),
          accountId,
          parts: checked,
        }
      }
      const job = await olxLiveApi.startPublicationJob(startRequest.current, {
        signal,
        onBatchWait,
      })
      if (!signal.aborted)
        onJobStarted(
          job,
          state?.rows.filter((row) => row.status !== 'ready') ?? [],
        )
    } catch (failure) {
      if (!signal.aborted) {
        const problem = normalizeApiProblem(failure)
        setStartError(
          problem.code === 'OLX_BATCH_IN_PROGRESS'
            ? 'jobAlreadyRunning'
            : problem.code === 'OLX_BATCH_INVALID'
              ? 'jobLimit'
              : (olxBatchStopMessage(problem) ?? 'jobStartFailed'),
        )
      }
    } finally {
      working.current = false
      if (!signal.aborted) setBusy(null)
    }
  }

  const checkInitial = useEffectEvent((connection: Setup) => {
    if (mode === 'publish') void run('check', connection)
  })

  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    scope.current = signal
    void (async () => {
      try {
        const readConnection = retryOlxRead(signal, () =>
          olxApi.connection({ signal, onBatchWait }),
        )
        const account = await readConnection()
        if (signal.aborted) return
        if (
          !account.available ||
          !account.connected ||
          account.mode !== 'oauth' ||
          !account.accountId ||
          account.reconnectRequired
        ) {
          setSetupError('connectionRequired')
          return
        }
        if (
          (expectedAccountId && account.accountId !== expectedAccountId) ||
          (reconciledAccountId &&
            (account.accountId !== reconciledAccountId ||
              !account.reconciliationCompletedAt))
        ) {
          setSetupError('connectionChanged')
          return
        }
        const categories =
          initialMode === 'category'
            ? await olxLiveApi.categories({ signal })
            : []
        if (!signal.aborted) {
          const connection = { account, categories }
          setSetup(connection)
          checkInitial(connection)
        }
      } catch (failure) {
        if (signal.aborted) return
        const problem = normalizeApiProblem(failure)
        setSetupError(
          olxBatchStopMessage(problem) ??
            transientReadMessage(problem) ??
            'failedRead',
        )
      }
    })()
    return () => controller.abort()
  }, [attempt, expectedAccountId, reconciledAccountId, initialMode])

  const blocked = !setup || Boolean(busy) || Boolean(stop)
  const progress = state?.rows.length ?? 0
  const mutationBusy = busy === 'assign' || busy === 'start' || fixSaving
  useEffect(() => {
    if (result) resultBody.current?.focus()
  }, [result])

  return (
    <Sheet
      open
      className={
        splitLayout
          ? 'sm:w-[min(900px,100vw)]'
          : mode === 'category'
            ? 'sm:w-[min(480px,100vw)]'
            : 'sm:w-[min(520px,100vw)]'
      }
      title={t(
        mode === 'category'
          ? result
            ? 'categoryResult'
            : 'assignTitle'
          : result
            ? 'result'
            : 'publishTitle',
      )}
      description={t('count', { count: parts.length })}
      pending={mutationBusy}
      onOpenChange={(open) => {
        if (!open && !mutationBusy) onClose()
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault()
        returnFocus()
      }}
      footer={
        <>
          {splitLayout && canPublish && (
            <p className="rz-caption m-0 mr-auto hidden self-center md:block">
              {t('publishHint')}
            </p>
          )}
          <Button
            disabled={mutationBusy}
            onClick={onClose}
            variant={result && mode === 'publish' ? 'primary' : 'ghost'}
          >
            {result ? t('done') : tc('cancel')}
          </Button>
          {result && mode === 'category' && !stop ? (
            <Button
              variant="primary"
              disabled={!canPublish}
              onClick={() => {
                setMode('publish')
                void run('check')
              }}
            >
              {t('reviewNext')}
            </Button>
          ) : !result && mode === 'category' ? (
            <Button
              variant="primary"
              disabled={blocked || !categoryDetails}
              onClick={() => void run('assign')}
            >
              {t('assignAction')}
            </Button>
          ) : !result ? (
            <Button
              variant="primary"
              disabled={
                blocked || fixSaving || exceedsJobLimit || ready.length === 0
              }
              onClick={() => setConfirm(true)}
            >
              {ready.length > 0 && !busy
                ? `${t('publishAction')} · ${ready.length}`
                : t('publishAction')}
            </Button>
          ) : null}
        </>
      }
    >
      <div
        ref={resultBody}
        tabIndex={-1}
        className="grid min-w-0 gap-4 outline-none"
      >
        {waitingRequests > 0 && (
          <Notice role="status" tone="info">
            {t('batchWaiting')}
          </Notice>
        )}
        {setupError ? (
          <Notice
            tone="danger"
            action={
              <Button
                onClick={() => {
                  setSetupError(null)
                  setAttempt((value) => value + 1)
                }}
              >
                {tl('retry')}
              </Button>
            }
          >
            {t(setupError)}
          </Notice>
        ) : !setup ? (
          <SkeletonFields count={2} label={tl('loading')} />
        ) : !result && mode === 'category' ? (
          <>
            <Field label={t('marketplace')}>
              <TextInput value="OLX" readOnly />
            </Field>
            <SelectPicker
              label={tl('category')}
              showLabel
              required
              disabled={blocked}
              placeholder={tl('choose')}
              value={categoryId}
              hint={t('categoryHint')}
              onValueChange={changeCategory}
              options={setup.categories.map((category) => ({
                value: String(category.id),
                label: category.path.split(' / ').join(' → ') || category.name,
              }))}
            />
            {categoryId &&
              (!categoryDetails ? (
                <SkeletonFields count={2} label={tl('loading')} />
              ) : categoryDetails.items === null ? (
                <Notice
                  tone="warn"
                  action={
                    <Button
                      disabled={blocked}
                      onClick={() => {
                        setAttributeCatalog(null)
                        setAttributeAttempt((value) => value + 1)
                      }}
                    >
                      {tl('retry')}
                    </Button>
                  }
                >
                  {t('assignAttributesError')}
                </Notice>
              ) : batchAttributes?.length ? (
                <SectionPanel
                  title={t('assignAttributes')}
                  description={t('assignAttributesHint')}
                  variant="plain"
                >
                  <div className="grid min-w-0 gap-3">
                    {batchAttributes.map((attribute) => (
                      <OlxAttributeField
                        key={attribute.code}
                        attribute={{ ...attribute, required: false }}
                        disabled={blocked}
                        value={sharedAttributes[attribute.code] ?? []}
                        onChange={(value) =>
                          setSharedAttributes((current) => ({
                            ...current,
                            [attribute.code]: value,
                          }))
                        }
                      />
                    ))}
                  </div>
                </SectionPanel>
              ) : null)}
            <Notice tone="info">{t('assignHint')}</Notice>
          </>
        ) : !result ? (
          <>
            <div className="flex min-w-0 flex-wrap items-end gap-x-6 gap-y-3">
              <div className="grid min-w-[14rem] flex-1 gap-2">
                <div className="flex min-w-0 items-center justify-between gap-3">
                  {!canPublish ? (
                    <span className="rz-strong font-semibold">OLX</span>
                  ) : state && !checking ? (
                    <span
                      className="rz-strong font-semibold"
                      aria-live="polite"
                    >
                      {t('readiness', {
                        ready: ready.length,
                        blocked: state.rows.filter(
                          (row) => row.status === 'blocked',
                        ).length,
                      })}
                    </span>
                  ) : (
                    <span
                      className="rz-strong flex items-center gap-1.5 font-semibold"
                      role="status"
                    >
                      <LoaderCircle
                        aria-hidden
                        className="size-3.5 shrink-0 motion-safe:animate-spin"
                      />
                      {t('reviewLoading')}
                    </span>
                  )}
                  {canPublish && (
                    <span className="flex items-center gap-2">
                      <span className="rz-caption rz-mono">
                        {checking || !state
                          ? t('progress', {
                              done: progress,
                              total: parts.length,
                            })
                          : `${String(ready.length)} / ${String(state.rows.length)}`}
                      </span>
                      {state && !checking && !blocked && !fixSaving && (
                        <Button
                          variant="quiet"
                          size="sm"
                          onClick={() => void run('check')}
                        >
                          {t('recheck')}
                        </Button>
                      )}
                    </span>
                  )}
                </div>
                {canPublish &&
                  (checking || !state ? (
                    <span
                      role="progressbar"
                      aria-label={t('reviewLoading')}
                      aria-valuemin={0}
                      aria-valuemax={parts.length}
                      aria-valuenow={progress}
                      className="rz-meter w-full"
                    >
                      <span
                        className="bg-state-info block h-full"
                        style={{
                          width: `${String(
                            parts.length ? (progress / parts.length) * 100 : 0,
                          )}%`,
                        }}
                      />
                    </span>
                  ) : (
                    <span
                      role="progressbar"
                      aria-label={t('readyGroup')}
                      aria-valuemin={0}
                      aria-valuemax={state.rows.length}
                      aria-valuenow={ready.length}
                      className="rz-meter w-full"
                    >
                      <span
                        className="bg-state-ok block h-full"
                        style={{
                          width: `${String(
                            state.rows.length
                              ? (ready.length / state.rows.length) * 100
                              : 0,
                          )}%`,
                        }}
                      />
                    </span>
                  ))}
              </div>
              {canPublish && (showSellerType || splitLayout) && (
                <div className="grid gap-1.5" title={t('sellerHint')}>
                  <span className="rz-label">{tl('advertiser')}</span>
                  <Segmented
                    label={tl('advertiser')}
                    name="olx-batch-seller"
                    as="toggle"
                    selectionTone="brand"
                    value={sellerType}
                    onChange={(value) => {
                      if (blocked || fixSaving || busy || value === sellerType)
                        return
                      setSellerType(value)
                      void run('check', setup, value)
                    }}
                    options={[
                      { value: 'business', label: tl('business') },
                      { value: 'private', label: tl('private') },
                    ]}
                  />
                </div>
              )}
            </div>
            {canPublish && parts.length > maxPublicationJobParts && (
              <Notice tone={exceedsJobLimit && !busy ? 'warn' : 'info'}>
                {exceedsJobLimit && !busy
                  ? t('jobLimitExceeded', {
                      ready: ready.length,
                      limit: maxPublicationJobParts,
                    })
                  : t('jobLimit')}
              </Notice>
            )}
            {canPublish ? (
              !splitLayout && <Notice tone="info">{t('publishHint')}</Notice>
            ) : (
              <Notice tone="warn">{tp('noWrite')}</Notice>
            )}
          </>
        ) : null}
        {startError && <Notice tone="danger">{t(startError)}</Notice>}
        {stop && (
          <Notice tone="warn" role="alert">
            {t(stop)}
          </Notice>
        )}
        {busy && !(splitLayout && checking) && (
          <p className="rz-caption m-0" role="status">
            {busy === 'start'
              ? t('jobStarting')
              : busy === 'recheck'
                ? t('repairChecking')
                : t('progress', { done: progress, total: parts.length })}
          </p>
        )}
        {state &&
          (state.rows.length > 0 || (splitLayout && checking)) &&
          (splitLayout && review ? (
            <OlxBatchPublishSplit
              rows={state.rows}
              waiting={waiting}
              selected={selectedRow}
              partsHref={partsHref}
              busy={busy === 'start' || busy === 'recheck' || fixSaving}
              onSelect={(row) => {
                setSelectedId(row.id)
                setReadyEditing(false)
              }}
              partDetail={{
                reads: review.reads,
                accountId: setup?.account.accountId ?? undefined,
                editing: readyEditing,
                disabled: Boolean(busy) || fixSaving,
                onEdit: () => setReadyEditing(true),
                onCancel: () => setReadyEditing(false),
                onSaved: () => {
                  setReadyEditing(false)
                  if (selectedRow) void recheckFixedRow(selectedRow)
                },
                onPendingChange: setFixSaving,
              }}
              onNavigate={onClose}
            />
          ) : (
            <OlxBatchResults
              rows={state.rows}
              partsHref={partsHref}
              busy={Boolean(busy) || fixSaving}
              onNavigate={onClose}
            />
          ))}
      </div>
      <ConfirmDialog
        open={confirm && !exceedsJobLimit}
        title={t('confirmTitle')}
        consequence={t('confirmText', { count: ready.length })}
        confirmLabel={t('publishAction')}
        destructive={false}
        onOpenChange={setConfirm}
        onConfirm={() => void startJob()}
      />
    </Sheet>
  )
}

export function OlxBatchResults({
  rows,
  partsHref,
  busy,
  onNavigate,
  repair,
}: {
  rows: OlxBatchResult[]
  partsHref: string
  busy: boolean
  onNavigate?: () => void
  repair?: {
    activeId: string | undefined
    onOpen: (row: OlxBatchResult) => void
    editor: ReactNode
  }
}) {
  const t = useT(olxBatchMessages)
  return (
    <div className="grid min-w-0 gap-4">
      {resultGroups.map((group) => {
        const items = rows.filter((row) => row.status === group.status)
        if (items.length === 0) return null
        return (
          <SectionPanel
            key={group.status}
            title={`${t(group.heading)} · ${items.length}`}
            variant="plain"
            className="border-b-0 [&>header]:pt-0 [&>div]:pb-0 [&>div]:pt-3"
          >
            <ul
              role="list"
              className="divide-app-line m-0 list-none divide-y rounded-control border border-app-line bg-app-sheet-field p-0"
            >
              {items.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2"
                >
                  <div className="grid min-w-0 flex-[1_1_10rem] gap-0.5">
                    <span className="rz-strong break-words">
                      {row.name ?? row.id}
                    </span>
                    {row.advertId && (
                      <span className="rz-caption">
                        {t('advert', { id: row.advertId })}
                      </span>
                    )}
                    {row.issues && row.issues.length > 0 && (
                      <div className="rz-caption grid gap-0.5">
                        {[...new Set(row.issues)].map((issue) => (
                          <p className="m-0 break-words" key={issue}>
                            {issue}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                  {'badge' in group && (
                    <span className={`font-semibold ${group.badgeClass}`}>
                      {t(group.badge)}
                    </span>
                  )}
                  {repair && row.fixField && !busy ? (
                    <Button
                      size="sm"
                      variant="quiet"
                      className="text-brand-text"
                      aria-label={`${t('fix')} · ${row.name ?? row.id}`}
                      aria-expanded={repair.activeId === row.id}
                      disabled={repair.activeId !== undefined}
                      onClick={() => repair.onOpen(row)}
                    >
                      {t('fix')}
                    </Button>
                  ) : (
                    'action' in group &&
                    !busy && (
                      <Button
                        asChild
                        size="sm"
                        variant="quiet"
                        className={
                          group.status === 'failed'
                            ? 'text-state-danger'
                            : 'text-brand-text'
                        }
                      >
                        <Link
                          to={`${partsHref}/${encodeURIComponent(row.id)}/olx`}
                          aria-label={`${t(group.action)} · ${row.name ?? row.id}`}
                          onClick={onNavigate}
                        >
                          {t(group.action)}
                        </Link>
                      </Button>
                    )
                  )}
                  {repair?.activeId === row.id && (
                    <div className="w-full min-w-0">{repair.editor}</div>
                  )}
                </li>
              ))}
            </ul>
            {'caption' in group && (
              <p className="rz-caption m-0">{t(group.caption)}</p>
            )}
          </SectionPanel>
        )
      })}
    </div>
  )
}

type OlxPreviewIssue = Awaited<
  ReturnType<typeof olxLiveApi.preview>
>['issues'][number]
