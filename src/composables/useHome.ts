import { computed, ref } from 'vue'
import { getHomeOverview, type HomeCounts, type HomeOverview } from '@/api/home'
import { getCurrentFamily } from '@/api/family'
import { listActivities } from '@/api/activity'
import type { ActivityItem } from '@/types/activity'
import { useUserStore } from '@/stores/user'
import { useRestockStore } from '@/stores/restock'
import { readHomeCache, saveHomeCache } from '@/utils/homeCache'
import { features } from '@/utils/features'
import { ApiError } from '@/utils/request'
import { errorMessage } from '@/utils/ui'

export function useHome() {
  const user = useUserStore()
  const restock = useRestockStore()
  const overview = ref<HomeOverview | null>(null)
  const cached = ref<HomeCounts | null>(null)
  const counts = computed(() => overview.value?.counts ?? cached.value)
  const pageError = ref('')
  const loading = ref(user.isLoggedIn)
  const activities = ref<ActivityItem[]>([])
  const activityStatus = ref('')
  let sequence = 0

  async function loadActivities(current: number, familyId: number): Promise<void> {
    if (!features.homeActivity) return
    activityStatus.value = '动态加载中…'
    try {
      const result = await listActivities({ page: 1, size: 5 })
      if (current !== sequence || familyId !== user.family?.id) return
      activities.value = result.list
      activityStatus.value = ''
    } catch {
      if (current === sequence) activityStatus.value = '动态暂时无法加载'
    }
  }

  async function refresh(): Promise<void> {
    const current = ++sequence
    pageError.value = ''
    cached.value = null
    if (!user.isLoggedIn || overview.value?.family.id !== user.family?.id) {
      overview.value = null
      activities.value = []
    }
    loading.value = user.isLoggedIn && !overview.value
    if (!user.isLoggedIn) {
      restock.syncTabBarBadge()
      return
    }

    // 缓存仅在家庭身份核实后展示。核实请求并行进行，不阻塞实时数据。
    const previous = loading.value ? readHomeCache() : null
    if (previous) {
      const family = user.family ? Promise.resolve(user.family) : getCurrentFamily()
      family.then(verified => {
        if (current === sequence && loading.value && previous.familyId === verified.id) {
          cached.value = previous.counts
        }
      }).catch(() => undefined)
    }
    try {
      const result = await getHomeOverview()
      if (current !== sequence) return
      if (result.family.id !== user.family?.id) activities.value = []
      user.setFamily(result.family)
      user.user = { ...result.profile, avatar: user.user?.avatar || '' }
      overview.value = result
      restock.pendingCount = result.counts.pendingCount
      restock.syncTabBarBadge()
      saveHomeCache(result.family.id, result.counts)
      void loadActivities(current, result.family.id)
    } catch (error) {
      if (current !== sequence) return
      if (error instanceof ApiError && error.code === 11002) {
        user.clearFamily()
        overview.value = null
        activities.value = []
        uni.reLaunch({ url: '/pages/family-setup/index' })
        return
      }
      pageError.value = errorMessage(error)
    } finally {
      if (current === sequence) {
        loading.value = false
        cached.value = null
      }
    }
  }

  return { overview, counts, pageError, loading, activities, activityStatus, refresh }
}
