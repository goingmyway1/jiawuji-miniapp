import { reactive, onUnmounted } from 'vue'
import { ApiError } from '@/utils/request'
import { toast, toastError } from '@/utils/ui'
import { undoUsage } from '@/api/item'

export interface UndoState {
  visible: boolean
  itemId: number
  logId: number
  message: string
}

export function useUndo(onUndone?: () => void) {
  const state = reactive<UndoState>({
    visible: false,
    itemId: 0,
    logId: 0,
    message: ''
  })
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

  function show(payload: { itemId: number; logId: number; message: string }): void {
    clearTimer()
    state.itemId = payload.itemId
    state.logId = payload.logId
    state.message = payload.message
    state.visible = true
    timer = setTimeout(() => {
      state.visible = false
    }, 5000)
  }

  async function undo(): Promise<void> {
    if (!state.visible || !state.itemId) {
      return
    }
    const { itemId, logId } = state
    try {
      await undoUsage(itemId, logId)
      toast('已撤销', 'success')
      hide()
      onUndone?.()
    } catch (error) {
      if (error instanceof ApiError && error.code === 13003) {
        hide()
        toast('撤销已超时')
        return
      }
      toastError(error, '撤销失败')
    }
  }

  onUnmounted(hide)

  return { state, show, hide, undo }
}
