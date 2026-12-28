import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { InternalAxiosRequestConfig } from 'axios'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { identityClient } from '@/api/client'
import { credentials } from '@/api/credentials'
import { tenantPreference } from '@/api/tenant-preference'
import { useAuth } from '@/auth/AuthContext'
import { LocaleProvider } from '@/i18n'
import ChatGptAccess from './ChatGptAccess'
import ChatGptApproval from './ChatGptApproval'

vi.mock('@/auth/AuthContext', () => ({ useAuth: vi.fn() }))

const originalAdapter = identityClient.defaults.adapter!
const tenantId = 'd66dbc44-c8ef-4296-b227-a16f188430bc'
const grantId = 'a'.repeat(64)
const id = grantId + '.' + 'b'.repeat(32)
const url = `/connect/chatgpt/approval?tenant=${tenantId}&id=${id}`
const base = '/api/v1/me/mcp'
const connection = {
  tenantId,
  grantId,
  expiresAt: new Date(Date.now() + 300_000).toISOString(),
  scope: 'mcp:read mcp:write offline_access',
  directWrites: false,
}
const request = {
  ...connection,
  id,
  userId: 'user',
  status: 'pending',
  tool: 'parts_update',
  fingerprint: 'f'.repeat(64),
  preview: '{"body":{"price":370}}',
}

function mount({ path = url, grants = [connection], approval = request } = {}) {
  const requests: InternalAxiosRequestConfig[] = []
  identityClient.defaults.adapter = (config) => {
    requests.push(config)
    return Promise.resolve({
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: config.url === base + '/oauth/connections' ? grants : approval,
    })
  }
  render(
    <MemoryRouter initialEntries={[path]}>
      <LocaleProvider locale="en-GB" syncDocumentLang={false}>
        {path === '/connect/chatgpt/access' ? (
          <ChatGptAccess />
        ) : (
          <ChatGptApproval />
        )}
      </LocaleProvider>
    </MemoryRouter>,
  )
  return requests
}

beforeEach(() => {
  credentials.setAccess('account-jwt')
  tenantPreference.set('other-business')
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user: {
      id: 'user',
      displayName: 'Test',
      phone: '',
      effectiveLanguage: 'en-GB',
    },
    tenant: null,
    tenants: [
      {
        id: tenantId,
        name: 'London',
        slug: 'london',
        plan: 'active',
        planTier: 'pro',
        city: null,
        logoUrl: null,
        isActive: true,
        createdAt: '2026-01-01',
        roleName: null,
        requireDeliveryDeposit: false,
      },
    ],
    hydrate: vi.fn(),
    signOut: vi.fn(),
    commitTenant: vi.fn(),
    updateName: vi.fn(),
  })
})

afterEach(() => {
  identityClient.defaults.adapter = originalAdapter
  credentials.clear()
  tenantPreference.clear()
})

it.each([true, false])(
  'submits one explicit decision (%s) bound to the account, tenant and request',
  async (approve) => {
    const user = userEvent.setup()
    const requests = mount()
    expect(await screen.findByText('parts_update')).toBeVisible()
    expect(screen.getByText(request.preview)).toBeVisible()
    expect(screen.getByText('London')).toBeVisible()
    expect(requests.map(({ method }) => method)).toEqual(['get', 'get'])
    expect(requests[0]?.headers.get('X-Tenant-Id')).toBeUndefined()
    expect(requests[1]?.headers.get('X-Tenant-Id')).toBe(tenantId)
    await user.click(
      screen.getByRole('button', { name: approve ? 'Allow once' : 'Decline' }),
    )
    expect(
      await screen.findByText(
        approve ? /Action authorised/ : /Request declined/,
      ),
    ).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Allow once' })).toBeNull()
    expect(requests).toHaveLength(3)
    expect(requests[2]).toMatchObject({
      method: 'post',
      url: `${base}/approvals/${id}`,
      data: JSON.stringify({ approve, fingerprint: request.fingerprint }),
    })
    expect(requests[2]?.headers.get('X-Tenant-Id')).toBe(tenantId)
    expect(requests[2]?.headers.get('Authorization')).toBe('Bearer account-jwt')
    expect(tenantPreference.get()).toBe('other-business')
  },
)

it.each([
  { grants: [] },
  { approval: { ...request, userId: 'someone-else' } },
  { approval: { ...request, status: 'consumed' } },
  { approval: { ...request, expiresAt: '2000-01-01T00:00:00Z' } },
])(
  'prevents decisions on unrelated, personal-token, spent and expired requests',
  async (options) => {
    const requests = mount(options)
    expect(
      await screen.findByText(/unavailable|been used|expired/),
    ).toBeVisible()
    expect(screen.queryByText(request.preview)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Allow once' })).toBeNull()
    expect(requests.every(({ method }) => method === 'get')).toBe(true)
  },
)

it.each([
  url.replace(tenantId, 'another'),
  url + '&id=ambiguous',
  url.replace(id, 'bad'),
])('rejects an invalid request URL before fetching any details', (path) => {
  const requests = mount({ path })
  expect(screen.getByText(/Request unavailable/)).toBeVisible()
  expect(requests).toHaveLength(0)
})

it('distinguishes connections that can write without confirmation', async () => {
  mount({
    path: '/connect/chatgpt/access',
    grants: [{ ...connection, directWrites: true }],
  })
  expect(await screen.findByText('Changes without confirmation')).toBeVisible()
})

it('revokes only the selected connection after confirmation', async () => {
  const user = userEvent.setup()
  const requests = mount({ path: '/connect/chatgpt/access' })
  expect(await screen.findByText('London')).toBeVisible()
  expect(screen.getByText('View and edit')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Disconnect' }))
  const dialog = screen.getByRole('dialog')
  expect(requests).toHaveLength(1)
  await user.click(within(dialog).getByRole('button', { name: 'Disconnect' }))
  expect(await screen.findByText(/has been revoked/)).toBeVisible()
  expect(requests[1]).toMatchObject({
    method: 'delete',
    url: `${base}/oauth/connections/${grantId}`,
  })
  expect(requests[1]?.headers.get('X-Tenant-Id')).toBeUndefined()
})

it('warns that deleting a personal account affects every business before approval', async () => {
  const requests = mount({
    approval: { ...request, tool: 'auth_deactivate', preview: '{}' },
  })
  expect(
    await screen.findByText(
      /permanently delete your Rozbirka account across all businesses/,
    ),
  ).toBeVisible()
  expect(requests.every(({ method }) => method === 'get')).toBe(true)
})

it('shows the last immutable row and gates approval on review', async () => {
  const user = userEvent.setup()
  const ids = Array.from({ length: 26 }, (_, i) =>
    JSON.stringify('target-' + i),
  )
  const preview = JSON.stringify({
    length: 78009,
    count: ids.length,
    fingerprint: request.fingerprint,
    shared: '{"price":120.123456789123456789}',
    lists: { ids },
  })
  mount({ approval: { ...request, preview } })
  expect(await screen.findByText(/Records in request/)).toBeVisible()
  expect(screen.getByText(/120.123456789123456789/)).toBeVisible()
  const approve = screen.getByRole('button', { name: 'Allow once' })
  expect(approve).toBeDisabled()
  expect(screen.queryByText(/target-25/)).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByText(/target-25/)).toBeVisible()
  await user.click(screen.getByRole('checkbox'))
  expect(approve).toBeEnabled()
})

it.each([
  { length: 78009, count: 2000, fingerprint: request.fingerprint },
  {
    length: 78009,
    count: 1,
    shared: '{}',
    lists: { ids: ['1'] },
    fingerprint: 'wrong',
  },
  {
    length: 78009,
    count: 2,
    shared: '{}',
    lists: { ids: ['1'] },
    fingerprint: request.fingerprint,
  },
])(
  'allows declining incomplete previews but never approving them',
  async (preview) => {
    const user = userEvent.setup()
    const requests = mount({
      approval: { ...request, preview: JSON.stringify(preview) },
    })
    expect(await screen.findByText(/full list of changes/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Allow once' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Decline' }))
    expect(await screen.findByText(/Request declined/)).toBeVisible()
    expect(requests[2]?.data).toBe(
      JSON.stringify({ approve: false, fingerprint: request.fingerprint }),
    )
  },
)
