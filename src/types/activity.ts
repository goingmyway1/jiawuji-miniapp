export type ActivityGroup = 'STOCK' | 'ITEM' | 'CATEGORY' | 'LOCATION' | 'MEMBER' | 'FAMILY' | 'OTHER'

export interface ActivityItem {
  id: number
  source: 'STOCK' | 'AUDIT'
  action: string
  group: ActivityGroup
  userId: number
  userName: string
  userAvatar: string
  itemId: number | null
  targetId: number | null
  targetType: string
  targetName: string | null
  beforeQuantity: number | null
  afterQuantity: number | null
  unit: string
  note: string
  createdAt: string
}

export interface ActivityQuery {
  days?: number
  memberId?: number
  group?: ActivityGroup | ''
  itemId?: number
  page?: number
  size?: number
}
