import { request } from '@/utils/request'
import { buildQuery } from './query'
import type { LocationDetail, LocationItem, LocationPayload, LocationType } from '@/types/location'

export interface LocationQuery {
  type?: LocationType
  parentId?: number
}

export function listLocations(query: LocationQuery = {}): Promise<LocationItem[]> {
  return request<LocationItem[]>(`/locations${buildQuery({ type: query.type, parentId: query.parentId })}`)
}

export function getLocation(id: number): Promise<LocationDetail> {
  return request<LocationDetail>(`/locations/${id}`)
}

export function createLocation(payload: LocationPayload): Promise<LocationItem> {
  return request<LocationItem>('/locations', { method: 'POST', data: payload })
}

export function updateLocation(id: number, payload: LocationPayload): Promise<LocationItem> {
  return request<LocationItem>(`/locations/${id}`, { method: 'PUT', data: payload })
}

export function deleteLocation(
  id: number,
  strategy?: 'MOVE' | 'UNASSIGN',
  targetLocationId?: number
): Promise<void> {
  return request<void>(
    `/locations/${id}${buildQuery({ strategy, targetLocationId })}`,
    { method: 'DELETE' }
  )
}
