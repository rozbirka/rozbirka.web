import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, LoaderCircle, PackagePlus } from 'lucide-react'
import { normalizeApiProblem } from '@/api/errors'
import {
  olxLiveApi,
  type OlxAdvert,
  type OlxImportAdvert,
  type OlxImportJob,
} from '@/api/olx-live'
import { Link } from 'react-router'
import {
  Amount,
  Button,
  Field,
  Notice,
  QuantityStepper,
  RecordIdentity,
  SectionPanel,
  StatusPill,
} from '@/components/app'
import { useFormat, useT } from '@/i18n'
import { cn } from '@/lib/utils'
import { tenantRequestScope } from '../tenant-request-scope'
import {
  OlxAdvertDetailsLoader,
  OlxAdvertDetailsPlaceholder,
  type OlxAdvertDetailsRead,
} from './OlxAdvertDetailsPanel'
import {
  OlxImportPartPreview,
  OlxImportPartSkeleton,
  OlxImportPartSummary,
  OlxImportStock,
} from './OlxImportPartPreview'
import {
  olxImportFailure,
  olxImportMessages,
  type ImportMessage,
} from './olx-import-messages'

const maxQuantity = 2_147_483_647

interface ImportFormActions {
  onBack: () => void
  /** Names the button that leaves the form; «Назад» by default. */
  backLabel?: string | undefined
  onPendingChange: (pending: boolean) => void
}

export function OlxImportPartForm({
  accountId,
  advert,
  read,
  actionsTarget,
  accountingCurrency,
  onImported,
  ...actions
}: ImportFormActions & {
  accountId: string
  advert: OlxAdvert
  read: OlxAdvertDetailsRead
  actionsTarget: HTMLDivElement | null
  accountingCurrency: string | null
  onImported: (result: OlxImportAdvert) => void
}) {
  const t = useT(olxImportMessages)
  const { details } = read
  const differentCurrency = Boolean(
    details && currencyDiffers(details.advert, accountingCurrency),
  )
  return (
    <OlxImportForm
      {...actions}
      summary={(quantity) => (
        <>
          {details ? (
            <OlxImportPartPreview
              details={details}
              differentCurrency={differentCurrency}
            />
          ) : (
            <OlxAdvertDetailsPlaceholder read={read}>
              <OlxImportPartSkeleton />
            </OlxAdvertDetailsPlaceholder>
          )}
          {!read.failed && <OlxImportStock quantity={quantity} />}
        </>
      )}
      actionsTarget={actionsTarget}
      submitDisabled={!details}
      quantityLabel={t('quantity')}
      failure="failed"
      run={async (quantity, signal) => {
        const result = await olxLiveApi.importAdvert(
          advert.id,
          { expectedAccountId: accountId, quantity },
          { signal },
        )
        if (!signal.aborted) onImported(result)
      }}
    />
  )
}

export function OlxImportBatchForm({
  accountId,
  adverts,
  fillMissingFields,
  actionsTarget,
  accountingCurrency,
  queueHref,
  onStarted,
  ...actions
}: ImportFormActions & {
  accountId: string
  adverts: OlxAdvert[]
  fillMissingFields?: boolean
  /** Where a person sees an import that is already running. */
  queueHref?: string | undefined
  actionsTarget: HTMLDivElement | null
  accountingCurrency: string | null
  onStarted: (job: OlxImportJob) => void
}) {
  const t = useT(olxImportMessages)
  const { number } = useFormat()
  const [openPart, setOpenPart] = useState<string | null>(
    adverts[0]?.id ?? null,
  )
  const previewId = useId()
  const operations = useRef(new Map<string, string>())
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  return (
    <OlxImportForm
      {...actions}
      actionsTarget={actionsTarget}
      summary={() => !fillMissingFields && <OlxImportStock compact />}
      footerSummary={
        !fillMissingFields && (
          <span className="rz-caption">
            {t('requestedQuantity')}:{' '}
            <span className="rz-mono text-app-ink">
              {number(
                adverts.reduce(
                  (total, { id }) => total + (quantities[id] ?? 1),
                  0,
                ),
              )}
            </span>
          </span>
        )
      }
      errorAction={(error) =>
        error === 'batchInProgress' && queueHref ? (
          <Button asChild size="sm">
            <Link to={queueHref}>{t('queueLink')}</Link>
          </Button>
        ) : undefined
      }
      additionalFields={
        <SectionPanel
          title={t('selectedParts')}
          aside={<span className="rz-mono">{number(adverts.length)}</span>}
          headingLevel={3}
        >
          <ul className="divide-app-line -mx-4 -my-3 m-0 list-none divide-y p-0">
            {adverts.map((advert) => {
              const title = advert.linkedPart?.partName ?? advert.title
              const open = openPart === advert.id
              const bodyId = `${previewId}-${advert.id}`
              const otherCurrency = currencyDiffers(advert, accountingCurrency)
              if (fillMissingFields) {
                return (
                  <li key={advert.id} className="min-w-0 px-4 py-2.5">
                    <RecordIdentity title={title} />
                  </li>
                )
              }
              return (
                <li key={advert.id} className="min-w-0">
                  <div className="flex min-w-0 items-center gap-2.5 py-2 pr-3 pl-2">
                    <Button
                      variant="quiet"
                      className="h-auto min-w-0 flex-1 justify-start gap-2.5 px-2 py-1 text-left font-normal"
                      aria-expanded={open}
                      aria-controls={bodyId}
                      onClick={() => setOpenPart(open ? null : advert.id)}
                    >
                      <ChevronDown
                        aria-hidden
                        className={cn(
                          'text-app-muted shrink-0 transition-transform motion-reduce:transition-none',
                          open && 'rotate-180',
                        )}
                      />
                      <span className="grid min-w-0 gap-0.5">
                        <span className="text-app-ink truncate font-medium">
                          {title}
                        </span>
                        <span className="rz-caption flex flex-wrap items-center gap-x-1.5">
                          <span className="rz-mono">№ {advert.id}</span>
                          {advert.price != null && (
                            <>
                              <span aria-hidden>·</span>
                              <span className="rz-mono">
                                <Amount
                                  value={advert.price}
                                  currency={advert.currency ?? null}
                                />
                              </span>
                            </>
                          )}
                          {otherCurrency && (
                            <StatusPill tone="warn">
                              {t('priceSkipped')}
                            </StatusPill>
                          )}
                        </span>
                      </span>
                    </Button>
                    <QuantityStepper
                      className="h-7 shrink-0 [&_button]:w-7 [&_input]:w-10"
                      label={t('itemQuantity', { title })}
                      min={1}
                      max={maxQuantity}
                      value={quantities[advert.id] ?? 1}
                      onChange={(value) =>
                        setQuantities((previous) => ({
                          ...previous,
                          [advert.id]: value,
                        }))
                      }
                    />
                  </div>
                  <div
                    id={bodyId}
                    hidden={!open}
                    className="rz-inset mx-3 mb-3 ml-11 py-2"
                  >
                    {open && (
                      <OlxAdvertDetailsLoader
                        id={advert.id}
                        accountId={accountId}
                      >
                        {(read) =>
                          read.details ? (
                            <OlxImportPartSummary details={read.details} />
                          ) : (
                            <OlxAdvertDetailsPlaceholder read={read}>
                              <OlxImportPartSkeleton compact />
                            </OlxAdvertDetailsPlaceholder>
                          )
                        }
                      </OlxAdvertDetailsLoader>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </SectionPanel>
      }
      differentCurrency={
        !fillMissingFields &&
        adverts.some((advert) => currencyDiffers(advert, accountingCurrency))
      }
      {...(fillMissingFields
        ? { confirmation: t('completeConfirmation') }
        : {})}
      submitLabel={fillMissingFields ? t('completeImport') : undefined}
      failure="batchFailed"
      run={async (_quantity, signal) => {
        const items = adverts.map(({ id }) => ({
          advertId: id,
          quantity: quantities[id] ?? 1,
          ...(fillMissingFields ? { fillMissingFields: true } : {}),
        }))
        const key = JSON.stringify(items)
        const operationId = operations.current.get(key) ?? crypto.randomUUID()
        operations.current.set(key, operationId)
        const job = await olxLiveApi.startImportJob(
          {
            operationId,
            expectedAccountId: accountId,
            items,
          },
          { signal },
        )
        if (!signal.aborted) onStarted(job)
      }}
    />
  )
}

function currencyDiffers(advert: OlxAdvert, currency: string | null) {
  return Boolean(
    advert.price &&
    currency &&
    advert.currency &&
    currency.toUpperCase() !== advert.currency.toUpperCase(),
  )
}

function OlxImportForm({
  summary,
  footerSummary,
  errorAction,
  additionalFields,
  differentCurrency = false,
  confirmation,
  quantityLabel,
  submitLabel,
  submitDisabled = false,
  actionsTarget,
  failure,
  run,
  onBack,
  backLabel,
  onPendingChange,
}: ImportFormActions & {
  summary?: (quantity: ReactNode) => ReactNode
  /** Sits at the start of the action row: a total the actions commit. */
  footerSummary?: ReactNode
  errorAction?: (error: ImportMessage) => ReactNode
  additionalFields?: ReactNode
  differentCurrency?: boolean
  confirmation?: string
  quantityLabel?: string | undefined
  submitLabel?: string | undefined
  submitDisabled?: boolean
  actionsTarget?: HTMLDivElement | null
  failure: ImportMessage
  run: (quantity: number, signal: AbortSignal) => Promise<void>
}) {
  const t = useT(olxImportMessages)
  const formId = useId()
  const [quantity, setQuantity] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ImportMessage | null>(null)
  const mutation = useRef<AbortController | null>(null)

  useEffect(
    () => () => {
      if (mutation.current) {
        mutation.current.abort()
        onPendingChange(false)
      }
    },
    [onPendingChange],
  )

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitDisabled || mutation.current) return

    const controller = new AbortController()
    const signal = AbortSignal.any([
      controller.signal,
      tenantRequestScope.signal,
    ])
    mutation.current = controller
    setBusy(true)
    onPendingChange(true)
    setError(null)
    try {
      await run(quantity, signal)
    } catch (problem) {
      if (!signal.aborted) {
        setError(olxImportFailure(normalizeApiProblem(problem).code, failure))
      }
    } finally {
      mutation.current = null
      if (!signal.aborted) {
        setBusy(false)
        onPendingChange(false)
      }
    }
  }

  const quantityField = quantityLabel && (
    <Field label={quantityLabel} hint={t('quantityHint')}>
      <QuantityStepper
        label={quantityLabel}
        min={1}
        max={maxQuantity}
        value={quantity}
        onChange={setQuantity}
      />
    </Field>
  )
  const actions = (
    <>
      <Button variant="quiet" onClick={onBack} disabled={busy}>
        {backLabel ?? t('back')}
      </Button>
      <Button
        variant="primary"
        type="submit"
        form={formId}
        aria-busy={busy}
        disabled={busy || submitDisabled}
      >
        {busy ? (
          <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
        ) : (
          <PackagePlus aria-hidden />
        )}
        {submitLabel ?? t('importToStock')}
      </Button>
    </>
  )
  const errorNotice = error && (
    <Notice tone="danger" action={errorAction?.(error)}>
      {t(error)}
    </Notice>
  )

  return (
    <form
      id={formId}
      className="grid min-w-0 gap-3"
      onSubmit={(event) => void submit(event)}
    >
      <fieldset disabled={busy} className="m-0 grid min-w-0 gap-3 border-0 p-0">
        {summary ? summary(quantityField) : quantityField}
        {additionalFields}
      </fieldset>
      {differentCurrency && <Notice>{t('differentCurrency')}</Notice>}
      {!actionsTarget && errorNotice}
      {confirmation && <p className="rz-caption m-0">{confirmation}</p>}
      {actionsTarget ? (
        createPortal(
          <div className="grid w-full min-w-0 gap-2">
            {errorNotice}
            <div className="flex flex-wrap items-center justify-end gap-2">
              {footerSummary && <div className="mr-auto">{footerSummary}</div>}
              {actions}
            </div>
          </div>,
          actionsTarget,
        )
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {footerSummary && <div className="mr-auto">{footerSummary}</div>}
          {actions}
        </div>
      )}
    </form>
  )
}
