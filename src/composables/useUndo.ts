import { reactive, onUnmounted } from 'vue'
import { ApiError } from '@/utils/request'
import { successToast, toast, toastError } from '@/utils/ui'
import { idempotencyKey } from '@/utils/idempotency'
import { undoUsage } from '@/api/item'

export interface UndoState {
  durationMs: number
  visible: boolean
  itemId: number
  logId: number
  message: string
}

export function useUndo(onUndone?: () => void) {
  const state = reactive<UndoState>({
    durationMs: 0,
    visible: false,
    itemId: 0,
    logId: 0,
    message: ''
  })
  let key = ''
  const pending = new Set<number>()
  let timer: ReturnType<typeof setTimeout> | null = null

  function clearTimer(): void {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
  }

  function hide(): void {
    clearTimer()
    state.visible = false
  }

  function show(payload: { itemId: number; logId: number; undoRemainingMs?: number; message: string }): void {
    hide()
    state.durationMs = payload.undoRemainingMs ?? 5000
    if (state.durationMs <= 0) return
    key = idempotencyKey()
    state.itemId = payload.itemId
    state.logId = payload.logId
    state.message = payload.message
    state.visible = true
    timer = setTimeout(() => {
      state.visible = false
    }, state.durationMs)
  }

  async function undo(): Promise<void> {
    if (!state.visible || !state.itemId || pending.has(state.logId)) {
      return
    }
    const { itemId, logId } = state
    pending.add(logId)
    try {
      await undoUsage(itemId, logId, key)
      successToast('已撤销')
      if (logId === state.logId) hide()
      onUndone?.()
    } catch (error) {
      if (error instanceof ApiError && error.code === 13003) {
        if (logId === state.logId) hide()
        toast('撤销已超时')
        return
      }
      toastError(error, '撤销失败')
    } finally {
      pending.delete(logId)
    }
  }

  onUnmounted(hide)

  return { state, show, hide, undo }
}
