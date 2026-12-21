import {
  type OlxCategory,
  type OlxPreparation,
  type OlxPrepareContent,
} from '@/api/olx-live'
import { partsApi, type PartCategory } from '@/api/parts'
import type { Locale } from '@/i18n'
import { createBatchReads, type BatchReads } from './olx-batch-reads'
import { createOlxDescriptionDraft } from './olx-description-draft'
import {
  fillOlxAttributes,
  fillMissingVehicles,
  initialOlxCategory,
  type OlxAutofillPart,
} from './olx-part-autofill'

export const maxDescriptionLength = 9000

export function suggestedVehicles(preparation: OlxPreparation) {
  return (
    preparation.suggestedVehicles ??
    (preparation.suggestedVehicle ? [preparation.suggestedVehicle] : [])
  )
}

export async function prepareOlxDraft({
  id,
  draft,
  preparation,
  categories,
  locale,
  signal,
  part,
  reads,
  partCategories = (signal) => partsApi.categories({ signal }),
}: {
  id: string
  draft: OlxPrepareContent
  preparation: OlxPreparation
  categories: readonly OlxCategory[]
  locale: Locale
  signal: AbortSignal
  reads?: BatchReads
  part?: OlxAutofillPart | undefined
  partCategories?: (signal: AbortSignal) => Promise<PartCategory[]>
}) {
  // The batch client may intentionally wait longer than the single-part
  // suggestion timeout. Axios still bounds the actual HTTP requests.
  const timeout = reads
    ? signal
    : AbortSignal.any([signal, AbortSignal.timeout(5000)])
  const [details, compatibility] = await Promise.all([
    part ??
      (reads ? reads.part(id) : partsApi.get(id, { signal: timeout })).catch(
        () => null,
      ),
    partsApi.compatibilities(id, reads?.options ?? { signal: timeout }).then(
      ({ items }) => items,
      () => [],
    ),
  ])
  const source: OlxAutofillPart = details ?? {
    name: preparation.part.title,
    condition: '',
    oemCode: null,
    partType: null,
    carBrand: null,
    compatCarBrand: null,
  }
  const mappedCategoryId =
    draft.categoryId == null && source.categoryId != null
      ? (await partCategories(timeout).catch(() => [])).find(
          (category) => category.id === source.categoryId && category.isLeaf,
        )?.olxCategoryId
      : undefined
  const categoryId =
    draft.categoryId ??
    initialOlxCategory(
      mappedCategoryId,
      categories,
      preparation.suggestions,
      source.name,
    )
  const suffixLength =
    preparation.listingSettings?.descriptionSuffix?.trim().length ?? 0
  const publicDescription = draft.publicDescription?.trim()
    ? draft.publicDescription
    : (preparation.part.publicDescription ??
      createOlxDescriptionDraft(
        preparation.part.title,
        source,
        compatibility,
        locale,
        maxDescriptionLength - (suffixLength ? suffixLength + 2 : 0),
      ))
  return {
    content: {
      ...draft,
      categoryId,
      categoryConfirmed:
        draft.categoryId == null
          ? categoryId !== null
          : draft.categoryConfirmed,
      publicDescription,
    },
    source: {
      part: source,
      compatibility,
      suggestedVehicles: suggestedVehicles(preparation),
      mappedCategoryId,
    },
  }
}

export function createBatchAutofill(
  signal: AbortSignal,
  locale: Locale,
  reads = createBatchReads(signal, () => undefined),
) {
  let categories: OlxCategory[] | undefined
  let partCategories: PartCategory[] | undefined
  async function prepare(id: string) {
    const preparation = await reads.preparation(id)
    reads.rememberVehicles(suggestedVehicles(preparation))
    return preparation
  }
  return async (id: string, draft: OlxPrepareContent) => {
    if (draft.categoryId != null && draft.publicDescription?.trim()) {
      if (Object.hasOwn(draft.attributes, 'compatibility_list')) return draft
      try {
        const items = await reads.attributes(draft.categoryId)
        if (
          !items.some(
            (attr) => attr.code === 'compatibility_list' && !attr.values.length,
          )
        )
          return draft
        const preparation = await prepare(id)
        const attributes = fillMissingVehicles(
          draft.attributes,
          items,
          suggestedVehicles(preparation),
        )
        return attributes === draft.attributes
          ? draft
          : { ...draft, attributes }
      } catch {
        signal.throwIfAborted()
        // Optional suggestions must not block an otherwise complete draft.
        return draft
      }
    }
    if (draft.categoryId == null) categories ??= await reads.categories()
    // Core includes the suggested compatible vehicle with the seller lookup.
    const preparation = await prepare(id)
    const { content, source } = await prepareOlxDraft({
      id,
      draft,
      preparation,
      categories: categories ?? [],
      locale,
      signal,
      reads,
      partCategories: async () =>
        (partCategories ??= await partsApi.categories(reads.options)),
    })
    signal.throwIfAborted()
    if (content.categoryId != null) {
      const items = await reads.attributes(content.categoryId)
      content.attributes = fillOlxAttributes(
        source.part,
        source.compatibility,
        items,
        content.attributes,
        source.suggestedVehicles,
      )
    }
    return content
  }
}
