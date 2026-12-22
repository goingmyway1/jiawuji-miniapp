import { computed, ref } from 'vue'
import type { Ref } from 'vue'
import type { PageResult } from '@/types/item'
import { errorMessage } from '@/utils/ui'

export function usePagination<T>(fetcher: (page: number, size: number) => Promise<PageResult<T>>, size = 20) {
  const list = ref([]) as Ref<T[]>
  const page = ref(1)
  const total = ref(0)
  const loading = ref(false)
  const inited = ref(false)
  const error = ref('')
  const hasMore = computed(() => list.value.length < total.value)

  let generation = 0

  async function load(reset = false): Promise<void> {
    if (!reset && loading.value) {
      return
    }
    if (!reset && inited.value && !hasMore.value) {
      return
    }
    const current = ++generation
    if (reset) {
      list.value = []
      page.value = 1
      total.value = 0
    }
    error.value = ''
    loading.value = true
    try {
      const result = await fetcher(page.value, size)
      if (current !== generation) return
      if (reset) {
        list.value = result.list
      } else {
        list.value = list.value.concat(result.list)
      }
      total.value = result.total
      inited.value = true
      page.value += 1
    } catch (err) {
      if (current === generation) error.value = errorMessage(err)
    } finally {
      if (current === generation) loading.value = false
    }
  }

  async function refresh(): Promise<void> {
    await load(true)
  }

  async function loadMore(): Promise<void> {
    if (loading.value || !inited.value || !hasMore.value) {
      return
    }
    await load(false)
  }

  function reset(): void {
    generation++
    loading.value = false
    list.value = []
    page.value = 1
    total.value = 0
    inited.value = false
    error.value = ''
  }

  return { list, page, total, loading, inited, error, hasMore, load, refresh, loadMore, reset }
}
