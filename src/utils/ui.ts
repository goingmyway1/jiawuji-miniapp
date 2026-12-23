import { ApiError } from './request'

export function toast(title: string, icon: 'none' | 'success' = 'none'): void {
  uni.showToast({ title, icon, duration: 2000 })
}

export function successToast(title: string): void {
  uni.showToast({ title, image: '/static/brand/guigui.png', duration: 1600 })
}

export function hapticLight(): void {
  try {
    uni.vibrateShort?.({ type: 'light' } as unknown as UniApp.VibrateShortOptions)
  } catch {
    // 忽略不支持震动的设备或 H5 环境
  }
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

export interface WindowMetrics {
  statusBarHeight: number
  windowWidth: number
}

/** 优先使用新版 getWindowInfo，避免微信基础库 getSystemInfoSync 弃用警告 */
export function getWindowMetrics(): WindowMetrics {
  if (typeof uni.getWindowInfo === 'function') {
    const info = uni.getWindowInfo()
    return {
      statusBarHeight: info.statusBarHeight || 20,
      windowWidth: info.windowWidth || 375
    }
  }
  const legacy = uni.getSystemInfoSync()
  return {
    statusBarHeight: legacy.statusBarHeight || 20,
    windowWidth: legacy.windowWidth || 375
  }
}
