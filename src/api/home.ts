import type { FamilyInfo } from '@/types/family'
import type { ProfileResult } from './auth'
import { request } from '@/utils/request'

export interface HomeCounts {
  itemTotal: number
  categoryCount: number
  locationCount: number
  lowCount: number
  outCount: number
  expiringCount: number
  pendingCount: number
}

export interface HomeOverview {
  notice?: string
  showActivity?: boolean
  family: FamilyInfo
  profile: ProfileResult
  counts: HomeCounts
  unreadCount: number
  stock: { name: string; quantity: number; unit: string }[]
  expiring: { name: string; effectiveExpiryDate: string }[]
}

export function getHomeOverview(): Promise<HomeOverview> {
  return request<HomeOverview>('/home/overview')
}
