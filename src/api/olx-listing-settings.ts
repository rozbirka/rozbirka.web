import { apiClient } from './client'
import type { RequestOptions } from './contracts'
import type { OlxCity, OlxDistrict, OlxListingSettings } from './olx-live'

export type OlxListingSettingsView = Required<OlxListingSettings>
export type OlxListingSettingsRequest = OlxListingSettings

const base = '/integrations/olx/listing-settings'

const normalize = (settings: OlxListingSettings): OlxListingSettingsView => ({
  contactName: settings.contactName ?? null,
  contactPhone: settings.contactPhone ?? null,
  cityId: settings.cityId ?? null,
  districtId: settings.districtId ?? null,
  descriptionSuffix: settings.descriptionSuffix ?? null,
})

export const olxListingSettingsApi = {
  async get(options: RequestOptions = {}): Promise<OlxListingSettingsView> {
    return normalize(
      (await apiClient.get<OlxListingSettings>(base, options)).data,
    )
  },

  async update(
    request: OlxListingSettingsRequest,
    options: RequestOptions = {},
  ): Promise<OlxListingSettingsView> {
    return normalize(
      (await apiClient.put<OlxListingSettings>(base, request, options)).data,
    )
  },

  async cities(
    this: void,
    query: string,
    options: RequestOptions = {},
  ): Promise<OlxCity[]> {
    return (
      await apiClient.get<OlxCity[]>(`${base}/cities`, {
        ...options,
        params: { query },
        timeout: 60000,
      })
    ).data
  },

  async city(cityId: number, options: RequestOptions = {}): Promise<OlxCity> {
    return (
      await apiClient.get<OlxCity>(`${base}/cities/${cityId}`, {
        ...options,
        timeout: 60000,
      })
    ).data
  },

  async districts(
    cityId: number,
    options: RequestOptions = {},
  ): Promise<OlxDistrict[]> {
    return (
      await apiClient.get<OlxDistrict[]>(`${base}/cities/${cityId}/districts`, {
        ...options,
        timeout: 60000,
      })
    ).data
  },
}
