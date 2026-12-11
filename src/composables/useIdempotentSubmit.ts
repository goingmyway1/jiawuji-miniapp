import { ref } from 'vue'
import { idempotencyKey } from '@/utils/idempotency'

/**
 * 同一次提交重试复用同一个幂等键，成功后丢弃；
 * 业务失败（换数量等）由调用方 reset，网络失败保留键以便重试。
 */
export function useIdempotentSubmit() {
  const submitting = ref(false)
  let key = ''

  async function submit<T>(task: (key: string) => Promise<T>): Promise<T> {
    if (submitting.value) {
      throw new Error('submitting')
    }
    submitting.value = true
    if (!key) {
      key = idempotencyKey()
    }
    try {
      const result = await task(key)
      key = ''
      return result
    } finally {
      submitting.value = false
    }
  }

  function reset(): void {
    key = ''
  }

  return { submitting, submit, reset }
}
