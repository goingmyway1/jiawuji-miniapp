import { ref, watch, onUnmounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useUserStore } from '@/stores/user'
import { toast } from '@/utils/ui'

// FamilyView 的 LocalDateTime 按服务端上海时区解释，兼容带偏移的时间。
export function inviteDeadline(value?: string | null): number {
  if (!value) return NaN
  const iso = value.replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1')
  return Date.parse(/Z$|[+-]\d\d:\d\d$/.test(iso) ? iso : iso + '+08:00')
}

export function useInviteCode() {
  const user = useUserStore()
  const expired = ref(true)
  let timer: ReturnType<typeof setTimeout> | undefined

  function sync() {
    clearTimeout(timer)
    const remaining = inviteDeadline(user.family?.inviteCodeExpireAt) - Date.now()
    expired.value = !user.family?.inviteCode || !(remaining > 0)
    if (!expired.value) timer = setTimeout(sync, Math.min(remaining, 86400000))
  }

  watch(() => [user.family?.inviteCode, user.family?.inviteCodeExpireAt], sync, { immediate: true })
  onShow(sync)
  onUnmounted(() => clearTimeout(timer))

  function validCode() {
    sync()
    return expired.value ? '' : user.family?.inviteCode || ''
  }

  function copyCode() {
    const code = validCode()
    if (!code) return toast('邀请码已失效')
    uni.setClipboardData({ data: code, success: () => toast('邀请码已复制') })
  }

  return { expired, validCode, copyCode }
}
