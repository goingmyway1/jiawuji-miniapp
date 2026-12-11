import { useUserStore } from '@/stores/user'

/** 未登录时拉起登录页；返回是否已登录 */
export function ensureLogin(): boolean {
  const user = useUserStore()
  if (user.isLoggedIn) {
    return true
  }
  uni.navigateTo({ url: '/pages/login/index?from=guard' })
  return false
}

/** 已登录但未加入家庭时跳转创建/加入家庭；返回是否可继续操作 */
export function ensureFamily(): boolean {
  const user = useUserStore()
  if (!user.isLoggedIn) {
    return ensureLogin()
  }
  if (user.family) {
    return true
  }
  uni.reLaunch({ url: '/pages/family-setup/index' })
  return false
}
