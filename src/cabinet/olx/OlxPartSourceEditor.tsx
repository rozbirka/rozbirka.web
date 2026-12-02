import { useEffect, useRef, useState, type FormEvent } from 'react'
import { normalizeApiProblem } from '@/api/errors'
import { partsApi, type PartDetail } from '@/api/parts'
import { Button, Field, Notice, TextArea, TextInput } from '@/components/app'
import { commonMessages, useT } from '@/i18n'
import { isLostResponse, lostResponseMessages } from '../lost-response'
import { cabinetModules } from '../module-registry'
import { useLatestMutationGuard } from '../use-latest-mutation-guard'
import { olxLiveMessages } from './olx-live-messages'
import { maxOlxTitleLength, olxTitleLengthIssue } from './olx-title-length'

export function OlxPartSourceEditor({
  id,
  field,
  initial,
  onSaved,
  onClose,
  onPendingChange,
}: {
  id: string
  field: 'name' | 'description'
  initial: string
  onSaved: (part: PartDetail) => void
  onClose: () => void
  onPendingChange: (pending: boolean) => void
}) {
  const t = useT(olxLiveMessages)
  const tc = useT(commonMessages)
  const tl = useT(lostResponseMessages)
  const { requireLatestMutation } = useLatestMutationGuard(cabinetModules.parts)
  const editingName = field === 'name'
  const [value, setValue] = useState(initial)
  const nameIssue = editingName ? olxTitleLengthIssue(value.trim()) : null
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const nameInput = useRef<HTMLInputElement>(null)
  const descriptionInput = useRef<HTMLTextAreaElement>(null)
  const inFlight = useRef(false)
  const life = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    life.current = controller
    ;(editingName ? nameInput : descriptionInput).current?.focus()
    return () => controller.abort()
  }, [editingName])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = value.trim()
    const active = life.current?.signal
    if (!active || active.aborted || inFlight.current) return
    if (nameIssue) return
    if (text === initial) {
      onClose()
      return
    }
    inFlight.current = true
    setPending(true)
    onPendingChange(true)
    setError(null)
    let signal: AbortSignal | undefined
    try {
      const scope = requireLatestMutation({ quota: false })
      signal = AbortSignal.any([active, scope.signal])
      let saved: PartDetail
      try {
        saved = await partsApi.update(
          id,
          {
            ...(editingName
              ? { name: text }
              : { publicDescription: text || null }),
            desiredSalePrice: { isSet: false },
          },
          { signal },
        )
      } catch (failure) {
        if (signal.aborted || !isLostResponse(failure)) throw failure
        setChecking(true)
        try {
          saved = await partsApi.get(id, { signal })
        } catch {
          if (!signal.aborted) setError(tl('checkFailed'))
          return
        }
        if (signal.aborted) return
        if (
          (editingName ? saved.name : (saved.publicDescription ?? '')) !== text
        ) {
          setError(tl('notSaved'))
          return
        }
      }
      if (signal.aborted) return
      onSaved(saved)
      onClose()
    } catch (failure) {
      if (active.aborted || signal?.aborted) return
      const problem = normalizeApiProblem(failure)
      setError(
        Object.values(problem.fieldErrors ?? {}).flat()[0] ?? problem.message,
      )
    } finally {
      inFlight.current = false
      if (!active.aborted) {
        setPending(false)
        setChecking(false)
        onPendingChange(false)
      }
    }
  }

  return (
    <form
      className="rz-inset grid gap-3"
      onSubmit={(event) => void save(event)}
    >
      <Field
        label={t(editingName ? 'partName' : 'description')}
        hint={editingName && !nameIssue ? t('title_length') : undefined}
        error={
          nameIssue ? t(nameIssue.key, { count: nameIssue.count }) : undefined
        }
        required={editingName}
      >
        {editingName ? (
          <TextInput
            ref={nameInput}
            disabled={pending}
            maxLength={maxOlxTitleLength}
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              setError(null)
            }}
          />
        ) : (
          <TextArea
            ref={descriptionInput}
            disabled={pending}
            maxLength={9000}
            rows={5}
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              setError(null)
            }}
          />
        )}
      </Field>
      {checking && <Notice role="status">{tl('checking')}</Notice>}
      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}
      <div className="rz-btn-row justify-end">
        <Button disabled={pending} onClick={onClose}>
          {tc('cancel')}
        </Button>
        <Button
          type="submit"
          disabled={pending || nameIssue !== null}
          aria-busy={pending}
        >
          {pending ? tc('saving') : tc('save')}
        </Button>
      </div>
    </form>
  )
}
