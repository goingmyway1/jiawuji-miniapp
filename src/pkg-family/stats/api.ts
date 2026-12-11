import { request } from '@/utils/request'
import { buildQuery } from '@/api/query'
import type { StatsOverview, StatsRange } from '@/types/stats'

export function getStatsOverview(range: StatsRange, itemId?: number): Promise<StatsOverview> {
  return request<StatsOverview>(`/stats/overview${buildQuery({ range, itemId })}`)
}
