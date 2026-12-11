export type NotificationFilter = 'ALL' | 'STOCK' | 'EXPIRY' | 'FAMILY'

export interface NotificationItem {
  id: number
  type: string
  level: 'FAMILY' | 'PERSONAL'
  itemId: number | null
  title: string
  content: string
  createdAt: string
  isRead: boolean
}

export interface NotificationPreference {
  stockAlert: boolean
  expiryAlert: boolean
  familyAlert: boolean
  expiryWindowDays: number
  subscribeEnabled: boolean
  dailySummaryHour: number
  quotas: Record<string, number>
}

export interface PreferencePayload {
  stockAlert: boolean
  expiryAlert: boolean
  familyAlert: boolean
  expiryWindowDays: number
  subscribeEnabled: boolean
  dailySummaryHour: number
}
