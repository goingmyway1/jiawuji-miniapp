import { request } from '@/utils/request'
import { buildQuery } from './query'
import type {
  NotificationFilter,
  NotificationItem,
  NotificationPreference,
  PreferencePayload
} from '@/types/notification'
import type { PageResult } from '@/types/item'

export function listNotifications(
  filter: NotificationFilter,
  page: number,
  size = 20
): Promise<PageResult<NotificationItem>> {
  return request<PageResult<NotificationItem>>(
    `/notifications${buildQuery({ filter, page, size })}`
  )
}

export function getUnreadCount(): Promise<number> {
  return request<number>('/notifications/unread-count')
}

export function markNotificationRead(id: number): Promise<void> {
  return request<void>(`/notifications/${id}/read`, { method: 'POST' })
}

export function markAllNotificationsRead(): Promise<void> {
  return request<void>('/notifications/read-all', { method: 'POST' })
}

export function getNotificationPreference(): Promise<NotificationPreference> {
  return request<NotificationPreference>('/notification-preferences')
}

export function saveNotificationPreference(
  payload: PreferencePayload
): Promise<NotificationPreference> {
  return request<NotificationPreference>('/notification-preferences', {
    method: 'PUT',
    data: payload
  })
}

export function recordSubscription(templateCode: string): Promise<NotificationPreference> {
  return request<NotificationPreference>('/notification-preferences/subscriptions', {
    method: 'POST',
    data: { templateCode }
  })
}
