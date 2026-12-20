import type { StockState } from './item'

export type LocationType = 'ROOM' | 'AREA' | 'CABINET' | 'DRAWER' | 'BOX' | 'FRIDGE' | 'OTHER'

export interface LocationItem {
  id: number
  parentId: number | null
  name: string
  type: LocationType
  path: string
  depth: number
  description: string
  sortOrder: number
  itemCount: number
  childCount: number
}

export interface LocationItemRef {
  itemId: number
  name: string
  quantity: number
  unit: string
  status: StockState
  expiryDate: string | null
}

export interface LocationDetail {
  id: number
  parentId: number | null
  name: string
  type: LocationType
  path: string
  pathNames: string[]
  depth: number
  description: string
  sortOrder: number
  itemCount: number
  lowCount: number
  outCount: number
  childCount: number
  children: LocationItem[]
  items: LocationItemRef[]
}

export interface LocationPayload {
  parentId?: number | null
  name?: string
  type?: LocationType
  description?: string
  sortOrder?: number
}

export interface ApplyLocationTemplateResult {
  templateKey: string
  createdCount: number
}

export type StickerThemeKey = 'cream' | 'botanical' | 'retro' | 'berry'

export interface LocationWxacodeView {
  base64Png: string
  locationName: string
  fullPath: string
  theme?: StickerThemeKey
  placeholder: boolean
}

export interface FlatLocation extends LocationItem {
  displayName: string
  pathNames: string[]
  fullPath: string
}
