import { ref } from 'vue'
import { ApiError } from '@/utils/request'
import { idempotencyKey } from '@/utils/idempotency'

/**
 * 同一次提交重试复用同一个幂等键，成功后丢弃；
 * 业务失败（换数量等）由调用方 reset，网络失败保留键以便重试。
 */
export function useIdempotentSubmit(requestFields?: () => unknown[]) {
  const submitting = ref(false)
  let key = ''
  let previous = ''

  async function submit<T>(task: (key: string) => Promise<T>): Promise<T> {
    if (submitting.value) {
      throw new Error('submitting')
    }
    const fields = JSON.stringify(requestFields?.() ?? [])
    if (key && fields !== previous) {
      throw new ApiError(-3, '上次结果未知，请按原内容重试或先核对记录')
    }
    submitting.value = true
    previous = fields
    if (!key) key = idempotencyKey()
    try {
      const result = await task(key)
      reset()
      return result
    } catch (error) {
      if (requestFields && error instanceof ApiError && error.code === -1) {
        throw new ApiError(-1, '提交结果未知，请按原内容重试')
      }
      throw error
    } finally {
      submitting.value = false
    }
  }

  function reset(): void {
    previous = ''
    key = ''
  }

  return { submitting, submit, reset }
}
