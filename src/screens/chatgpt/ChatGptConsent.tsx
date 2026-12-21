import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { LockKeyhole } from 'lucide-react'
import {
  chatGptConsent,
  type ChatGptDecision,
  type ConsentRequest,
} from '@/api/chatgpt-consent'
import { useAuth } from '@/auth/AuthContext'
import {
  Button,
  FactRows,
  Field,
  Notice,
  SelectInput,
  SkeletonRows,
} from '@/components/app'
import { commonMessages, useT } from '@/i18n'
import { ChatGptLayout } from './ChatGptLayout'
import { consentMessages } from './consent-messages'

export default function ChatGptConsent() {
  const t = useT(consentMessages)
  const { user } = useAuth()
  const { search } = useLocation()
  const request = /^\?request=([A-Za-z0-9_-]{43})$/.exec(search)?.[1]

  return (
    <ChatGptLayout title={t('title')}>
      {request && user ? (
        <ConsentForm key={user.id + request} request={request} />
      ) : (
        <Notice tone="danger">{t('invalid')}</Notice>
      )}
      <Button asChild className="rz-btn--block" variant="quiet">
        <Link to="/connect/chatgpt/access">{t('manage')}</Link>
      </Button>
    </ChatGptLayout>
  )
}

function ConsentForm({ request }: { request: string }) {
  const t = useT(consentMessages)
  const common = useT(commonMessages)
  const { user, tenants } = useAuth()
  const active = tenants.filter((tenant) => tenant.isActive)
  const [tenantId, setTenantId] = useState(
    active.length === 1 ? active[0]!.id : '',
  )
  type Access = 'read' | 'write' | 'direct'
  const [access, setAccess] = useState<Access>('read')
  const [offer, setOffer] = useState<ConsentRequest | null>(null)
  const [error, setError] = useState<'invalid' | 'failed' | null>(null)
  const [sending, setSending] = useState(false)
  const submission = useRef<AbortController | null>(null)
  const selected = active.find((tenant) => tenant.id === tenantId)

  useEffect(() => {
    const controller = new AbortController()
    let expiry: number | undefined
    void chatGptConsent
      .load(request, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return
        setOffer(response)
        expiry = window.setTimeout(
          () => setError('invalid'),
          Date.parse(response.expiresAt) - Date.now(),
        )
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('invalid')
      })
    return () => {
      controller.abort()
      submission.current?.abort()
      window.clearTimeout(expiry)
    }
  }, [request])

  async function decide(choice: ChatGptDecision) {
    if (submission.current) return
    const controller = new AbortController()
    submission.current = controller
    setSending(true)
    try {
      const redirect = await chatGptConsent.decide(
        request,
        choice,
        controller.signal,
      )
      if (!controller.signal.aborted) window.location.replace(redirect)
    } catch {
      if (!controller.signal.aborted) setError('failed')
    }
  }

  if (error) return <Notice tone="danger">{t(error)}</Notice>
  if (!offer) return <SkeletonRows label={common('loading')} rows={4} />
  const { scopes } = offer
  const canWrite = scopes.includes('mcp:write')
  const options: Access[] = ['read']
  if (canWrite) options.push('write')
  if (canWrite && offer.supportsDirectWrites === true) options.push('direct')

  return (
    <>
      <div className="rz-card">
        <FactRows
          className="px-4"
          rows={[
            {
              label: t('account'),
              value: (
                <span className="wrap-anywhere">
                  {user?.displayName}{' '}
                  <span className="text-app-muted font-mono tabular-nums">
                    ••• {user?.phone.slice(-4)}
                  </span>
                </span>
              ),
            },
          ]}
        />
      </div>
      {active.length === 0 ? (
        <Notice tone="warn">{t('noBusiness')}</Notice>
      ) : (
        <>
          <Field label={t('business')}>
            <SelectInput
              required
              disabled={sending}
              value={selected?.id ?? ''}
              onChange={(event) => {
                setTenantId(event.target.value)
                setAccess('read')
              }}
            >
              <option value="" disabled>
                {t('choose')}
              </option>
              {active.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name} · {tenant.slug}
                </option>
              ))}
            </SelectInput>
          </Field>
          <fieldset disabled={sending} className="grid min-w-0 gap-2">
            <legend className="rz-label mb-2">{t('access')}</legend>
            {options.map((option) => (
              <label key={option} className="rz-choice-card">
                <input
                  type="radio"
                  name="access"
                  className="rz-radio mt-0.5 shrink-0"
                  checked={option === access}
                  onChange={() => setAccess(option)}
                />
                <span className="grid gap-1">
                  <span className="rz-strong font-semibold">{t(option)}</span>
                  <span className="text-app-muted">
                    {t(`${option}Details` as const)}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
          {scopes.includes('offline_access') && (
            <p className="rz-caption m-0 flex items-start gap-2">
              <LockKeyhole aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {t('offline')}
            </p>
          )}
        </>
      )}
      <div className="flex flex-wrap gap-2" aria-busy={sending}>
        <Button
          size="lg"
          disabled={sending}
          className="grow"
          onClick={() => void decide({ approve: false })}
        >
          {t('deny')}
        </Button>
        {active.length > 0 && (
          <Button
            size="lg"
            variant="primary"
            className="grow-[2]"
            disabled={!selected || sending}
            onClick={() => {
              if (selected)
                void decide({
                  approve: true,
                  tenantId: selected.id,
                  allowWrites: canWrite && access !== 'read',
                  ...(access === 'direct' && options.includes('direct')
                    ? { directWrites: true }
                    : {}),
                })
            }}
          >
            {t('allow')}
          </Button>
        )}
      </div>
    </>
  )
}
