import { apiClient } from './client'
import type { RequestOptions } from './contracts'

interface OlxAdvertAttributeView {
  code: string
  label: string
  values: string[]
}

interface OlxAdvertLink {
  error?: string | null
  excluded?: boolean | null
  lastSyncedAt?: string | null
  moderationReason?: string | null
  oemCode?: string | null
  partId?: string | null
  partName?: string | null
  publicationState?: string | null
  quantityAvailable?: number | null
  withdrawalReason?: string | null
}

interface OlxCompleteReconciliationRequest {
  accountId: string
}

interface OlxImportJobItemView {
  advertId: string
  error?: string | null
  fillMissingFields: boolean
  partId?: string | null
  quantity: number
  status: string
}

interface OlxLinkAdvertRequest {
  advertId: string
  expectedAccountId?: string | null
  expectedRevision?: string | null
}

export interface OlxListingSettings {
  cityId?: number | null
  contactName?: string | null
  contactPhone?: string | null
  descriptionSuffix?: string | null
  districtId?: number | null
}

interface OlxOptionView {
  code: string
  label: string
}

interface OlxPartSnapshot {
  currency?: string | null
  partId: string
  photos: string[]
  price?: number | null
  publicDescription?: string | null
  status: string
  title: string
}

interface OlxPreviewIssue {
  code: string
  field: string
}

interface OlxPublicationJobPart {
  partId: string
  revision: string
}

interface OlxPublicationJobResult {
  advertId?: string | null
  error?: string | null
  errorFields?: string[] | null
  observedStatus?: string | null
  partId: string
  status: string
}

interface OlxPublishRequest {
  expectedAccountId?: string | null
  expectedRevision: string
}

interface OlxReconciliationView {
  completedAt: string
}

interface OlxSaveDraftRequest {
  replaceAdvertId?: string
  content: OlxPrepareContent
  expectedAccountId?: string | null
  expectedRevision?: string | null
}

interface OlxSetExclusionRequest {
  excluded: boolean
  expectedAccountId: string
}

interface StartOlxImportJobItem {
  advertId: string
  fillMissingFields?: boolean | null
  quantity: number
}

export interface OlxAdvertPage {
  checkedAt: string
  hasMore: boolean
  isStale?: boolean | null
  items: OlxAdvert[]
  page: number
}

export interface OlxImportAdvert {
  advertId: string
  created: boolean
  partId: string
  updated: boolean
}

export interface ImportOlxAdvert {
  expectedAccountId: string
  fillMissingFields?: boolean | null
  intakeId?: string | null
  quantity: number
}

export interface OlxImportJob {
  accountId: string
  createdAt: string
  error?: string | null
  id: string
  items: OlxImportJobItemView[]
  processed: number
  retryOfJobId?: string | null
  status: string
  total: number
  updatedAt: string
}

export interface StartOlxImportJob {
  advertIds?: string[] | null
  expectedAccountId: string
  intakeId?: string | null
  items?: StartOlxImportJobItem[] | null
  operationId: string
  quantity?: number | null
}

export interface RetryOlxImportJob {
  advertIds: string[]
  operationId: string
}

export interface OlxAdvert {
  currency?: string | null
  externalId?: string | null
  id: string
  linkedPart?: OlxAdvertLink
  price?: number | null
  status: string
  title: string
  url?: string | null
}

export interface OlxAdvertDetails {
  activatedAt?: string | null
  advert: OlxAdvert
  advertiserType?: string | null
  attributes: OlxAdvertAttributeView[]
  autoExtendEnabled?: boolean | null
  categoryId?: number | null
  categoryName?: string | null
  checkedAt?: string | null
  cityId?: number | null
  cityName?: string | null
  contactName?: string | null
  contactPhone?: string | null
  createdAt?: string | null
  description?: string | null
  districtId?: number | null
  districtName?: string | null
  isStale?: boolean | null
  negotiable?: boolean | null
  photos: string[]
  validTo?: string | null
}

export interface OlxLocalAdvert {
  draftReadiness?: 'ready' | 'incomplete' | 'excluded' | 'unavailable' | null
  currency?: string | null
  error?: string | null
  excluded: boolean
  oemCode?: string | null
  partId: string
  partName: string
  price?: number | null
  publicationState?: string | null
  quantityAvailable: number
  requiresData: boolean
}

export interface OlxLocalAdvertPage {
  hasMore: boolean
  items: OlxLocalAdvert[]
  page: number
}

export interface OlxCategory {
  id: number
  name: string
  path: string
  photosLimit: number
}

export interface OlxAttribute {
  code: string
  label: string
  max?: number | null
  min?: number | null
  multiple: boolean
  numeric: boolean
  required: boolean
  values: OlxOptionView[]
}

export interface OlxVehicleOption {
  code: string
  label: string
  make: string
}

export interface OlxCity {
  county?: string | null
  id: number
  municipality?: string | null
  name: string
  region: string
}

export interface OlxDistrict {
  id: number
  name: string
}

export interface OlxPreparation {
  listingSettings?: OlxListingSettings
  part: OlxPartSnapshot
  staleCatalogueCheckedAt?: string | null
  suggestedAdvertiserType?: string | null
  suggestedVehicle?: OlxVehicleOption
  suggestedVehicles?: OlxVehicleOption[] | null
  suggestions: OlxCategory[]
}

export interface OlxPrepareContent {
  advertiserType: string
  attributes: Record<string, string[]>
  categoryConfirmed: boolean
  categoryId?: number | null
  cityId?: number | null
  contactName: string
  contactPhone: string
  districtId?: number | null
  publicDescription: string
  useDraftSellerDetails?: boolean | null
}

export interface OlxPreview {
  category?: OlxCategory
  issues: OlxPreviewIssue[]
  part: OlxPartSnapshot
}

export interface OlxLivePublication {
  advertId?: string | null
  canLinkExisting: boolean
  canRestore?: boolean | null
  canReplace?: boolean
  previousAdvertIds?: string[] | null
  canWrite: boolean
  checkedAt?: string | null
  content?: OlxPrepareContent
  error?: string | null
  errorFields?: string[] | null
  excluded: boolean
  moderationReason?: string | null
  observedStatus?: string | null
  partId: string
  removeRequested: boolean
  requiresManualRestore?: boolean | null
  revision?: string | null
  state: string
  submissionRevision?: string | null
  url?: string | null
}

export interface OlxPublicationJob {
  accountId: string
  createdAt: string
  error?: string | null
  id: string
  inFlightPartId?: string | null
  partNames: Record<string, string>
  partOems: Record<string, string>
  parts: OlxPublicationJobPart[]
  requestedByName?: string | null
  results: OlxPublicationJobResult[]
  retryOfJobId?: string | null
  status: string
  updatedAt: string
}

export interface StartOlxPublicationJob {
  accountId: string
  operationId: string
  parts: OlxPublicationJobPart[]
}

export interface RetryOlxPublicationJob {
  expectedRevisions?: Record<string, string> | null
  operationId: string
  partIds: string[]
}

type PublicationTarget = RequestOptions & {
  expectedAccountId?: string
  expectedAdvertId?: string
}

function publicationOptions({
  expectedAccountId,
  expectedAdvertId,
  ...options
}: PublicationTarget) {
  return {
    ...options,
    params: { expectedAccountId, expectedAdvertId },
    timeout: 100000,
  }
}

const live = '/integrations/olx/live'
export const olxLiveApi = {
  async startPublicationJob(
    request: StartOlxPublicationJob,
    options: RequestOptions = {},
  ): Promise<OlxPublicationJob> {
    return (
      await apiClient.post<OlxPublicationJob>(
        `${live}/publication-jobs`,
        request,
        options,
      )
    ).data
  },
  async retryPublicationJob(
    id: string,
    request: RetryOlxPublicationJob,
    options: RequestOptions = {},
  ): Promise<OlxPublicationJob> {
    return (
      await apiClient.post<OlxPublicationJob>(
        `${live}/publication-jobs/${encodeURIComponent(id)}/retry`,
        request,
        options,
      )
    ).data
  },
  async publicationJob(
    id: string,
    options: RequestOptions = {},
  ): Promise<OlxPublicationJob> {
    return (
      await apiClient.get<OlxPublicationJob>(
        `${live}/publication-jobs/${encodeURIComponent(id)}`,
        options,
      )
    ).data
  },
  async publicationJobs(
    options: RequestOptions = {},
  ): Promise<OlxPublicationJob[]> {
    return (
      await apiClient.get<OlxPublicationJob[]>(
        `${live}/publication-jobs`,
        options,
      )
    ).data
  },
  async completeReconciliation(
    accountId: string,
    options: RequestOptions = {},
  ): Promise<OlxReconciliationView> {
    const request: OlxCompleteReconciliationRequest = { accountId }
    return (
      await apiClient.post<OlxReconciliationView>(
        '/integrations/olx/reconciliation/complete',
        request,
        options,
      )
    ).data
  },
  async publication(
    id: string,
    options: RequestOptions = {},
  ): Promise<OlxLivePublication> {
    return (
      await apiClient.get<OlxLivePublication>(
        `${live}/parts/${encodeURIComponent(id)}/publication`,
        options,
      )
    ).data
  },
  async saveDraft(
    id: string,
    content: OlxPrepareContent,
    expectedRevision: string | null,
    {
      expectedAccountId,
      replaceAdvertId,
      ...options
    }: RequestOptions & {
      expectedAccountId?: string
      replaceAdvertId?: string
    } = {},
  ): Promise<OlxLivePublication> {
    const request: OlxSaveDraftRequest = {
      ...(replaceAdvertId ? { replaceAdvertId } : {}),
      content,
      expectedRevision,
      ...(expectedAccountId ? { expectedAccountId } : {}),
    }
    return (
      await apiClient.put<OlxLivePublication>(
        `${live}/parts/${encodeURIComponent(id)}/draft`,
        request,
        options,
      )
    ).data
  },
  async link(
    id: string,
    advertId: string,
    expectedRevision: string | null,
    {
      expectedAccountId,
      ...options
    }: RequestOptions & { expectedAccountId?: string } = {},
  ): Promise<OlxLivePublication> {
    const request: OlxLinkAdvertRequest = {
      advertId,
      expectedRevision,
      ...(expectedAccountId ? { expectedAccountId } : {}),
    }
    return (
      await apiClient.post<OlxLivePublication>(
        `${live}/parts/${encodeURIComponent(id)}/link`,
        request,
        { ...options, timeout: 60000 },
      )
    ).data
  },
  async publish(
    id: string,
    expectedRevision: string,
    {
      expectedAccountId,
      ...options
    }: RequestOptions & { expectedAccountId?: string } = {},
  ): Promise<OlxLivePublication> {
    const request: OlxPublishRequest = {
      expectedRevision,
      ...(expectedAccountId ? { expectedAccountId } : {}),
    }
    return (
      await apiClient.post<OlxLivePublication>(
        `${live}/parts/${encodeURIComponent(id)}/publish`,
        request,
        { ...options, timeout: 100000 },
      )
    ).data
  },
  async refreshPublication(
    id: string,
    options: PublicationTarget = {},
  ): Promise<OlxLivePublication> {
    return (
      await apiClient.post<OlxLivePublication>(
        `${live}/parts/${encodeURIComponent(id)}/refresh`,
        {},
        publicationOptions(options),
      )
    ).data
  },
  async remove(
    id: string,
    options: PublicationTarget = {},
  ): Promise<OlxLivePublication> {
    return (
      await apiClient.post<OlxLivePublication>(
        `${live}/parts/${encodeURIComponent(id)}/remove`,
        {},
        publicationOptions(options),
      )
    ).data
  },
  async setExclusion(
    id: string,
    request: OlxSetExclusionRequest,
    options: RequestOptions = {},
  ): Promise<OlxLivePublication> {
    return (
      await apiClient.put<OlxLivePublication>(
        `${live}/parts/${encodeURIComponent(id)}/exclusion`,
        request,
        options,
      )
    ).data
  },
  async restore(
    id: string,
    options: PublicationTarget = {},
  ): Promise<OlxLivePublication> {
    return (
      await apiClient.post<OlxLivePublication>(
        `${live}/parts/${encodeURIComponent(id)}/restore`,
        {},
        publicationOptions(options),
      )
    ).data
  },
  async deletePublication(
    id: string,
    options: RequestOptions & {
      expectedAccountId: string
      expectedAdvertId: string
    },
  ): Promise<OlxLivePublication> {
    return (
      await apiClient.delete<OlxLivePublication>(
        `${live}/parts/${encodeURIComponent(id)}/publication`,
        publicationOptions(options),
      )
    ).data
  },
  async city(id: number, options: RequestOptions = {}): Promise<OlxCity> {
    return (
      await apiClient.get<OlxCity>(`${live}/cities/${id}`, {
        ...options,
        timeout: 60000,
      })
    ).data
  },
  async adverts(
    page: number,
    {
      expectedAccountId,
      advertId,
      refresh,
      ...options
    }: RequestOptions & {
      expectedAccountId?: string
      advertId?: string
      refresh?: boolean
    } = {},
  ): Promise<OlxAdvertPage> {
    return (
      await apiClient.get<OlxAdvertPage>(`${live}/adverts`, {
        ...options,
        params: { page, expectedAccountId, advertId, refresh },
        timeout: 45000,
      })
    ).data
  },
  async importAdvert(
    advertId: string,
    request: ImportOlxAdvert,
    options: RequestOptions = {},
  ): Promise<OlxImportAdvert> {
    return (
      await apiClient.post<OlxImportAdvert>(
        `${live}/adverts/${encodeURIComponent(advertId)}/import`,
        request,
        { ...options, timeout: 120000 },
      )
    ).data
  },
  async startImportJob(
    request: StartOlxImportJob,
    options: RequestOptions = {},
  ): Promise<OlxImportJob> {
    return (
      await apiClient.post<OlxImportJob>(
        `${live}/import-jobs`,
        request,
        options,
      )
    ).data
  },
  async importJobs(options: RequestOptions = {}): Promise<OlxImportJob[]> {
    return (await apiClient.get<OlxImportJob[]>(`${live}/import-jobs`, options))
      .data
  },
  async retryImportJob(
    id: string,
    request: RetryOlxImportJob,
    options: RequestOptions = {},
  ): Promise<OlxImportJob> {
    return (
      await apiClient.post<OlxImportJob>(
        `${live}/import-jobs/${encodeURIComponent(id)}/retry`,
        request,
        options,
      )
    ).data
  },
  async importJob(
    id: string,
    options: RequestOptions = {},
  ): Promise<OlxImportJob> {
    return (
      await apiClient.get<OlxImportJob>(
        `${live}/import-jobs/${encodeURIComponent(id)}`,
        options,
      )
    ).data
  },
  async localAdverts(
    page: number,
    expectedAccountId: string,
    { partIds, ...options }: RequestOptions & { partIds?: string[] } = {},
  ): Promise<OlxLocalAdvertPage> {
    return (
      await apiClient.get<OlxLocalAdvertPage>(`${live}/adverts/local`, {
        ...options,
        params: { page, expectedAccountId, partIds },
        paramsSerializer: { indexes: null },
      })
    ).data
  },
  async advertDetails(
    id: string,
    expectedAccountId: string | undefined,
    options: RequestOptions = {},
  ): Promise<OlxAdvertDetails> {
    return (
      await apiClient.get<OlxAdvertDetails>(
        `${live}/adverts/${encodeURIComponent(id)}`,
        { ...options, params: { expectedAccountId }, timeout: 45000 },
      )
    ).data
  },
  async preparation(
    id: string,
    {
      includeSellerType,
      ...options
    }: RequestOptions & { includeSellerType?: boolean } = {},
  ): Promise<OlxPreparation> {
    return (
      await apiClient.get<OlxPreparation>(
        `${live}/parts/${encodeURIComponent(id)}/preparation`,
        { ...options, params: { includeSellerType }, timeout: 45000 },
      )
    ).data
  },
  async compatibilityMakes(options: RequestOptions = {}): Promise<string[]> {
    return (
      await apiClient.get<string[]>(`${live}/compatibility-makes`, options)
    ).data
  },
  async compatibilityModels(
    params: { q?: string; code?: string; oem?: string },
    options: RequestOptions = {},
  ): Promise<OlxVehicleOption[]> {
    return (
      await apiClient.get<OlxVehicleOption[]>(`${live}/compatibility-models`, {
        ...options,
        params,
      })
    ).data
  },
  async categories(options: RequestOptions = {}): Promise<OlxCategory[]> {
    return (
      await apiClient.get<OlxCategory[]>(`${live}/categories`, {
        ...options,
        timeout: 60000,
      })
    ).data
  },
  async attributes(
    id: number,
    options: RequestOptions = {},
  ): Promise<OlxAttribute[]> {
    return (
      await apiClient.get<OlxAttribute[]>(
        `${live}/categories/${id}/attributes`,
        {
          ...options,
          timeout: 60000,
        },
      )
    ).data
  },
  async cities(
    this: void,
    query: string,
    options: RequestOptions = {},
  ): Promise<OlxCity[]> {
    return (
      await apiClient.get<OlxCity[]>(`${live}/cities`, {
        ...options,
        params: { query },
        timeout: 60000,
      })
    ).data
  },
  async districts(
    id: number,
    options: RequestOptions = {},
  ): Promise<OlxDistrict[]> {
    return (
      await apiClient.get<OlxDistrict[]>(`${live}/cities/${id}/districts`, {
        ...options,
        timeout: 60000,
      })
    ).data
  },
  async preview(
    id: string,
    content: OlxPrepareContent,
    options: RequestOptions = {},
  ): Promise<OlxPreview> {
    return (
      await apiClient.post<OlxPreview>(
        `${live}/parts/${encodeURIComponent(id)}/preview`,
        content,
        { ...options, timeout: 60000 },
      )
    ).data
  },
}
