import { ref } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import { useUserStore } from '@/stores/user'
import { request } from '@/utils/request'

// Personal builds never enable sharing, even if connected to a different deployment.
export function useFamilySharing() {
  const sharing = ref(false)
  // #ifdef FAMILY_SHARING
  const user = useUserStore()
  let generation = 0
  onHide(() => {
    generation++
    sharing.value = false
  })
  onShow(async () => {
    const token = user.token
    const id = ++generation
    sharing.value = false
    if (!token) return
    try {
      const data = await request<{familySharing?: boolean}>('/client-settings')
      if (id === generation && user.token === token) sharing.value = data.familySharing === true
    } catch {
      // Keep sharing off when settings cannot be verified.
    }
  })
  // #endif
  return sharing
}
