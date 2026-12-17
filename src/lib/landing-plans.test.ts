import { describe, expect, it } from 'vitest'
import {
  FALLBACK_LANDING_PLANS,
  fallbackLandingPlans,
  resolveLandingPlans,
} from './landing-plans'

export const apiPlans = [
  {
    code: 'lite_monthly',
    name: 'Lite',
    amount: 19,
    currency: 'USD',
    interval: '1m',
    trialDays: 14,
    limits: {
      cars: 3,
      intakes: 0,
      parts: 100,
      users: 1,
      cashRegisters: 1,
      photosPerPart: null,
    },
    features: [],
  },
  {
    code: 'pro_monthly',
    name: 'Pro',
    amount: 59,
    currency: 'USD',
    interval: '1m',
    trialDays: 14,
    limits: {
      cars: null,
      intakes: null,
      parts: null,
      users: null,
      cashRegisters: null,
      photosPerPart: null,
    },
    features: [
      'intake_management',
      'reports.advanced',
      'team_collaboration',
      'multi_cash_registers',
      'qr_codes',
    ],
  },
  {
    code: 'enterprise_monthly',
    name: 'Enterprise',
    amount: 299,
    currency: 'USD',
    interval: '1m',
    trialDays: 14,
    limits: {
      cars: null,
      intakes: null,
      parts: null,
      users: null,
      cashRegisters: null,
      photosPerPart: null,
    },
    features: [
      'intake_management',
      'reports.advanced',
      'team_collaboration',
      'multi_cash_registers',
      'qr_codes',
    ],
  },
]

describe('landing plan contract', () => {
  it('maps the complete validated API catalog in canonical order', () => {
    expect(resolveLandingPlans([...apiPlans].reverse())).toEqual([
      expect.objectContaining({
        code: 'pro_monthly',
        price: '$59',
        trialDays: 14,
        perks: [
          'Необмежена кількість авто, партій і запчастин',
          'Користувачі й каси без обмежень',
          'Звіти та QR-коди',
        ],
      }),
    ])
    expect(resolveLandingPlans(apiPlans)).toHaveLength(1)
  })

  it('never offers the Enterprise plan on the landing', () => {
    expect(fallbackLandingPlans().map((plan) => plan.code)).toEqual([
      'pro_monthly',
    ])
    expect(JSON.stringify(resolveLandingPlans(apiPlans))).not.toMatch(
      /enterprise|\$299/i,
    )
  })

  it('falls back when any required plan is missing or malformed', () => {
    expect(
      resolveLandingPlans(apiPlans.filter((plan) => plan.name !== 'Pro')),
    ).toEqual(FALLBACK_LANDING_PLANS)
    expect(
      resolveLandingPlans([...apiPlans, { ...apiPlans[1]!, trialDays: 7 }]),
    ).toEqual(FALLBACK_LANDING_PLANS)
    expect(resolveLandingPlans(null)).toEqual(FALLBACK_LANDING_PLANS)
  })

  it('never maps unsupported product claims', () => {
    const text = JSON.stringify(resolveLandingPlans(apiPlans))
    expect(text).not.toMatch(
      /api access|multi-location|priority support|analytics|bulk export/i,
    )
  })

  it('localizes plan copy without changing names, prices or the contract', () => {
    expect(resolveLandingPlans(apiPlans, 'en-GB')).toEqual([
      expect.objectContaining({
        code: 'pro_monthly',
        name: 'Pro',
        price: '$59',
        period: 'month',
        description: 'Unlimited cars, batches, parts, users and tills.',
        perks: [
          'Unlimited cars, batches and parts',
          'Unlimited users and tills',
          'Reports and QR codes',
        ],
        ctaLabel: 'Start 14-day free trial',
      }),
    ])
    expect(resolveLandingPlans(null, 'pl')).toEqual(fallbackLandingPlans('pl'))
    expect(fallbackLandingPlans('pl')[0]).toMatchObject({
      period: 'miesiąc',
      perks: [
        'Samochody, partie i części bez limitów',
        'Użytkownicy i kasy bez limitów',
        'Raporty i kody QR',
      ],
    })
    expect(fallbackLandingPlans()).toEqual(FALLBACK_LANDING_PLANS)
  })
})
