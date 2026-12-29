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

export type ChecklistItem = Pick<ItemSummary, 'id' | 'name' | 'brand' | 'unit' | 'quantity' |
  'stockState' | 'locationName' | 'locationPath' | 'expiryDate' | 'openedDate' | 'openedShelfDays'>
type ItemOption = Pick<ItemSummary, 'id' | 'name'>
type LocationAlert = { locationId: number; out: boolean }

// 旧后台会忽略 projection 并限制每页 100 条，按实际收到的条数判断是否继续。
async function collectPages<T>(fetchPage: (page: number) => Promise<PageResult<T>>): Promise<T[]> {
  const rows: T[] = []
  for (let page = 1; ; page++) {
    const result = await fetchPage(page)
    rows.push(...result.list)
    if (!result.list.length || rows.length >= result.total) return rows
  }
}

export function checklistItems(): Promise<ChecklistItem[]> {
  return collectPages(page => request<PageResult<ChecklistItem>>(`/items?projection=checklist&page=${page}&size=300`))
}

export function itemOptions(): Promise<ItemOption[]> {
  return collectPages(page => request<PageResult<ItemOption>>(`/items?projection=options&sort=name&page=${page}&size=300`))
}

export async function locationAlerts(): Promise<LocationAlert[]> {
  const first = await request<LocationAlert[] | PageResult<ItemSummary>>('/items?projection=alerts&status=LOW&page=1&size=100')
  if (Array.isArray(first)) return first
  const [low, out] = await Promise.all([
    collectPages(page => page === 1 ? Promise.resolve(first) : listItems({ status: 'LOW', page, size: 100 })),
    collectPages(page => listItems({ status: 'OUT', page, size: 100 }))
  ])
  return [...low, ...out].flatMap(item => item.locationId
    ? [{ locationId: item.locationId, out: item.stockState === 'OUT' }] : [])
}

export function getItem(id: number): Promise<ItemDetail> {
  return request<ItemDetail>(`/items/${id}?versioned=true`)
}

export function createItem(payload: ItemPayload): Promise<ItemDetail> {
  return request<ItemDetail>('/items', { method: 'POST', data: payload })
}

export function updateItem(id: number, payload: ItemPayload, version: number): Promise<ItemDetail> {
  return request<ItemDetail>(`/items/${id}`, { method: 'PUT', data: { ...payload, version } })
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

export async function recordUsage(id: number, payload: UsagePayload, key: string): Promise<CommandResult> {
  const started = Date.now()
  const result = await request<CommandResult>(`/items/${id}/usage`, {
    method: 'POST',
    data: payload,
    idempotencyKey: key
  })
  // 使用相对时间避免手机与服务端时钟偏差，预留撤销请求的网络时间。
  const elapsed = Math.max(0, Date.now() - started)
  const remaining = Math.max(0, (result.undoRemainingMs ?? 5000) - elapsed - 250)
  return { ...result, undoRemainingMs: remaining }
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
