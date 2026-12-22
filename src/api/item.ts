import { request } from '@/utils/request'
import { buildQuery } from './query'
import type {
  AdjustPayload,
  CommandResult,
  DiscardPayload,
  ExpirePayload,
  InboundPayload,
  ItemDetail,
  ItemLog,
  ItemPayload,
  ItemQuery,
  ItemSummary,
  OpenItemPayload,
  PageResult,
  ReplaceItemPayload,
  UsagePayload
} from '@/types/item'

export function listItems(query: ItemQuery = {}): Promise<PageResult<ItemSummary>> {
  const params = {
    keyword: query.keyword,
    categoryId: query.categoryId,
    status: query.status,
    locationId: query.locationId,
    includeArchived: query.includeArchived ? true : undefined,
    sort: query.sort,
    page: query.page,
    size: query.size
  }
  return request<PageResult<ItemSummary>>(`/items${buildQuery(params)}`)
}

export function getItem(id: number): Promise<ItemDetail> {
  return request<ItemDetail>(`/items/${id}`)
}

export function createItem(payload: ItemPayload): Promise<ItemDetail> {
  return request<ItemDetail>('/items', { method: 'POST', data: payload })
}

export function updateItem(id: number, payload: ItemPayload): Promise<ItemDetail> {
  return request<ItemDetail>(`/items/${id}`, { method: 'PUT', data: payload })
}

export function markItemOpened(id: number, payload: OpenItemPayload = {}): Promise<ItemDetail> {
  return request<ItemDetail>(`/items/${id}/open`, { method: 'POST', data: payload })
}

export function replaceItem(
  id: number,
  payload: ReplaceItemPayload = {},
  key?: string
): Promise<ItemDetail> {
  return request<ItemDetail>(`/items/${id}/replace`, {
    method: 'POST',
    data: payload,
    idempotencyKey: key
  })
}

export function archiveItem(id: number): Promise<void> {
  return request<void>(`/items/${id}/archive`, { method: 'POST' })
}

export function restoreItem(id: number): Promise<void> {
  return request<void>(`/items/${id}/restore`, { method: 'POST' })
}

export function deleteItem(id: number): Promise<void> {
  return request<void>(`/items/${id}`, { method: 'DELETE' })
}

export function recordUsage(id: number, payload: UsagePayload, key: string): Promise<CommandResult> {
  return request<CommandResult>(`/items/${id}/usage`, {
    method: 'POST',
    data: payload,
    idempotencyKey: key
  })
}

export function undoUsage(id: number, logId: number, key: string): Promise<CommandResult> {
  return request<CommandResult>(`/items/${id}/usage/${logId}/undo`, { method: 'POST', idempotencyKey: key })
}

export function inboundItem(id: number, payload: InboundPayload, key: string): Promise<CommandResult> {
  return request<CommandResult>(`/items/${id}/inbound`, {
    method: 'POST',
    data: payload,
    idempotencyKey: key
  })
}

export function adjustItem(id: number, payload: AdjustPayload, key: string): Promise<CommandResult> {
  return request<CommandResult>(`/items/${id}/adjust`, {
    method: 'POST',
    data: payload,
    idempotencyKey: key
  })
}

export function discardItem(id: number, payload: DiscardPayload, key: string): Promise<CommandResult> {
  return request<CommandResult>(`/items/${id}/discard`, {
    method: 'POST',
    data: payload,
    idempotencyKey: key
  })
}

export function handleExpired(id: number, payload: ExpirePayload, key: string): Promise<CommandResult> {
  return request<CommandResult>(`/items/${id}/expire-handle`, {
    method: 'POST',
    data: payload,
    idempotencyKey: key
  })
}

export function moveItem(id: number, locationId: number | null, key: string): Promise<CommandResult> {
  return request<CommandResult>(`/items/${id}/location`, {
    method: 'PUT',
    data: { locationId },
    idempotencyKey: key
  })
}

export function listItemLogs(id: number, page: number, size = 20): Promise<PageResult<ItemLog>> {
  return request<PageResult<ItemLog>>(`/items/${id}/logs${buildQuery({ page, size })}`)
}
