import { defineStore } from 'pinia'
import { getPendingCount } from '@/api/restock'
import { tabBar } from '@/pages.json'

const tabRoutes = tabBar.list.map(item => item.pagePath)
const RESTOCK_TAB_INDEX = tabRoutes.indexOf('pages/restock/index')

function onBadgeFailure(error: { errMsg: string }): void {
  // 请求发出后可能已切到详情页，返回 TabBar 时由 onShow 再同步。
  if (!error.errMsg.includes('not TabBar page')) {
    console.warn('补货角标更新失败', error.errMsg)
  }
}

export const useRestockStore = defineStore('restock', {
  state: () => ({
    pendingCount: 0,
    countSequence: 0
  }),
  actions: {
    syncTabBarBadge(): void {
      const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
      const route = pages[pages.length - 1]?.route
      if (!route || !tabRoutes.includes(route) || RESTOCK_TAB_INDEX < 0) return

      const options = { index: RESTOCK_TAB_INDEX, fail: onBadgeFailure }
      if (this.pendingCount > 0) {
        const text = this.pendingCount > 99 ? '99+' : String(this.pendingCount)
        uni.setTabBarBadge({ ...options, text })
      } else {
        uni.removeTabBarBadge(options)
      }
    },
    beginCountRead(): number {
      return ++this.countSequence
    },
    applyCount(sequence: number, count: number): void {
      if (sequence !== this.countSequence) return
      this.pendingCount = count
      this.syncTabBarBadge()
    },
    async refreshPendingCount(): Promise<void> {
      const sequence = this.beginCountRead()
      try {
        this.applyCount(sequence, await getPendingCount())
      } catch {
        // 保留上次成功的数量，下一次首页或清单刷新时同步。
      }
    }
  }
})
