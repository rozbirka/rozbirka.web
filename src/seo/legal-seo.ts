import { OG_LOCALES, SITE_ORIGIN } from './landing-locales'

const legalDefaults = {
  landing: false,
  locale: 'uk',
  ogLocale: OG_LOCALES.uk,
  alternates: [],
  ogImage: 'https://rozbirka.pro/og-cover-20261111.png',
  faqSchema: false,
  includeInSitemap: true,
} as const

export const legalSeoEntries = [
  {
    ...legalDefaults,
    path: '/privacy',
    canonical: SITE_ORIGIN + '/privacy',
    h1: 'Як ми поводимось з даними',
    title: 'Політика конфіденційності | rozbirka',
    description:
      'Дізнайтеся, які дані збирає Rozbirka, як їх захищає, що передає підключеним сервісам і як відкликати доступ ChatGPT.',
  },
  {
    ...legalDefaults,
    path: '/terms',
    canonical: SITE_ORIGIN + '/terms',
    h1: 'Умови користування Rozbirka',
    title: 'Умови користування | rozbirka',
    description:
      'Умови користування Rozbirka для авторозбірок. Доступ команди, робота з даними та замовленнями, підписка й підключення ChatGPT.',
  },
] as const

export function legalStructuredData(entry: (typeof legalSeoEntries)[number]) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': entry.canonical + '#webpage',
        url: entry.canonical,
        name: entry.title,
        description: entry.description,
        inLanguage: entry.locale,
        publisher: {
          '@type': 'Organization',
          name: 'Rozbirka',
          url: SITE_ORIGIN + '/',
        },
      },
    ],
  }
}
