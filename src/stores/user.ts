import { defineStore } from 'pinia'
import { HOME_CACHE_KEY } from '@/utils/homeCache'
import { useCatalogStore } from './catalog'
import { useRestockStore } from './restock'
import { ApiError, invalidateSessionRequests, request } from '@/utils/request'
import { login as loginApi, getProfile, updateProfile } from '@/api/auth'
import type { FamilyInfo, UserInfo } from '@/types/family'

export type { FamilyInfo, UserInfo }

function clearFamilyCache(): void {
  invalidateSessionRequests()
  const catalog = useCatalogStore()
  catalog.$reset()
  catalog.markLocationsDirty()
  catalog.markItemsDirty()
  const restock = useRestockStore()
  restock.$reset()
  restock.syncTabBarBadge()
  uni.removeStorageSync(HOME_CACHE_KEY)
  uni.removeStorageSync('items_pending_filter')
  uni.removeStorageSync('recent_location_ids')
}

function wxLogin(): Promise<string> {
  return new Promise((resolve, reject) => {
    uni.login({
      provider: 'weixin',
      success: (res) => resolve(res.code),
      fail: reject
    })
  })
}

export const useUserStore = defineStore('user', {
  state: () => ({
    token: (uni.getStorageSync('token') as string) || '',
    user: null as UserInfo | null,
    family: null as FamilyInfo | null
  }),
  getters: {
    isLoggedIn: (state): boolean => state.token.length > 0,
    canManage: (state): boolean =>
      state.family?.role === 'OWNER' || state.family?.role === 'ADMIN',
    isOwner: (state): boolean => state.family?.role === 'OWNER'
  },
  actions: {
    async login(): Promise<void> {
      const code = await wxLogin()
      const data = await loginApi(code)
      this.clearFamily()
      this.token = data.token
      this.user = data.user
      uni.setStorageSync('token', data.token)
    },
    /** 拉取当前用户资料。登录态只在内存中，重启小程序后需要重新拉取昵称 */
    async loadProfile(): Promise<void> {
      if (!this.token) {
        return
      }
      const profile = await getProfile()
      this.user = { id: profile.id, nickname: profile.nickname, avatar: this.user?.avatar || '' }
    },
    /** 修改昵称，成功后同步本地用户信息 */
    async updateNickname(nickname: string): Promise<string> {
      const profile = await updateProfile(nickname)
      this.user = { id: profile.id, nickname: profile.nickname, avatar: this.user?.avatar || '' }
      return profile.nickname
    },
    async loadFamily(): Promise<FamilyInfo | null> {
      try {
        this.setFamily(await request<FamilyInfo>('/families/current'))
        return this.family
      } catch (error) {
        if (error instanceof ApiError && error.code === 11002) {
          if (this.family) this.clearFamily()
          return null
        }
        throw error
      }
    },
    setFamily(family: FamilyInfo): void {
      if (this.family && this.family.id !== family.id) clearFamilyCache()
      this.family = family
    },
    clearFamily(): void {
      clearFamilyCache()
      this.family = null
    },
    logout(): void {
      this.token = ''
      this.user = null
      this.clearFamily()
      uni.removeStorageSync('token')
    }
  }
})
