import { Link } from 'react-router'
import {
  Amount,
  Button,
  Card,
  RecordIdentity,
  SkeletonRows,
  StatusPill,
} from '@/components/app'
import { useT } from '@/i18n'
import { olxImportMessages } from './olx-import-messages'
import { useOlxAdvertCollection } from './use-olx-advert-collection'

export function OlxImportPreview({
  accountId,
  href,
}: {
  accountId: string
  href: string
}) {
  const t = useT(olxImportMessages)
  const { current, setRequest } = useOlxAdvertCollection(accountId, false)
  return (
    <Card
      title={t('title')}
      aside={
        <Button size="sm" asChild>
          <Link to={href}>{t('review')}</Link>
        </Button>
      }
    >
      {current === undefined ? (
        <SkeletonRows rows={3} label={t('title')} />
      ) : current === null ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span role="alert">{t('loadFailed')}</span>
          <Button size="sm" onClick={() => setRequest({ page: 1, all: false })}>
            {t('retry')}
          </Button>
        </div>
      ) : current.adverts.length === 0 ? (
        <p className="rz-caption m-0">{t('empty')}</p>
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {current.adverts.slice(0, 3).map((advert) => (
            <li
              key={advert.id}
              className="flex min-w-0 flex-wrap items-center justify-between gap-2"
            >
              <RecordIdentity
                title={advert.title}
                subtitle={`№ ${advert.id}`}
              />
              {advert.linkedPart ? (
                <StatusPill tone="ok">{t('linked')}</StatusPill>
              ) : advert.price != null ? (
                <Amount
                  value={advert.price}
                  currency={advert.currency ?? null}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
