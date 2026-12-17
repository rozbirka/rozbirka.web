import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { ChevronRight } from 'lucide-react'
import {
  Button,
  DateValue,
  ErrorState,
  Notice,
  SkeletonRows,
  StatusPill,
} from '@/components/app'
import {
  integrationsApi,
  type Integration,
  type IntegrationDefinition,
} from '@/api/integrations'
import { normalizeApiProblem } from '@/api/errors'
import { olxApi, type OlxConnection } from '@/api/olx'
import novaPoshtaLogo from '@/assets/integrations/nova-poshta.png'
import olxLogo from '@/assets/integrations/olx.svg?no-inline'
import { useTenantSettings } from '@/auth/useTenantSettings'
import { useLocale, useT } from '@/i18n'
import { useCabinet } from '../CabinetContext'
import { cabinetPath } from '../cabinet-paths'
import { RedesignShell, RedesignTitle } from '../redesign-shell'
import { moduleLabel, navigationGroupLabel } from '../module-messages'
import {
  integrationErrorMessage,
  integrationKind,
  integrationMark,
  integrationProblemMessage,
  integrationStatusPresentation,
  isNovaPoshtaAvailable,
  NOVA_POSHTA,
} from './integration-labels'
import { integrationsMessages } from './integrations-messages'
import { NovaPoshtaUnavailable } from './nova-poshta-unavailable'
import { olxConnectionMessages } from '../olx/olx-connection-messages'

type LoadState =
  | { kind: 'loading' }
  | {
      kind: 'ready'
      items: Integration[]
      definitions: IntegrationDefinition[]
    }
  | { kind: 'error' }

/** The breadcrumb trail of `.rz-crumbs`: parents, a chevron, the current page. */
export function IntegrationCrumbs({
  parents,
  current,
}: {
  parents: string[]
  current: string
}) {
  return (
    <>
      {parents.map((part) => (
        <Fragment key={part}>
          <span>{part}</span>
          <ChevronRight aria-hidden className="size-3 shrink-0" />
        </Fragment>
      ))}
      <span aria-current="page">{current}</span>
    </>
  )
}

export function Mark({
  code,
  large = false,
}: {
  code: string
  large?: boolean
}) {
  const { locale } = useLocale()
  if (code === 'OLX' || code === NOVA_POSHTA) {
    const olx = code === 'OLX'
    return (
      <img
        alt=""
        src={olx ? olxLogo : novaPoshtaLogo}
        className={`rounded-control shrink-0 object-contain ${large ? 'size-10' : 'size-8'} ${
          olx ? 'bg-[#23e5db] p-1' : 'border-app-line border bg-white p-1'
        }`}
      />
    )
  }

  return (
    <span
      aria-hidden
      className={`border-app-line bg-app-input text-app-muted inline-grid shrink-0 place-items-center rounded-control border font-mono ${
        large ? 'size-10 text-body' : 'size-8 text-caption'
      }`}
    >
      {integrationMark(code, locale)}
    </span>
  )
}

export function IntegrationsScreen() {
  const cabinet = useCabinet()
  const navigate = useNavigate()
  const { locale } = useLocale()
  const t = useT(integrationsMessages)
  const tOlx = useT(olxConnectionMessages)
  const { countryCode } = useTenantSettings()
  const novaPoshtaAvailable = isNovaPoshtaAvailable(countryCode)
  const tenant = cabinet.targetTenant
  const generation = cabinet.snapshot?.generation
  const scopeKey = `${generation ?? ''}:${tenant?.id ?? ''}`
  const canReadOlx =
    cabinet.snapshot?.permissions.has('olx.integration.manage') === true ||
    cabinet.snapshot?.permissions.has('olx.publications.manage') === true
  const [olxLoaded, setOlxLoaded] = useState<{
    key: string
    connection: OlxConnection | null
    failed: boolean
  } | null>(null)
  const olx =
    canReadOlx && olxLoaded?.key === scopeKey ? olxLoaded.connection : null
  const showOlx = olx !== null && (olx.available || olx.connected)
  const olxConnected = showOlx && olx.connected
  const [loaded, setLoaded] = useState<{
    key: string
    state: LoadState
  } | null>(null)
  // Derived during render, so switching tenants shows loading immediately.
  const state: LoadState =
    loaded?.key === scopeKey ? loaded.state : { kind: 'loading' }
  const [connecting, setConnecting] = useState<string | null>(null)
  const [connectError, setConnectError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void Promise.all([
      integrationsApi.list({ signal: controller.signal }),
      integrationsApi.definitions({ signal: controller.signal }),
    ]).then(
      ([items, definitions]) => {
        if (!controller.signal.aborted) {
          setLoaded({
            key: scopeKey,
            state: { kind: 'ready', items, definitions },
          })
        }
      },
      () => {
        if (!controller.signal.aborted)
          setLoaded({ key: scopeKey, state: { kind: 'error' } })
      },
    )
    return () => controller.abort()
  }, [scopeKey, attempt])

  useEffect(() => {
    if (!canReadOlx || !tenant) return
    const controller = new AbortController()
    void olxApi.connection({ signal: controller.signal }).then(
      (connection) => {
        if (!controller.signal.aborted)
          setOlxLoaded({ key: scopeKey, connection, failed: false })
      },
      () => {
        if (!controller.signal.aborted)
          setOlxLoaded({ key: scopeKey, connection: null, failed: true })
      },
    )
    return () => controller.abort()
  }, [canReadOlx, scopeKey, tenant, attempt])

  if (tenant === null) {
    return (
      <div className="rz-page">
        <p className="rz-muted m-0">{t('pickBusinessList')}</p>
      </div>
    )
  }

  const slug = tenant.slug
  const items = state.kind === 'ready' ? state.items : []
  const definitions = state.kind === 'ready' ? state.definitions : []
  const connected = new Set(items.map((item) => item.definitionId))
  // Core already hides NP outside Ukraine; a stale or older catalogue must
  // still not offer it.
  const available = definitions.filter(
    (item) =>
      !connected.has(item.id) &&
      (novaPoshtaAvailable || item.code !== NOVA_POSHTA),
  )
  const catalogSize = novaPoshtaAvailable
    ? definitions.length
    : definitions.filter((item) => item.code !== NOVA_POSHTA).length
  const connect = async (definitionId: string) => {
    if (connecting !== null) return
    setConnecting(definitionId)
    setConnectError(null)
    try {
      const created = await integrationsApi.create(definitionId)
      if (!mountedRef.current) return
      // Nova Poshta is set up in its own wizard; the record only holds it.
      void navigate(
        cabinetPath(
          slug,
          'integrations',
          created.code === NOVA_POSHTA ? `${created.id}/connect` : created.id,
        ),
      )
    } catch (error) {
      if (mountedRef.current)
        setConnectError(
          integrationProblemMessage(normalizeApiProblem(error), locale),
        )
    } finally {
      if (mountedRef.current) setConnecting(null)
    }
  }

  return (
    <RedesignShell
      crumb={
        <IntegrationCrumbs
          current={moduleLabel('integrations', locale)}
          parents={[navigationGroupLabel('settings', locale) ?? '']}
        />
      }
    >
      <RedesignTitle
        lead={
          state.kind === 'ready'
            ? t('leadReady', {
                connected: items.length + (olxConnected ? 1 : 0),
                total: Math.max(catalogSize, items.length) + (showOlx ? 1 : 0),
              })
            : t('leadLoading')
        }
        title={moduleLabel('integrations', locale)}
      />

      {state.kind === 'error' && (
        <ErrorState
          description={t('loadError')}
          onRetry={() => {
            setLoaded(null)
            setAttempt((current) => current + 1)
          }}
        />
      )}
      {connectError !== null && <Notice tone="danger">{connectError}</Notice>}
      {canReadOlx && olxLoaded?.key === scopeKey && olxLoaded.failed && (
        <Notice tone="warn">
          {t('olxLoadError')}{' '}
          <Link to={cabinetPath(slug, 'integrations', 'olx')}>OLX</Link>
        </Notice>
      )}

      {state.kind === 'error' ? null : (
        <section aria-label={t('connectedTitle')} className="rz-card">
          <header className="rz-card__head">
            <h2 className="rz-h-card">{t('connectedTitle')}</h2>
            <p className="rz-caption m-0">{t('connectedHint')}</p>
          </header>
          {state.kind === 'loading' ? (
            <div className="rz-card__body">
              <SkeletonRows embedded label={t('loading')} rows={3} />
            </div>
          ) : items.length === 0 && !olxConnected ? (
            <p className="rz-muted rz-card__body m-0">{t('noneConnected')}</p>
          ) : (
            <ul className="divide-app-line m-0 grid list-none divide-y p-0">
              {olxConnected && (
                <OlxRow connection={olx} slug={slug} kind={t('olxKind')} />
              )}
              {items.map((item) => {
                const status = integrationStatusPresentation(
                  item.status,
                  locale,
                )
                // Outside Ukraine an NP connection stays readable as history,
                // but there is nothing left to open or configure.
                const locked = !novaPoshtaAvailable && item.code === NOVA_POSHTA
                const rowClass =
                  'flex min-h-row flex-wrap items-center gap-x-3 gap-y-2 px-[var(--rz-card-p)] py-2 text-app-muted'
                const row = (
                  <>
                    <Mark code={item.code} />
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate font-medium text-app-strong">
                        {item.displayName}
                      </span>
                      <span className="rz-caption truncate">
                        {integrationKind(item.code, locale) ??
                          t('serviceFallback')}
                      </span>
                    </span>
                    <StatusPill tone={status.tone}>{status.label}</StatusPill>
                    <span className="rz-num min-w-[104px] text-app-muted">
                      {item.verifiedAt === null ? (
                        <span className="text-app-dim">
                          {t('neverChecked')}
                        </span>
                      ) : (
                        <DateValue value={item.verifiedAt} withTime={false} />
                      )}
                    </span>
                  </>
                )
                return (
                  <li key={item.id}>
                    {locked ? (
                      <div className={rowClass}>{row}</div>
                    ) : (
                      <Link
                        className={`${rowClass} hover:bg-app-hover`}
                        to={cabinetPath(slug, 'integrations', item.id)}
                      >
                        {row}
                      </Link>
                    )}
                    {item.lastErrorCode !== null && (
                      <p className="text-state-danger m-0 px-[var(--rz-card-p)] pb-2.5 text-pretty">
                        {integrationErrorMessage(item.lastErrorCode, locale)}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {!novaPoshtaAvailable && <NovaPoshtaUnavailable />}

      {(available.length > 0 || (showOlx && !olxConnected)) && (
        <section aria-label={t('availableTitle')} className="rz-card">
          <header className="rz-card__head">
            <h2 className="rz-h-card">{t('availableTitle')}</h2>
          </header>
          <ul className="divide-app-line m-0 grid list-none divide-y p-0">
            {showOlx && !olxConnected && (
              <AvailableIntegrationRow
                code="OLX"
                name="OLX"
                kind={t('olxKind')}
              >
                <Button asChild size="sm" variant="primary">
                  <Link
                    aria-label={tOlx('connect')}
                    to={cabinetPath(slug, 'integrations', 'olx')}
                  >
                    {t('connect')}
                  </Link>
                </Button>
              </AvailableIntegrationRow>
            )}
            {available.map((definition) => (
              <AvailableIntegrationRow
                code={definition.code}
                key={definition.id}
                kind={
                  integrationKind(definition.code, locale) ??
                  t('serviceFallback')
                }
                name={definition.displayName}
              >
                <Button
                  aria-busy={connecting === definition.id}
                  disabled={connecting !== null}
                  onClick={() => void connect(definition.id)}
                  size="sm"
                  variant="primary"
                >
                  {connecting === definition.id
                    ? t('connecting')
                    : t('connect')}
                </Button>
              </AvailableIntegrationRow>
            ))}
          </ul>
        </section>
      )}
    </RedesignShell>
  )
}

function AvailableIntegrationRow({
  code,
  name,
  kind,
  children,
}: {
  code: string
  name: string
  kind: string
  children: ReactNode
}) {
  return (
    <li className="flex min-h-row flex-wrap items-center gap-x-3 gap-y-2 px-[var(--rz-card-p)] py-2">
      <Mark code={code} />
      <span className="grid min-w-0 flex-1">
        <span className="font-medium text-app-strong">{name}</span>
        <span className="rz-caption">{kind}</span>
      </span>
      {children}
    </li>
  )
}

function OlxRow({
  connection,
  slug,
  kind,
}: {
  connection: OlxConnection
  slug: string
  kind: string
}) {
  const t = useT(olxConnectionMessages)
  const attention = !connection.available || connection.reconnectRequired
  const status = !connection.available
    ? 'unavailableStatus'
    : connection.reconnectRequired
      ? 'reconnect'
      : connection.connected
        ? 'connected'
        : 'disconnected'
  return (
    <li>
      <Link
        className="flex min-h-row flex-wrap items-center gap-x-3 gap-y-2 px-[var(--rz-card-p)] py-2 text-app-muted hover:bg-app-hover"
        to={cabinetPath(slug, 'integrations', 'olx')}
      >
        <Mark code="OLX" />
        <span className="grid min-w-0 flex-1">
          <span className="truncate font-medium text-app-strong">OLX</span>
          <span className="rz-caption truncate">{kind}</span>
        </span>
        <StatusPill
          tone={attention ? 'warn' : connection.connected ? 'ok' : 'neutral'}
        >
          {t(status)}
        </StatusPill>
        <span className="rz-num min-w-[104px] text-app-muted">
          {connection.verifiedAt ? (
            <DateValue value={connection.verifiedAt} withTime={false} />
          ) : (
            t('neverChecked')
          )}
        </span>
      </Link>
    </li>
  )
}
