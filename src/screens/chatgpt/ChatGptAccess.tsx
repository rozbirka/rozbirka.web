import { useEffect, useState } from 'react'
import { Unplug } from 'lucide-react'
import { chatGptAccess, type ChatGptConnection } from '@/api/chatgpt-access'
import { useAuth } from '@/auth/AuthContext'
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FactRows,
  Notice,
  SkeletonRows,
  StatusPill,
  useOperation,
} from '@/components/app'
import { accountMessages } from '@/components/account/account-messages'
import { commonMessages, useFormat, useT } from '@/i18n'
import { ChatGptLayout } from './ChatGptLayout'
import { accessMessages } from './access-messages'

export default function ChatGptAccess() {
  const { user } = useAuth()
  const t = useT(accessMessages)
  const account = useT(accountMessages)
  return (
    <ChatGptLayout
      title={t('access')}
      back={{ to: '/account/security', label: account('back') }}
    >
      <Connections key={user?.id} />
    </ChatGptLayout>
  )
}

function Connections() {
  const t = useT(accessMessages)
  const tc = useT(commonMessages)
  const { tenants } = useAuth()
  const [items, setItems] = useState<ChatGptConnection[] | 'error' | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    void chatGptAccess.connections(signal).then(
      (data) => {
        if (!signal.aborted) setItems(data)
      },
      () => {
        if (!signal.aborted) setItems('error')
      },
    )
    return () => controller.abort()
  }, [attempt])

  if (items === null) return <SkeletonRows label={tc('loading')} rows={4} />
  if (items === 'error')
    return (
      <ErrorState
        title={t('accessError')}
        onRetry={() => {
          setItems(null)
          setAttempt((current) => current + 1)
        }}
      />
    )
  if (!items.length)
    return <EmptyState icon={<Unplug aria-hidden />} title={t('empty')} />
  return items.map((connection) => (
    <Connection
      key={connection.grantId}
      connection={connection}
      name={
        tenants.find((tenant) => tenant.id === connection.tenantId)?.name ??
        connection.tenantId
      }
    />
  ))
}

function Connection({
  connection,
  name,
}: {
  connection: ChatGptConnection
  name: string
}) {
  const t = useT(accessMessages)
  const format = useFormat()
  const [open, setOpen] = useState(false)
  const write = connection.scope.split(' ').includes('mcp:write')
  const revoke = useOperation(() => chatGptAccess.revoke(connection))
  if (revoke.succeeded)
    return <Notice tone="ok">{t('revoked', { name })}</Notice>
  return (
    <Card
      title={<bdi className="wrap-anywhere">{name}</bdi>}
      bodyClassName="grid gap-4"
    >
      <FactRows
        rows={[
          {
            label: t('permissions'),
            value: (
              <StatusPill tone={write ? 'warn' : 'neutral'}>
                {t(
                  !write
                    ? 'read'
                    : connection.directWrites
                      ? 'direct'
                      : 'write',
                )}
              </StatusPill>
            ),
          },
          { label: t('expires'), value: format.dateTime(connection.expiresAt) },
          {
            label: 'ID',
            value: (
              <details>
                <summary className="text-caption cursor-pointer font-mono">
                  {connection.grantId.slice(0, 8)}…
                </summary>
                <code className="text-caption font-mono wrap-anywhere select-all">
                  {connection.grantId}
                </code>
              </details>
            ),
          },
        ]}
      />
      <Button
        className="rz-btn--block"
        size="lg"
        variant="danger"
        onClick={() => {
          revoke.reset()
          setOpen(true)
        }}
      >
        <Unplug aria-hidden />
        {t('revoke')}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t('disconnect')}
        consequence={t('consequence', { name })}
        destructive
        confirmLabel={t('revoke')}
        onConfirm={revoke.run}
        pending={revoke.pending}
        error={revoke.error}
      />
    </Card>
  )
}
