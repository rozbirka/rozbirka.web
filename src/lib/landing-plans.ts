import type { PublicPlanDto } from '@/api/types'
import type { PlanCode } from '@/lib/plan-selection'
import { SOURCE_LOCALE, type Locale } from '@/i18n/locales'
import { defineMessages, translate, type MessageKey } from '@/i18n/messages'

export interface LandingPlan {
  code: PlanCode
  name: 'Pro'
  price: string
  period: string
  trialDays: 14
  description: string
  perks: string[]
  ctaLabel: string
}

/** Plan card copy of the public landing (names and prices are not text). */
export const landingPlanMessages = defineMessages({
  uk: {
    period: 'місяць',
    proDescription:
      'Авто, партії, запчастини, користувачі й каси без обмежень.',
    proPerk1: 'Необмежена кількість авто, партій і запчастин',
    proPerk2: 'Користувачі й каси без обмежень',
    proPerk3: 'Звіти та QR-коди',
    proCta: 'Почати 14 днів безкоштовно',
  },
  'en-GB': {
    period: 'month',
    proDescription: 'Unlimited cars, batches, parts, users and tills.',
    proPerk1: 'Unlimited cars, batches and parts',
    proPerk2: 'Unlimited users and tills',
    proPerk3: 'Reports and QR codes',
    proCta: 'Start 14-day free trial',
  },
  pl: {
    period: 'miesiąc',
    proDescription:
      'Samochody, partie, części, użytkownicy i kasy bez limitów.',
    proPerk1: 'Samochody, partie i części bez limitów',
    proPerk2: 'Użytkownicy i kasy bez limitów',
    proPerk3: 'Raporty i kody QR',
    proCta: 'Zacznij 14 dni za darmo',
  },
})

/** Plans shown when the API catalog is unavailable, in `locale`. */
export function fallbackLandingPlans(
  locale: Locale = SOURCE_LOCALE,
): readonly LandingPlan[] {
  const t = (key: MessageKey<typeof landingPlanMessages>) =>
    translate(landingPlanMessages, locale, key)
  return [
    {
      code: 'pro_monthly',
      name: 'Pro',
      price: '$59',
      period: t('period'),
      trialDays: 14,
      description: t('proDescription'),
      perks: [t('proPerk1'), t('proPerk2'), t('proPerk3')],
      ctaLabel: t('proCta'),
    },
  ]
}

/** Ukrainian fallback plans (the source copy). */
export const FALLBACK_LANDING_PLANS: readonly LandingPlan[] =
  fallbackLandingPlans(SOURCE_LOCALE)

/** Plans the landing sells. */
const order: PlanCode[] = ['pro_monthly']

const featureContract = [
  'intake_management',
  'multi_cash_registers',
  'qr_codes',
  'reports.advanced',
  'team_collaboration',
] as const

const contracts = {
  pro_monthly: {
    amount: 59,
    features: featureContract,
    limits: {
      cars: null,
      intakes: null,
      parts: null,
      users: null,
      cashRegisters: null,
      photosPerPart: null,
    },
  },
} as const

function isPublicPlan(value: unknown): value is PublicPlanDto {
  if (!value || typeof value !== 'object') return false
  const plan = value as Partial<PublicPlanDto>
  return (
    typeof plan.code === 'string' &&
    typeof plan.name === 'string' &&
    typeof plan.amount === 'number' &&
    plan.currency === 'USD' &&
    plan.interval === '1m' &&
    plan.trialDays === 14 &&
    !!plan.limits &&
    typeof plan.limits === 'object' &&
    Array.isArray(plan.features) &&
    plan.features.every((feature) => typeof feature === 'string')
  )
}

function mapPlan(
  plan: PublicPlanDto,
  fallbackPlans: readonly LandingPlan[],
): LandingPlan | null {
  if (!Object.hasOwn(contracts, plan.code)) return null
  const code = plan.code as keyof typeof contracts
  const fallback = fallbackPlans.find((candidate) => candidate.code === code)
  const contract = contracts[code]
  const limitsMatch = Object.entries(contract.limits).every(
    ([key, value]) =>
      (plan.limits[key as keyof PublicPlanDto['limits']] ?? null) === value,
  )
  const expectedFeatures = [...contract.features].sort()
  const featuresMatch =
    plan.features.length === contract.features.length &&
    [...plan.features]
      .sort()
      .every((feature, index) => feature === expectedFeatures[index])

  if (fallback === undefined) return null
  if (
    plan.name !== fallback.name ||
    plan.amount !== contract.amount ||
    !limitsMatch ||
    !featuresMatch
  ) {
    return null
  }

  return { ...fallback, price: `$${plan.amount}` }
}

/**
 * Validated API catalog mapped onto the landing cards in `locale`; any
 * mismatch with the published contract falls back to the static plans.
 */
export function resolveLandingPlans(
  value: unknown,
  locale: Locale = SOURCE_LOCALE,
): readonly LandingPlan[] {
  const fallbackPlans = fallbackLandingPlans(locale)
  if (!Array.isArray(value)) return fallbackPlans
  const mapped = value
    .filter(isPublicPlan)
    .map((plan) => mapPlan(plan, fallbackPlans))
    .filter((plan): plan is LandingPlan => plan !== null)
  if (mapped.length !== order.length) return fallbackPlans
  const byCode = new Map(mapped.map((plan) => [plan.code, plan]))
  if (byCode.size !== order.length) return fallbackPlans
  return order.map((code) => byCode.get(code)!)
}
