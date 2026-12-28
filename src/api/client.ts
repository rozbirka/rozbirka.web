import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'
import type { ApiProblem, IdempotentMutation } from './contracts'
import { tenantRequestScope } from '../cabinet/tenant-request-scope'
import { createCoreRequestBudget } from './core-request-budget'
import { credentials } from './credentials'
import { normalizeApiProblem } from './errors'
import {
  createRefreshCoordinator,
  type SessionRetryConfig,
} from './refresh-coordinator'
import { sessionApi } from './session'
import { tenantPreference } from './tenant-preference'
import { requestLocale } from '../i18n/request-locale'

// Production exposes /api/v1 on the website. Only /auth uses a separate origin.
// A blank API origin keeps local and private builds entirely same-origin.
const API_URL = (import.meta.env['VITE_API_URL'] as string | undefined) ?? ''
const AUTH_URL = API_URL
  ? ((import.meta.env['VITE_AUTH_URL'] as string | undefined) ?? API_URL)
  : ''
const CORE_BASE_URL = `${API_URL}/api/v1`

const TIMEOUT = 15000

// Account requests include /api/v1/me/mcp and must not inherit the active tenant.
export const identityClient: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: TIMEOUT,
})

// Core client — /api/v1, attaches tenant
export const apiClient: AxiosInstance = axios.create({
  baseURL: CORE_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: TIMEOUT,
})

// Public client — /api/v1, no auth or tenant headers (for example, billing plans)
export const publicApiClient: AxiosInstance = axios.create({
  baseURL: CORE_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: TIMEOUT,
})

export const withIdempotency = <T extends AxiosRequestConfig>(
  config: T,
  option: IdempotentMutation | undefined,
): T => (option ? { ...config, idempotency: option } : config)

const attachAuth = (config: InternalAxiosRequestConfig) => {
  const generation = credentials.getSessionGeneration()
  if (
    config._sessionGeneration !== undefined &&
    config._sessionGeneration !== generation
  ) {
    throw new axios.CanceledError()
  }
  config._sessionGeneration = generation
  const access = credentials.getAccess()
  if (access) {
    config.headers.set('Authorization', `Bearer ${access}`)
  }
  return config
}

const attachIdempotency = (config: InternalAxiosRequestConfig) => {
  const method = config.method?.toLowerCase()
  const isSafeMethod =
    method === 'get' || method === 'head' || method === 'options'
  if (!config.idempotency || isSafeMethod) {
    config.headers.delete('Idempotency-Key')
    return config
  }

  const existingKey = config.headers.get('Idempotency-Key')
  config.headers.set(
    'Idempotency-Key',
    config.idempotency.idempotencyKey ??
      (typeof existingKey === 'string' ? existingKey : crypto.randomUUID()),
  )
  return config
}

identityClient.interceptors.request.use((config) => {
  if (config.url?.startsWith('/auth/')) config.baseURL = AUTH_URL
  return attachAuth(config)
})
const coreBudget = createCoreRequestBudget('rozbirka.coreRequestTimes')
apiClient.interceptors.request.use((config) => {
  attachAuth(config)
  const tenant = tenantPreference.get()
  if (tenant) {
    config.headers.set('X-Tenant-Id', tenant)
  }
  const signal = AbortSignal.any([
    ...(config.signal ? [config.signal as AbortSignal] : []),
    tenantRequestScope.signal,
  ])
  config.signal = signal
  if (!config.onBatchWait) {
    coreBudget.record()
    return config
  }
  return coreBudget.acquire(signal, config.onBatchWait).then(
    () => attachAuth(config),
    (error: unknown) => {
      if (signal.aborted) throw new axios.CanceledError()
      throw error
    },
  )
})

const attachLanguage = (config: InternalAxiosRequestConfig) => {
  const locale = requestLocale.get()
  if (locale && !config.headers.has('Accept-Language')) {
    config.headers.set('Accept-Language', locale)
  }
  return config
}

identityClient.interceptors.request.use(attachIdempotency)
apiClient.interceptors.request.use(attachIdempotency)
publicApiClient.interceptors.request.use(attachIdempotency)
identityClient.interceptors.request.use(attachLanguage)
apiClient.interceptors.request.use(attachLanguage)
publicApiClient.interceptors.request.use(attachLanguage)

// Unwrap { data: { data: T } } → T
const unwrap = (response: AxiosResponse): AxiosResponse => {
  const body = response.data as { data?: unknown } | null
  if (
    body &&
    typeof body === 'object' &&
    'data' in body &&
    body.data !== undefined
  ) {
    response.data = body.data
  }
  return response
}

const replayOwners = new WeakMap<SessionRetryConfig, AxiosInstance>()
const refreshCoordinator = createRefreshCoordinator({
  refresh: async () => (await sessionApi.refresh()).accessToken,
  setAccess: (token) => credentials.setAccess(token),
  clearAccess: () => credentials.clear(),
  replay: (request) => {
    const owner = replayOwners.get(request)
    if (!owner) {
      throw new Error('Authenticated request owner is unavailable')
    }
    return owner.request(request)
  },
})

const stampProblem = (error: AxiosError, problemSource: unknown = error) => {
  error.problem = normalizeApiProblem(problemSource)
  throw error
}

const recoverSession = (owner: AxiosInstance) => async (error: AxiosError) => {
  if (owner === apiClient && error.response?.status === 429) {
    const problem = normalizeApiProblem(error)
    if (problem.code === 'RATE_LIMIT_EXCEEDED' || !problem.code) {
      coreBudget.pause(Math.max(1, problem.retryAfterSeconds ?? 60))
      const config = error.config
      // Never replay a write or a provider rejection.
      if (
        config?.onBatchWait &&
        !config._batchRetried &&
        (config.method === 'get' || config.url?.endsWith('/preview'))
      ) {
        config._batchRetried = true
        return owner.request(config)
      }
    }
  }
  if (error.config) {
    replayOwners.set(error.config, owner)
  }

  try {
    return await refreshCoordinator.recover(error)
  } catch (terminalError) {
    stampProblem(error, terminalError)
  }
}

identityClient.interceptors.response.use(unwrap, recoverSession(identityClient))
apiClient.interceptors.response.use(unwrap, recoverSession(apiClient))
publicApiClient.interceptors.response.use(unwrap, (error: AxiosError) => {
  stampProblem(error)
})

declare module 'axios' {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars -- must match Axios declaration exactly
  interface AxiosRequestConfig<D = any> {
    onBatchWait?: (waiting: boolean) => void
    _batchRetried?: boolean
    idempotency?: IdempotentMutation
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars -- must match Axios declaration exactly
  interface InternalAxiosRequestConfig<D = any> {
    _sessionRetry?: boolean
    _sessionGeneration?: number
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars -- must match Axios declaration exactly
  interface AxiosError<T = unknown, D = any> {
    problem?: ApiProblem
  }
}
