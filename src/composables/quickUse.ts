import type { recordUsage } from '@/api/item'
import { idempotencyKey } from '@/utils/idempotency'
import { ApiError } from '@/utils/request'

/** 同一物品串行提交，网络结果未知时只复用相同数量的请求键。 */
export function createQuickUse() {
  const pending = new Set<number>()
  const retries = new Map<number, { amount: number; key: string }>()

  return async (id: number, amount: number, submit: typeof recordUsage) => {
    if (pending.has(id)) return
    pending.add(id)
    const retry = retries.get(id)
    const key = retry?.amount === amount ? retry.key : idempotencyKey()
    retries.delete(id)
    try {
      return await submit(id, { amount }, key)
    } catch (error) {
      if (error instanceof ApiError && error.code === -1) retries.set(id, { amount, key })
      throw error
    } finally {
      pending.delete(id)
    }
  }
}
