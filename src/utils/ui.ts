import { ApiError } from './request'

export function toast(title: string, icon: 'none' | 'success' = 'none'): void {
  uni.showToast({ title, icon, duration: 2000 })
}

export function confirm(content: string, title = '提示', confirmText = '确定'): Promise<boolean> {
  return new Promise((resolve) => {
    uni.showModal({
      title,
      content,
      confirmText,
      success: (res) => resolve(res.confirm),
      fail: () => resolve(false)
    })
  })
}

export function toastError(error: unknown, fallback = '操作失败'): void {
  if (error instanceof ApiError) {
    if (error.code === 11002) {
      uni.reLaunch({ url: '/pages/family-setup/index' })
      return
    }
    toast(error.message || fallback)
    return
  }
  toast(fallback)
}

export function errorMessage(error: unknown, fallback = '加载失败'): string {
  if (error instanceof ApiError) {
    return error.message || fallback
  }
  return fallback
}
