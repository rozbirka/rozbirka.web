import { useEffect, useRef, useState } from 'react'
import { normalizeApiProblem } from '@/api/errors'
import { olxLiveApi, type OlxLivePublication } from '@/api/olx-live'
import { Button, ConfirmDialog, Notice } from '@/components/app'
import { useT } from '@/i18n'
import { tenantRequestScope } from '../tenant-request-scope'
import { olxPublicationMessages } from './olx-publication-messages'

export function OlxReplacementDraft({
  publication,
  accountId,
  disabled,
  onSaved,
  onPendingChange,
}: {
  publication: OlxLivePublication
  accountId: string | undefined | null
  disabled: boolean
  onSaved: (draft: OlxLivePublication) => void
  onPendingChange: ((busy: boolean) => void) | undefined
}) {
  const t = useT(olxPublicationMessages)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const { partId, advertId, content, revision, observedStatus } = publication
  if (
    !accountId ||
    !advertId ||
    !content ||
    !revision ||
    !publication.canReplace ||
    publication.excluded ||
    !publication.canWrite ||
    (observedStatus !== 'deleted' && observedStatus !== 'removed_by_moderator')
  )
    return null

  const prepare = async () => {
    if (request.current || disabled) return
    request.current = new AbortController()
    const signal = AbortSignal.any([
      request.current.signal,
      tenantRequestScope.signal,
    ])
    setPending(true)
    onPendingChange?.(true)
    setError(null)
    try {
      const draft = await olxLiveApi.saveDraft(partId, content, revision, {
        expectedAccountId: accountId,
        replaceAdvertId: advertId,
        signal,
      })
      if (signal.aborted) return
      setOpen(false)
      onSaved(draft)
    } catch (problem) {
      const code = normalizeApiProblem(problem).code
      if (!signal.aborted)
        setError(
          t(
            code === 'OLX_NOT_REPLACEABLE'
              ? 'replacementChanged'
              : code === 'OLX_DRAFT_CHANGED' ||
                  code === 'OLX_ADVERT_MISMATCH' ||
                  code === 'OLX_CONNECTION_CHANGED'
                ? 'changed'
                : code === 'OLX_PART_CHANGED'
                  ? 'invalid'
                  : 'replacementFailed',
          ),
        )
    } finally {
      request.current = null
      if (!signal.aborted) {
        setPending(false)
        onPendingChange?.(false)
      }
    }
  }
  return (
    <>
      <Button
        variant="primary"
        disabled={pending || disabled}
        onClick={() => {
          setError(null)
          setOpen(true)
        }}
      >
        {t('replacementDraft')}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t('replacementTitle', { id: advertId })}
        consequence={t('replacementConsequence')}
        confirmLabel={t('replacementDraft')}
        pending={pending}
        error={error}
        onConfirm={() => void prepare()}
      >
        {observedStatus === 'removed_by_moderator' && (
          <Notice tone="warn">
            {publication.moderationReason && (
              <p className="m-0 mb-1 break-words">
                {publication.moderationReason}
              </p>
            )}
            {t('replacementModeration')}
          </Notice>
        )}
      </ConfirmDialog>
    </>
  )
}
