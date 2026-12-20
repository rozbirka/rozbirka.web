import {
  olxLiveApi,
  type OlxAttribute,
  type OlxCategory,
  type OlxPreparation,
  type OlxPrepareContent,
} from '@/api/olx-live'
import { partsApi, type PartCategory } from '@/api/parts'
import type { Locale } from '@/i18n'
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
  partCategories = (signal) => partsApi.categories({ signal }),
}: {
  id: string
  draft: OlxPrepareContent
  preparation: OlxPreparation
  categories: readonly OlxCategory[]
  locale: Locale
  signal: AbortSignal
  part?: OlxAutofillPart | undefined
  partCategories?: (signal: AbortSignal) => Promise<PartCategory[]>
}) {
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(5000)])
  const [details, compatibility] = await Promise.all([
    part ?? partsApi.get(id, { signal: timeout }).catch(() => null),
    partsApi.compatibilities(id, { signal: timeout }).then(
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

// Only catalogues are shared within one review. Each part has its own suggestions and fitment.
export function createBatchAutofill(signal: AbortSignal, locale: Locale) {
  let categories: OlxCategory[] | undefined
  let partCategories: PartCategory[] | undefined
  const attributes = new Map<number, OlxAttribute[]>()
  async function categoryAttributes(categoryId: number) {
    const cached = attributes.get(categoryId)
    if (cached) return cached
    const items = await olxLiveApi.attributes(categoryId, { signal })
    attributes.set(categoryId, items)
    return items
  }
  return async (id: string, draft: OlxPrepareContent) => {
    if (draft.categoryId != null && draft.publicDescription?.trim()) {
      if (Object.hasOwn(draft.attributes, 'compatibility_list')) return draft
      try {
        const items = await categoryAttributes(draft.categoryId)
        if (
          !items.some(
            (attr) => attr.code === 'compatibility_list' && !attr.values.length,
          )
        )
          return draft
        const preparation = await olxLiveApi.preparation(id, {
          signal,
          includeSellerType: true,
        })
        return {
          ...draft,
          attributes: fillMissingVehicles(
            draft.attributes,
            items,
            suggestedVehicles(preparation),
          ),
        }
      } catch {
        signal.throwIfAborted()
        // Optional suggestions must not block an otherwise complete draft.
        return draft
      }
    }
    if (draft.categoryId == null)
      categories ??= await olxLiveApi.categories({ signal })
    // Core includes the suggested compatible vehicle with the seller lookup.
    const preparation = await olxLiveApi.preparation(id, {
      signal,
      includeSellerType: true,
    })
    const { content, source } = await prepareOlxDraft({
      id,
      draft,
      preparation,
      categories: categories ?? [],
      locale,
      signal,
      partCategories: async (signal) =>
        (partCategories ??= await partsApi.categories({ signal })),
    })
    signal.throwIfAborted()
    if (content.categoryId != null) {
      const items = await categoryAttributes(content.categoryId)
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
