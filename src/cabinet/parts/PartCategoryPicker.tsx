import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CircleAlert,
  CircleCheck,
  Info,
  LoaderCircle,
  SearchX,
} from 'lucide-react'
import { partsApi, type PartCategory } from '@/api/parts'
import { Button, SelectPicker } from '@/components/app'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'
import { partFormMessages } from './part-form-messages'

const emptyValue = 'none'

export function PartCategoryPicker({
  name,
  value,
  onChange,
  suggest = false,
}: {
  name: string
  value?: number | null | undefined
  onChange: (value: number | null) => void
  suggest?: boolean
}) {
  const t = useT(partFormMessages)
  const [categories, setCategories] = useState<PartCategory[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [recommendation, setRecommendation] = useState<{
    name: string
    id: number | null
    failed?: boolean
  } | null>(null)
  /* The category last taken from a suggestion and the name it answered:
     while it is still the value, the row says where it came from, and a
     different name is looked up again. A category picked by hand is left alone. */
  const [applied, setApplied] = useState<{ id: number; name: string } | null>(
    null,
  )
  const root = useRef<HTMLDivElement>(null)
  const title = name.trim()
  const fromSuggestion = value != null && value === applied?.id
  const canSuggest =
    suggest &&
    status === 'ready' &&
    (value == null || (fromSuggestion && title !== applied.name)) &&
    title.length >= 3 &&
    title.length <= 200

  useEffect(() => {
    if (!canSuggest) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void partsApi.suggestCategory(title, { signal: controller.signal }).then(
        (id) => {
          if (!controller.signal.aborted) setRecommendation({ name: title, id })
        },
        () => {
          if (!controller.signal.aborted)
            setRecommendation({ name: title, id: null, failed: true })
        },
      )
    }, 600)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [canSuggest, title])

  useEffect(() => {
    const controller = new AbortController()
    void partsApi.categories({ signal: controller.signal }).then(
      (result) => {
        if (controller.signal.aborted) return
        setCategories(result)
        setStatus('ready')
      },
      () => {
        if (!controller.signal.aborted) setStatus('error')
      },
    )
    return () => controller.abort()
  }, [attempt])

  const leafOptions = useMemo(() => {
    const byId = new Map(categories.map((category) => [category.id, category]))
    return categories
      .filter((category) => category.isLeaf)
      .map((category) => {
        const path: string[] = []
        let parent = byId.get(category.parentId ?? 0)
        while (parent) {
          path.unshift(parent.name)
          parent = byId.get(parent.parentId ?? 0)
        }
        return {
          value: String(category.id),
          label: category.name,
          description: path.join(' / '),
        }
      })
      .sort((a, b) => a.label.localeCompare(b.label, 'uk'))
  }, [categories])
  const answer =
    canSuggest && recommendation?.name === title ? recommendation : null
  const suggestedOption =
    answer?.id != null
      ? leafOptions.find((option) => option.value === String(answer.id))
      : undefined
  const suggestion =
    suggest && fromSuggestion && (!canSuggest || answer?.id === value)
      ? ({
          state: 'applied',
          Icon: CircleCheck,
          tone: 'text-state-ok',
        } as const)
      : !canSuggest
        ? null
        : answer === null
          ? ({
              state: 'searching',
              Icon: LoaderCircle,
              tone: 'text-app-dim motion-safe:animate-spin',
            } as const)
          : suggestedOption
            ? ({ state: 'found', Icon: Info, tone: 'text-state-info' } as const)
            : answer.failed
              ? ({
                  state: 'failed',
                  Icon: CircleAlert,
                  tone: 'text-state-danger',
                } as const)
              : ({
                  state: 'noMatch',
                  Icon: SearchX,
                  tone: 'text-app-dim',
                } as const)

  return (
    <div className="grid gap-2" ref={root}>
      <SelectPicker
        label={t('category')}
        showLabel
        options={[
          { value: emptyValue, label: t('noCategory') },
          ...leafOptions,
        ]}
        value={value == null ? emptyValue : String(value)}
        placeholder={t('category')}
        disabled={status !== 'ready'}
        busy={status === 'loading'}
        onValueChange={(selected) =>
          onChange(selected === emptyValue ? null : Number(selected))
        }
      />
      {status === 'error' ? (
        <div className="flex flex-wrap items-center gap-2" role="status">
          <span className="rz-caption">{t('categoriesUnavailable')}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatus('loading')
              setAttempt((current) => current + 1)
            }}
          >
            {t('retry')}
          </Button>
        </div>
      ) : null}
      {suggestion ? (
        <div className="flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1">
          <p
            className="text-app-ink m-0 flex min-w-0 items-center gap-2"
            role="status"
          >
            <suggestion.Icon
              aria-hidden
              className={cn('size-3.5 shrink-0', suggestion.tone)}
            />
            {suggestion.state === 'found' && suggestedOption ? (
              <span className="min-w-0">
                <span className="text-app-muted">
                  {t('suggestedCategory')}:{' '}
                </span>
                {suggestedOption.description
                  ? `${suggestedOption.description} / `
                  : null}
                <span className="rz-strong font-medium">
                  {suggestedOption.label}
                </span>
              </span>
            ) : (
              t(
                (
                  {
                    applied: 'categoryApplied',
                    searching: 'categorySuggesting',
                    failed: 'categorySuggestFailed',
                    noMatch: 'categoryNoMatch',
                    found: 'suggestedCategory',
                  } as const
                )[suggestion.state],
              )
            )}
          </p>
          {suggestion.state === 'found' && suggestedOption ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const id = Number(suggestedOption.value)
                setApplied({ id, name: title })
                onChange(id)
                // The button leaves with the suggestion; keep focus in the field.
                root.current?.querySelector<HTMLElement>('button')?.focus()
              }}
            >
              {t('applyCategory')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
