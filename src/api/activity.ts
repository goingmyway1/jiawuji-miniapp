import { request } from '@/utils/request'
import { buildQuery } from './query'
import type { ActivityItem, ActivityQuery } from '@/types/activity'
import type { PageResult } from '@/types/item'

export function listActivities(query: ActivityQuery = {}): Promise<PageResult<ActivityItem>> {
  const params = {
    days: query.days,
    memberId: query.memberId,
    group: query.group,
    itemId: query.itemId,
    page: query.page,
    size: query.size
  }
  return request<PageResult<ActivityItem>>(`/activities${buildQuery(params)}`)
}
