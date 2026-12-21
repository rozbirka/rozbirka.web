import { identityClient } from './client'

export interface ChatGptConnection {
  grantId: string
  tenantId: string
  expiresAt: string
  scope: string
  directWrites?: boolean
}

export interface ChatGptApproval {
  id: string
  tenantId: string
  userId: string
  grantId: string
  expiresAt: string
  status: 'pending' | 'approved' | 'denied' | 'consumed' | 'expired'
  tool: string
  fingerprint: string
  preview: string
  notice?: string | null
}

const base = '/api/v1/me/mcp'

// Account controls may target a different business from the active cabinet.
// The identity client uses the account JWT without overriding X-Tenant-Id.
async function connections(signal: AbortSignal) {
  const { data } = await identityClient.get<ChatGptConnection[]>(
    `${base}/oauth/connections`,
    { signal },
  )
  return data
}

export const chatGptAccess = {
  connections,

  async revoke({ grantId }: ChatGptConnection) {
    await identityClient.delete(
      `${base}/oauth/connections/${encodeURIComponent(grantId)}`,
    )
  },

  async approval(
    id: string,
    tenantId: string,
    userId: string,
    signal: AbortSignal,
  ) {
    const [grants, { data }] = await Promise.all([
      connections(signal),
      identityClient.get<ChatGptApproval>(
        `${base}/approvals/${encodeURIComponent(id)}`,
        {
          signal,
          headers: { 'X-Tenant-Id': tenantId },
        },
      ),
    ])
    // The approval store also serves personal tokens. Only a ChatGPT grant
    // belonging to this signed-in account can be reviewed here.
    if (
      data.id !== id ||
      data.tenantId !== tenantId ||
      data.userId !== userId ||
      data.grantId !== id.slice(0, 64) ||
      !grants.some(
        (grant) =>
          grant.tenantId === tenantId && grant.grantId === data.grantId,
      )
    ) {
      return null
    }
    return data
  },

  async decide(
    { id, fingerprint, tenantId }: ChatGptApproval,
    approve: boolean,
  ) {
    await identityClient.post(
      `${base}/approvals/${encodeURIComponent(id)}`,
      { approve, fingerprint },
      { headers: { 'X-Tenant-Id': tenantId } },
    )
  },
}
