import { request } from '@/utils/request'
import { buildQuery } from './query'
import type {
  BatchRestockResult,
  PurchasePayload,
  PurchaseResult,
  RestockCreatePayload,
  RestockStatus,
  RestockUpdatePayload,
  RestockView
} from '@/types/restock'

export function listRestock(status?: RestockStatus): Promise<RestockView[]> {
  return request<RestockView[]>(`/restock${buildQuery({ status })}`)
}

export function createRestock(payload: RestockCreatePayload): Promise<RestockView> {
  return request<RestockView>('/restock', { method: 'POST', data: payload })
}

export function batchCreateRestock(items: RestockCreatePayload[]): Promise<BatchRestockResult> {
  return request<BatchRestockResult>('/restock/batch', {
    method: 'POST',
    data: { items }
  })
}

export function updateRestock(id: number, payload: RestockUpdatePayload): Promise<RestockView> {
  return request<RestockView>(`/restock/${id}`, { method: 'PUT', data: payload })
}

export function cancelRestock(id: number): Promise<RestockView> {
  return request<RestockView>(`/restock/${id}/cancel`, { method: 'POST' })
}

export function purchaseRestock(payload: PurchasePayload, key: string): Promise<PurchaseResult> {
  return request<PurchaseResult>('/restock/purchase', {
    method: 'POST',
    data: payload,
    idempotencyKey: key
  })
}

export function stockRestock(id: number, key: string): Promise<RestockView> {
  return request<RestockView>(`/restock/${id}/stock`, {
    method: 'POST',
    idempotencyKey: key
  })
}
