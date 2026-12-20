import { defineStore } from 'pinia'
import { listRestock } from '@/api/restock'

const RESTOCK_TAB_INDEX = 2

export const useRestockStore = defineStore('restock', {
  state: () => ({
    pendingCount: 0
  }),
  actions: {
    syncTabBarBadge(): void {
      try {
        if (this.pendingCount > 0) {
          const text = this.pendingCount > 99 ? '99+' : String(this.pendingCount)
          uni.setTabBarBadge({ index: RESTOCK_TAB_INDEX, text })
        } else {
          uni.removeTabBarBadge({ index: RESTOCK_TAB_INDEX })
        }
      } catch {
        // 非 TabBar 页面调用时静默忽略，回到 Tab 页 onShow 会再次同步
      }
    },
    async refreshPendingCount(): Promise<void> {
      try {
        const list = await listRestock('PENDING')
        this.pendingCount = list.length
      } catch {
        this.pendingCount = 0
      }
      this.syncTabBarBadge()
    }
  }
})
