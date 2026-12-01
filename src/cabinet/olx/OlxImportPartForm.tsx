import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { LoaderCircle } from 'lucide-react'
import { normalizeApiProblem } from '@/api/errors'
import {
  olxLiveApi,
  type OlxAdvert,
  type OlxImportAdvert,
  type OlxImportJob,
} from '@/api/olx-live'
import {
  Amount,
  Button,
  Field,
  Notice,
  QuantityStepper,
  RecordIdentity,
} from '@/components/app'
import { useT } from '@/i18n'
import { tenantRequestScope } from '../tenant-request-scope'
import {
  olxImportFailure,
  olxImportMessages,
  type ImportMessage,
} from './olx-import-messages'

const maxQuantity = 2_147_483_647

interface ImportFormActions {
  onBack: () => void
  onPendingChange: (pending: boolean) => void
}

export function OlxImportPartForm({
  accountId,
  advert,
  accountingCurrency,
  onImported,
  ...actions
}: ImportFormActions & {
  accountId: string
  advert: OlxAdvert
  accountingCurrency: string | null
  onImported: (result: OlxImportAdvert) => void
}) {
  const t = useT(olxImportMessages)
  return (
    <OlxImportForm
      {...actions}
      summary={<AdvertSummary advert={advert} />}
      differentCurrency={currencyDiffers(advert, accountingCurrency)}
      confirmation={t('confirmation', { id: advert.id })}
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
  accountingCurrency,
  onStarted,
  ...actions
}: ImportFormActions & {
  accountId: string
  adverts: OlxAdvert[]
  fillMissingFields?: boolean
  accountingCurrency: string | null
  onStarted: (job: OlxImportJob) => void
}) {
  const t = useT(olxImportMessages)
  const operations = useRef(new Map<string, string>())
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  return (
    <OlxImportForm
      {...actions}
      additionalFields={(defaultQuantity) => (
        <ul className="m-0 grid max-h-64 list-none divide-y divide-app-line overflow-auto p-0">
          {adverts.map((advert) => (
            <li
              key={advert.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2"
            >
              <AdvertSummary advert={advert} />
              {!fillMissingFields && (
                <div
                  role="group"
                  aria-label={t('itemQuantity', { id: advert.id })}
                >
                  <QuantityStepper
                    label={t('itemQuantity', { id: advert.id })}
                    min={1}
                    max={maxQuantity}
                    value={quantities[advert.id] ?? defaultQuantity}
                    onChange={(value) =>
                      setQuantities((previous) => ({
                        ...previous,
                        [advert.id]: value,
                      }))
                    }
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      differentCurrency={
        !fillMissingFields &&
        adverts.some((advert) => currencyDiffers(advert, accountingCurrency))
      }
      confirmation={t(
        fillMissingFields ? 'completeConfirmation' : 'batchConfirmation',
        { count: adverts.length },
      )}
      quantityLabel={fillMissingFields ? undefined : t('batchQuantity')}
      submitLabel={fillMissingFields ? t('completeImport') : undefined}
      quantityHint={t('batchQuantityHint')}
      failure="batchFailed"
      run={async (quantity, signal) => {
        const items = adverts.map(({ id }) => ({
          advertId: id,
          quantity: quantities[id] ?? quantity,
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

function AdvertSummary({ advert }: { advert: OlxAdvert }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
      <RecordIdentity title={advert.title} subtitle={`№ ${advert.id}`} />
      {advert.price != null && (
        <Amount value={advert.price} currency={advert.currency ?? null} />
      )}
    </div>
  )
}

function OlxImportForm({
  summary,
  additionalFields,
  differentCurrency,
  confirmation,
  quantityLabel,
  quantityHint,
  submitLabel,
  failure,
  run,
  onBack,
  onPendingChange,
}: ImportFormActions & {
  summary?: ReactNode
  additionalFields?: (defaultQuantity: number) => ReactNode
  differentCurrency: boolean
  confirmation: string
  quantityLabel?: string | undefined
  quantityHint?: string
  submitLabel?: string | undefined
  failure: ImportMessage
  run: (quantity: number, signal: AbortSignal) => Promise<void>
}) {
  const t = useT(olxImportMessages)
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
    if (mutation.current) return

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

  return (
    <form
      className="grid min-w-0 gap-3"
      onSubmit={(event) => void submit(event)}
    >
      {summary}
      <fieldset disabled={busy} className="m-0 grid min-w-0 gap-3 border-0 p-0">
        {quantityLabel && (
          <Field label={quantityLabel} hint={quantityHint ?? t('quantityHint')}>
            <QuantityStepper
              label={quantityLabel}
              min={1}
              max={maxQuantity}
              value={quantity}
              onChange={setQuantity}
            />
          </Field>
        )}
        {additionalFields?.(quantity)}
      </fieldset>
      {differentCurrency && <Notice>{t('differentCurrency')}</Notice>}
      {error && <Notice tone="danger">{t(error)}</Notice>}
      <p className="rz-caption m-0">{confirmation}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="quiet" onClick={onBack} disabled={busy}>
          {t('back')}
        </Button>
        <Button
          variant="primary"
          type="submit"
          aria-busy={busy}
          disabled={busy}
        >
          {busy && (
            <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
          )}
          {submitLabel ?? t('importToStock')}
        </Button>
      </div>
    </form>
  )
}
