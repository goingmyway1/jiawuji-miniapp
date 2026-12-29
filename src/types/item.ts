export type StockState = 'NORMAL' | 'LOW' | 'OUT'
export type ItemStatus = 'ACTIVE' | 'ARCHIVED'
export type ItemSort = 'recent' | 'name' | 'low' | 'expiry'

export interface Category {
  id: number
  name: string
  iconKey: string
  sortOrder: number
  isDefault: boolean
  isProtected: boolean
  itemCount: number
}

export interface CategoryPayload {
  name?: string
  iconKey?: string
  sortOrder?: number
}

export interface PageResult<T> {
  list: T[]
  total: number
  page: number
  size: number
}

export interface ItemSummary {
  id: number
  name: string
  brand: string
  categoryId: number
  categoryName: string
  unit: string
  quantity: number
  minQuantity: number
  targetQuantity?: number | null
  defaultUsageAmount?: number
  stockState: StockState
  locationId: number | null
  locationName: string
  locationPath: string[]
  expiryDate: string | null
  effectiveExpiryDate?: string | null
  opened?: boolean
  openedDate?: string | null
  openedShelfDays?: number | null
  enableReplaceAlert?: boolean
  replaceCycleDays?: number | null
  lastReplacedDate?: string | null
  nextReplaceDate?: string | null
  status: ItemStatus
  updatedAt: string
}

export interface ItemLog {
  id: number
  action: 'INBOUND' | 'USE' | 'ADJUST' | 'DISCARD' | 'EXPIRED' | 'MOVE' | 'REVERSAL'
  quantity: number
  beforeQuantity: number
  afterQuantity: number
  unit: string
  fromLocationId: number | null
  toLocationId: number | null
  userId: number
  note: string
  createdAt: string
}

export interface ItemDetail extends ItemSummary {
  version: number
  specification: string
  note: string
  targetQuantity: number
  defaultUsageAmount: number
  enableStockAlert: boolean
  enableAutoRestock: boolean
  enableExpiryAlert: boolean
  purchaseDate: string | null
  purchasePrice: number | null
  productionDate: string | null
  shelfLifeDays: number | null
  openedDate: string | null
  openedShelfDays: number | null
  enableReplaceAlert: boolean
  replaceCycleDays: number | null
  lastReplacedDate: string | null
  nextReplaceDate: string | null
  recentLogs: ItemLog[]
  createdBy: number
  createdAt: string
}

export interface ItemPayload {
  categoryId: number
  name: string
  unit: string
  brand?: string
  specification?: string
  note?: string
  minQuantity?: number
  targetQuantity?: number
  defaultUsageAmount?: number
  enableStockAlert?: boolean
  enableAutoRestock?: boolean
  enableExpiryAlert?: boolean
  purchaseDate?: string | null
  purchasePrice?: number | null
  productionDate?: string | null
  shelfLifeDays?: number | null
  expiryDate?: string | null
  openedDate?: string | null
  openedShelfDays?: number | null
  enableReplaceAlert?: boolean
  replaceCycleDays?: number | null
  lastReplacedDate?: string | null
  initialQuantity?: number
  locationId?: number | null
}

export interface OpenItemPayload {
  openedDate?: string | null
  openedShelfDays?: number | null
}

export interface ReplaceItemPayload {
  replacedDate?: string | null
  deductStock?: boolean
}

export interface ItemQuery {
  keyword?: string
  categoryId?: number
  status?: StockState
  locationId?: number
  includeArchived?: boolean
  sort?: ItemSort
  page?: number
  size?: number
}

export interface CommandResult {
  undoRemainingMs?: number
  logId: number
  itemId: number
  itemName: string
  quantity: number
  unit: string
  stockState: StockState
}

export interface UsagePayload {
  amount?: number
  note?: string
}

export interface InboundPayload {
  amount: number
  locationId?: number | null
  purchasePrice?: number | null
  expiryDate?: string | null
  note?: string
}

export interface AdjustPayload {
  targetQuantity: number
  reason: string
}

export interface DiscardPayload {
  amount: number
  reason: string
}

export type ExpireMode = 'USE' | 'DISCARD' | 'MARK'

export interface ExpirePayload {
  amount?: number
  mode: ExpireMode
}
