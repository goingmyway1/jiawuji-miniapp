import { defineStore } from 'pinia'
import { listRestock } from '@/api/restock'

export const useRestockStore = defineStore('restock', {
  state: () => ({
    pendingCount: 0
  }),
  actions: {
    async refreshPendingCount(): Promise<void> {
      try {
        const list = await listRestock('PENDING')
        this.pendingCount = list.length
      } catch (error) {
        this.pendingCount = 0
      }
    }
  }
})
