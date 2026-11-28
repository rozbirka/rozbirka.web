import { useEffect, useMemo, useState } from 'react'
import { partsApi, type PartCategory } from '@/api/parts'
import { Button, SelectPicker } from '@/components/app'
import { useT } from '@/i18n'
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
  } | null>(null)
  const title = name.trim()
  const canSuggest =
    suggest &&
    status === 'ready' &&
    value == null &&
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
          if (!controller.signal.aborted) setRecommendation(null)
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
  const suggestedOption =
    canSuggest && recommendation?.name === title && recommendation.id != null
      ? leafOptions.find((option) => option.value === String(recommendation.id))
      : undefined

  return (
    <div className="grid gap-2">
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
      {suggestedOption ? (
        <div className="grid justify-items-start gap-1">
          <span className="rz-caption">{t('suggestedCategory')}</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onChange(Number(suggestedOption.value))}
          >
            {suggestedOption.label}
          </Button>
          <span className="rz-caption">{suggestedOption.description}</span>
        </div>
      ) : null}
    </div>
  )
}
