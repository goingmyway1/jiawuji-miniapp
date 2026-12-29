export type RestockSource = 'AUTO' | 'MANUAL'
export type RestockStatus = 'PENDING' | 'PURCHASED' | 'CANCELED'
export type PurchaseMode = 'STOCK' | 'MARK_ONLY'

export interface RestockView {
  id: number
  itemId: number | null
  categoryId?: number | null
  categoryName?: string | null
  categoryIconKey?: string | null
  name: string
  source: RestockSource
  quantity: number
  unit: string
  locationId: number | null
  purchasePrice: number | null
  status: RestockStatus
  stocked: boolean
  createdBy: number
  purchasedBy: number | null
  purchasedAt: string | null
  note: string
  createdAt: string
  updatedAt: string
}

export interface RestockCreatePayload {
  itemId?: number
  name?: string
  quantity: number
  unit?: string
  locationId?: number | null
  purchasePrice?: number | null
  note?: string
}

export interface BatchRestockResult {
  createdCount: number
  skippedCount: number
}

export interface RestockUpdatePayload {
  quantity?: number
  purchasePrice?: number | null
  locationId?: number | null
  note?: string
}

export interface PurchaseItemPayload {
  id: number
  quantity?: number
  purchasePrice?: number | null
  locationId?: number | null
}

export interface PurchasePayload {
  mode: PurchaseMode
  items: PurchaseItemPayload[]
}

export interface PurchaseSuccessItem {
  id: number
  itemId: number | null
  categoryId?: number | null
  categoryName?: string | null
  categoryIconKey?: string | null
  quantity: number
  stocked: boolean
}

export interface PurchaseFailItem {
  id: number
  code: number
  message: string
}

export interface PurchaseResult {
  success: PurchaseSuccessItem[]
  failed: PurchaseFailItem[]
}
