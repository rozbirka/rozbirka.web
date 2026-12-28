import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  chatGptAccess,
  type ChatGptApproval as Approval,
} from '@/api/chatgpt-access'
import { useAuth } from '@/auth/AuthContext'
import {
  Button,
  Card,
  FactRows,
  Notice,
  SkeletonRows,
  useOperation,
} from '@/components/app'
import { commonMessages, useFormat, useT } from '@/i18n'
import { BatchPreview, RawPreview } from './ApprovalPreview'
import { parsePreview } from './approval-preview'
import { ChatGptLayout } from './ChatGptLayout'
import { accessMessages } from './access-messages'

export default function ChatGptApproval() {
  const t = useT(accessMessages)
  const { user, tenants } = useAuth()
  const [params] = useSearchParams()
  const id = params.get('id') ?? ''
  const tenant = tenants.find((item) => item.id === params.get('tenant'))
  const valid =
    params.getAll('id').length === 1 &&
    params.getAll('tenant').length === 1 &&
    /^[a-f0-9]{64}\.[a-f0-9]{32}$/.test(id)
  return (
    <ChatGptLayout title={t('review')}>
      {user && tenant && valid ? (
        <Request
          key={`${user.id}:${tenant.id}:${id}`}
          id={id}
          tenantId={tenant.id}
          name={tenant.name}
          userId={user.id}
        />
      ) : (
        <Notice tone="danger">{t('unavailable')}</Notice>
      )}
      <Button asChild className="rz-btn--block" variant="quiet">
        <Link to="/connect/chatgpt/access">{t('access')}</Link>
      </Button>
    </ChatGptLayout>
  )
}

function Request({
  id,
  tenantId,
  name,
  userId,
}: {
  id: string
  tenantId: string
  name: string
  userId: string
}) {
  const t = useT(accessMessages)
  const tc = useT(commonMessages)
  const [request, setRequest] = useState<Approval | null>()
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    void chatGptAccess.approval(id, tenantId, userId, signal).then(
      (data) => {
        if (!signal.aborted) setRequest(data)
      },
      () => {
        if (!signal.aborted) setRequest(null)
      },
    )
    return () => controller.abort()
  }, [id, tenantId, userId])

  if (request === undefined)
    return <SkeletonRows label={tc('loading')} rows={4} />
  if (!request) return <Notice tone="danger">{t('unavailable')}</Notice>
  return <Review request={request} name={name} />
}

function Review({ request, name }: { request: Approval; name: string }) {
  const t = useT(accessMessages)
  const format = useFormat()
  const deadline = Date.parse(request.expiresAt)
  const [expired, setExpired] = useState(() => !(deadline > Date.now()))
  useEffect(() => {
    if (expired) return
    const timer = window.setTimeout(
      () => setExpired(true),
      deadline - Date.now(),
    )
    return () => window.clearTimeout(timer)
  }, [deadline, expired])

  const preview = useMemo(
    () => parsePreview(request.preview, request.fingerprint),
    [request.preview, request.fingerprint],
  )
  const [checked, setChecked] = useState(false)
  const canApprove = preview === 'inline' || (preview !== null && checked)
  const choice = useRef(false)
  const decision = useOperation(
    async () => {
      const approve = choice.current
      await chatGptAccess.decide(request, approve)
      return approve ? ('approved' as const) : ('denied' as const)
    },
    { errorMessage: () => t('decisionError') },
  )

  const decide = (approve: boolean) => {
    if (Date.now() >= deadline) {
      setExpired(true)
      return
    }
    if (approve && !canApprove) return
    choice.current = approve
    decision.run()
  }
  const deletion =
    request.tool === 'auth_deactivate'
      ? t('deleteAccount')
      : request.tool === 'tenants_delete'
        ? t('deleteBusiness', { name })
        : null
  const state = decision.result ?? request.status
  if (state === 'consumed' || state === 'denied')
    return <Notice>{t(state)}</Notice>
  if (expired || state === 'expired')
    return <Notice tone="warn">{t('expired')}</Notice>
  if (state === 'approved') return <Notice tone="ok">{t('approved')}</Notice>
  if (state !== 'pending' || !request.preview || !request.fingerprint) {
    return <Notice tone="danger">{t('unavailable')}</Notice>
  }
  return (
    <>
      <Card title={t('preview')} bodyClassName="grid gap-3">
        <FactRows
          rows={[
            {
              label: t('business'),
              value: <bdi className="wrap-anywhere">{name}</bdi>,
            },
            {
              label: t('operation'),
              value: (
                <code className="rz-code rz-code--sm wrap-anywhere">
                  {request.tool}
                </code>
              ),
            },
            { label: t('expires'), value: format.dateTime(request.expiresAt) },
          ]}
        />
        {preview === 'inline' ? (
          <RawPreview text={request.preview} />
        ) : preview ? (
          <>
            <BatchPreview preview={preview} />
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={checked}
                onChange={(event) => setChecked(event.target.checked)}
              />
              {t('verified')}
            </label>
          </>
        ) : (
          <Notice tone="danger">{t('incomplete')}</Notice>
        )}
        {deletion ? (
          <Notice tone="danger">{deletion}</Notice>
        ) : (
          request.notice && <Notice tone="warn">{request.notice}</Notice>
        )}
      </Card>
      {decision.error ? (
        <Notice tone="danger">{decision.error}</Notice>
      ) : (
        <>
          <p className="text-app-muted m-0 text-pretty">{t('instructions')}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              size="lg"
              {...decision.triggerProps}
              onClick={() => decide(false)}
            >
              {t('deny')}
            </Button>
            <Button
              size="lg"
              variant={deletion ? 'danger' : 'primary'}
              {...decision.triggerProps}
              disabled={!canApprove || decision.triggerProps.disabled}
              onClick={() => decide(true)}
            >
              {t('approve')}
            </Button>
          </div>
        </>
      )}
    </>
  )
}
