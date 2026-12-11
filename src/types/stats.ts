export type StatsRange = 'MONTH' | 'QUARTER' | 'YEAR'

export interface StatsTopItem {
  itemId: number
  name: string
  unit: string
  count: number
  quantity: number
}

export interface StatsTrendPoint {
  bucket: string
  label: string
  amount: number
}

export interface StatsOverview {
  range: StatsRange
  startDate: string
  spend: number
  spendIncomplete: boolean
  itemCount: number
  topItems: StatsTopItem[]
  selectedItemId: number | null
  selectedItemName: string
  trendUnit: string
  trend: StatsTrendPoint[]
}
