import type { HomeCounts } from '@/api/home'

export const HOME_CACHE_KEY = 'home_counts_v1'
const ttl = 5 * 60 * 1000

interface CachedCounts {
  familyId: number
  at: number
  counts: HomeCounts
}

export function readHomeCache(): CachedCounts | null {
  try {
    const saved = uni.getStorageSync(HOME_CACHE_KEY) as CachedCounts
    if (!saved?.familyId || !saved.counts || !Number.isFinite(saved.at)) return null
    const age = Date.now() - saved.at
    return age >= 0 && age < ttl ? saved : null
  } catch {
    return null
  }
}

export function saveHomeCache(familyId: number, counts: HomeCounts): void {
  // 不保存昵称、邀请码、物品名称和动态。缓存失败不能影响正常展示。
  try {
    uni.setStorageSync(HOME_CACHE_KEY, { familyId, at: Date.now(), counts })
  } catch {
    // 本机存储空间不足时继续使用内存数据。
  }
}
