import { defineStore } from 'pinia'
import { listCategories } from '@/api/category'
import type { Category } from '@/types/item'
import { invalidateLocationCache } from '@/utils/locationTree'

const CATEGORY_TTL = 5 * 60 * 1000

export const useCatalogStore = defineStore('catalog', {
  state: () => ({
    categories: [] as Category[],
    categoriesAt: 0,
    itemsDirty: false,
    locationsDirty: false
  }),
  actions: {
    async loadCategories(force = false): Promise<Category[]> {
      const fresh = this.categories.length > 0 && Date.now() - this.categoriesAt < CATEGORY_TTL
      if (!force && fresh) {
        return this.categories
      }
      this.categories = await listCategories()
      this.categoriesAt = Date.now()
      return this.categories
    },
    invalidateCategories(): void {
      this.categories = []
      this.categoriesAt = 0
    },
    markItemsDirty(): void {
      this.itemsDirty = true
    },
    consumeItemsDirty(): boolean {
      const dirty = this.itemsDirty
      this.itemsDirty = false
      return dirty
    },
    markLocationsDirty(): void {
      this.locationsDirty = true
      invalidateLocationCache()
    },
    consumeLocationsDirty(): boolean {
      const dirty = this.locationsDirty
      this.locationsDirty = false
      return dirty
    }
  }
})
