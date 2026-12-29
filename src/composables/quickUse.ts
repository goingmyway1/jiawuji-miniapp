import type { ItemSummary } from '@/types/item'
import type { recordUsage } from '@/api/item'
import { idempotencyKey } from '@/utils/idempotency'
import { confirm } from '@/utils/ui'
import { ApiError } from '@/utils/request'

export function quickUseAmount(item: Pick<ItemSummary, 'quantity' | 'defaultUsageAmount'>): number {
  const stock = Number(item.quantity)
  const step = Number(item.defaultUsageAmount)
  if (!Number.isFinite(stock) || stock <= 0) return 0
  return Math.min(stock, Number.isFinite(step) && step > 0 ? step : 1)
}

/** 同一物品串行提交，网络结果未知时只复用相同数量的请求键。 */
export function createQuickUse() {
  const pending = new Set<number>()
  const retries = new Map<number, { amount: number; key: string }>()

  return async (id: number, amount: number, submit: typeof recordUsage) => {
    if (pending.has(id)) return
    pending.add(id)
    const retry = retries.get(id)
    const key = retry?.amount === amount ? retry.key : idempotencyKey()
    try {
      if (retry && retry.amount !== amount) {
        const proceed = await confirm(
          '上次使用 ' + retry.amount + ' 的结果未知。请先核对流水，确认后会再扣 ' + amount + '。',
          '确认新增使用记录', '继续扣减'
        )
        if (!proceed) return
      }
      retries.delete(id)
      return await submit(id, { amount }, key)
    } catch (error) {
      if (error instanceof ApiError && error.code === -1) {
        retries.set(id, { amount, key })
        throw new ApiError(-1, '结果未知，再次点击可重试')
      }
      throw error
    } finally {
      pending.delete(id)
    }
  }
}
