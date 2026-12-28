import { useState } from 'react'
import { Button } from '@/components/app'
import { useT } from '@/i18n'
import { accessMessages } from './access-messages'

import type { Preview } from './approval-preview'

export function RawPreview({ text }: { text: string }) {
  return (
    <pre
      dir="ltr"
      className="rz-inset text-caption m-0 max-h-64 overflow-y-auto font-mono wrap-anywhere whitespace-pre-wrap"
      tabIndex={0}
    >
      {text}
    </pre>
  )
}

function Rows({ field, rows }: { field: string; rows: string[] }) {
  const t = useT(accessMessages)
  const [page, setPage] = useState(0)
  const start = page * 25
  const end = Math.min(start + 25, rows.length)
  return (
    <section className="grid gap-2" aria-label={field}>
      <p className="m-0" aria-live="polite">
        <code>{field}</code> · {start + 1}–{end} / {rows.length}
      </p>
      <RawPreview
        key={page}
        text={rows
          .slice(start, end)
          .map((row, index) => String(start + index + 1) + '. ' + row)
          .join('\n')}
      />
      {rows.length > 25 && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="quiet"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            {t('previous')}
          </Button>
          <Button
            variant="quiet"
            disabled={end === rows.length}
            onClick={() => setPage(page + 1)}
          >
            {t('next')}
          </Button>
        </div>
      )}
    </section>
  )
}

export function BatchPreview({ preview }: { preview: Preview }) {
  const t = useT(accessMessages)
  return (
    <>
      <strong>{t('records', { count: String(preview.count) })}</strong>
      {preview.shared !== '{}' && <RawPreview text={preview.shared} />}
      {Object.entries(preview.lists).map(([field, rows]) => (
        <Rows key={field} field={field} rows={rows} />
      ))}
    </>
  )
}
