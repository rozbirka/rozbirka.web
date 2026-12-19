import { apiClient } from './client'
import type { RequestOptions } from './contracts'

export interface TrackingAttention {
  delayedCount: number
  items: TrackingAttentionItem[]
  page: number
  pageSize: number
  pausedCount: number
  total: number
}

export interface TrackingAttentionItem {
  direction: string
  integrationId: string
  number?: string | null
  orderId: string
  orderNumber: number
  paused: boolean
  reason: string
  shipmentId: string
  since: string
}

export async function getTrackingAttention(
  page = 1,
  options: RequestOptions = {},
): Promise<TrackingAttention> {
  const { data } = await apiClient.get<TrackingAttention>(
    '/shipping/tracking-attention',
    {
      params: { page, pageSize: 10 },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  )
  return data
}
