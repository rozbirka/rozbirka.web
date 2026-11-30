import { apiClient } from './client'
import type { RequestOptions } from './contracts'

/** Core catalog identifiers used to store part compatibility. */
export interface EquipmentType {
  id: string
  code: string
  name: string
}

export interface EquipmentMake {
  id: string
  equipmentTypeId: string
  name: string
}

export interface EquipmentModel {
  id: string
  makeId: string
  name: string
  aliases?: string[]
}

export interface EquipmentGeneration {
  id: string
  modelId: string
  name: string
  yearFrom?: number | null
  yearTo?: number | null
}

const requestConfig = (options: RequestOptions) =>
  options.signal ? { signal: options.signal } : {}

export const equipmentApi = {
  async types(options: RequestOptions = {}): Promise<EquipmentType[]> {
    return (
      await apiClient.get<EquipmentType[]>(
        '/equipment-types',
        requestConfig(options),
      )
    ).data
  },
  async makes(
    equipmentTypeId: string,
    query?: string,
    options: RequestOptions = {},
  ): Promise<EquipmentMake[]> {
    return (
      await apiClient.get<EquipmentMake[]>('/equipment-makes', {
        params: {
          equipment_type_id: equipmentTypeId,
          ...(query ? { q: query } : {}),
        },
        ...requestConfig(options),
      })
    ).data
  },
  async models(
    makeId: string,
    query?: string,
    options: RequestOptions = {},
  ): Promise<EquipmentModel[]> {
    return (
      await apiClient.get<EquipmentModel[]>('/equipment-models', {
        params: { make_id: makeId, ...(query ? { q: query } : {}) },
        ...requestConfig(options),
      })
    ).data
  },
  async generations(
    modelId: string,
    options: RequestOptions = {},
  ): Promise<EquipmentGeneration[]> {
    return (
      await apiClient.get<EquipmentGeneration[]>('/equipment-generations', {
        params: { model_id: modelId },
        ...requestConfig(options),
      })
    ).data
  },
}

export interface VehicleEquipmentSelection {
  brand: string
  model: string
  equipmentTypeId?: string
  makeId?: string
  modelId?: string | undefined
  generation?: string
  generationId?: string | undefined
  generationYearFrom?: number | null
  generationYearTo?: number | null
}
