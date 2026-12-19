import type { BillingState, PlanUsageDto, SubscriptionDto } from '../api/types'

export const ALL_PERMISSIONS = [
  'olx.integration.manage',
  'olx.publications.manage',
  'cars.view',
  'cars.manage',
  'parts.view',
  'parts.manage',
  'inventory.view',
  'inventory.count',
  'inventory.manage',
  'inventory.adjust',
  'inventory.zones.manage',
  'orders.view',
  'orders.manage',
  'customers.view',
  'customers.manage',
  'finance.view',
  'finance.manage',
  'team.view',
  'team.manage',
  'intakes.view',
  'intakes.manage',
  'stickers.manage',
  'reports.view',
  'reports.manage',
  'billing.view',
  'billing.manage',
] as const

/** Canonical permissions accepted when authoring the cabinet registry. */
export type Permission = (typeof ALL_PERMISSIONS)[number]

export interface CoreMePermissionsDto {
  role: string
  permissions: string[]
  features: string[]
  entitlement?: {
    state: BillingState
    usage: {
      [Key in keyof PlanUsageDto]: { used: number; max?: number | null }
    }
  }
  cabinetParityRollout: {
    configuration: string
    claim: {
      audiences: string[]
      grants: string[]
      subjectId: string
      version: number
    }
  }
}

/**
 * Legacy rollout data is accepted for wire compatibility but does not control access.
 */
export type MePermissionsDto = Omit<
  CoreMePermissionsDto,
  'cabinetParityRollout'
> & {
  cabinetParityRollout?: CoreMePermissionsDto['cabinetParityRollout'] | null
}

export type TenantEntitlementDto = NonNullable<MePermissionsDto['entitlement']>

type DeepReadonly<T> = T extends readonly (infer Item)[]
  ? readonly DeepReadonly<Item>[]
  : T extends object
    ? { readonly [Key in keyof T]: DeepReadonly<T[Key]> }
    : T

export type TenantSubscriptionSnapshot = DeepReadonly<SubscriptionDto>
export type TenantEntitlementSnapshot = DeepReadonly<TenantEntitlementDto>

/** Effective tenant-scoped access, preserving permissions unknown to this client. */
export interface TenantAccessSnapshot {
  readonly userId: string
  readonly tenantId: string
  readonly generation: number
  readonly role: string
  readonly permissions: ReadonlySet<string>
  readonly features: ReadonlySet<string>
  readonly entitlement: TenantEntitlementSnapshot | null
  readonly subscription: TenantSubscriptionSnapshot | null
  readonly cabinetParityRollout?: DeepReadonly<
    CoreMePermissionsDto['cabinetParityRollout']
  > | null
}

export type TenantAccessState =
  | { status: 'loading'; snapshot: null; error: null }
  | { status: 'ready'; snapshot: TenantAccessSnapshot; error: null }
  | { status: 'error'; snapshot: null; error: unknown }
