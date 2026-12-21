import { identityClient } from './client'

const consentPath = '/api/v1/me/mcp/oauth'
const knownScopes = ['mcp:read', 'mcp:write', 'offline_access']

export interface ConsentRequest {
  clientName: string
  scopes: string[]
  supportsDirectWrites?: boolean
  expiresAt: string
}

export type ChatGptDecision =
  | { approve: false }
  | {
      approve: true
      tenantId: string
      allowWrites: boolean
      directWrites?: boolean
    }

function callbackUrl(target: string, approved: boolean): string {
  const url = new URL(target)
  const codes = url.searchParams.getAll('code')
  const errors = url.searchParams.getAll('error')
  const success = approved && codes.length === 1 && !!codes[0] && !errors.length
  const refusal =
    !codes.length &&
    errors.length === 1 &&
    (errors[0] === 'access_denied' || errors[0] === 'invalid_scope')
  if (
    url.origin !== 'https://chatgpt.com' ||
    url.username ||
    url.password ||
    url.hash ||
    !/^\/(?:connector_platform_oauth_redirect|connector\/oauth\/[A-Za-z0-9_-]{1,128})$/.test(
      url.pathname,
    ) ||
    !(success || refusal)
  ) {
    throw new Error('Invalid ChatGPT callback')
  }
  return url.href
}

// The browser holds the Core login token and an HttpOnly authorization cookie.
// Do not inherit or change the cabinet's current tenant during consent.
export const chatGptConsent = {
  load: async (
    request: string,
    signal: AbortSignal,
  ): Promise<ConsentRequest> => {
    const { data } = await identityClient.get<ConsentRequest>(
      consentPath + '/request',
      { params: { request }, withCredentials: true, signal },
    )
    if (
      data.clientName !== 'ChatGPT' ||
      !Array.isArray(data.scopes) ||
      !data.scopes.includes('mcp:read') ||
      data.scopes.some((scope) => !knownScopes.includes(scope)) ||
      !(Date.parse(data.expiresAt) > Date.now())
    ) {
      throw new Error('Invalid ChatGPT request')
    }
    return data
  },

  decide: async (
    request: string,
    decision: ChatGptDecision,
    signal: AbortSignal,
  ): Promise<string> => {
    const { data } = await identityClient.post<{ redirectUri: string }>(
      consentPath + '/decision',
      {
        request,
        approve: decision.approve,
        allowWrites: decision.approve && decision.allowWrites,
        ...(decision.approve && decision.allowWrites && decision.directWrites
          ? { directWrites: true }
          : {}),
      },
      {
        withCredentials: true,
        signal,
        headers: decision.approve ? { 'X-Tenant-Id': decision.tenantId } : {},
      },
    )
    return callbackUrl(data.redirectUri, decision.approve)
  },
}
