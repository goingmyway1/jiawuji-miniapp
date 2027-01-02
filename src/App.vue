<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app'
import { useUserStore } from '@/stores/user'

onLaunch(async () => {
  const user = useUserStore()
  uni.$off('auth:expired')
  uni.$on('auth:expired', () => user.logout())
  const launch = uni.getLaunchOptionsSync()
// #ifdef FAMILY_SHARING
  const inviteCode = launch.query?.inviteCode
  if (inviteCode) {
    const code = String(inviteCode).toUpperCase()
    uni.setStorageSync('pending_invite_code', code)
    if (!user.token) {
      uni.reLaunch({ url: '/pages/login/index?from=invite' })
      return
    }
    uni.reLaunch({ url: `/pages/family-setup/index?inviteCode=${code}` })
    return
  }
// #endif
  // #ifndef FAMILY_SHARING
  uni.removeStorageSync('pending_invite_code')
  // #endif
  const rawScene = launch.query?.scene
  if (rawScene) {
    const decoded = decodeURIComponent(String(rawScene))
    const locMatch = decoded.match(/(?:^|&)loc=(\d+)/)
    if (locMatch && !launch.path?.includes('pkg-location/detail')) {
      const targetUrl = `/pkg-location/detail/index?id=${locMatch[1]}`
      if (!user.token) {
        uni.setStorageSync('post_login_redirect', targetUrl)
        uni.reLaunch({ url: '/pages/login/index?from=guard' })
        return
      }
    }
  }
  // 首页概览自带家庭信息；非首页入口仍执行成员检查。
  if (!user.token || !launch.path || launch.path === 'pages/home/index') {
    return
  }
  try {
    const family = await user.loadFamily()
    if (!family) {
      uni.reLaunch({ url: '/pages/family-setup/index' })
    }
  } catch (error) {
    // 网络异常时保留登录态，由页面自行展示错误与重试
  }
})
</script>

<style lang="scss">
page {
  background: $bg;
  color: $ink;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
  font-size: 28rpx;
  -webkit-font-smoothing: antialiased;
}

.num-tabular {
  font-variant-numeric: tabular-nums;
}

.page {
  padding: 0 32rpx 40rpx;
  box-sizing: border-box;
}

.card {
  background: $card;
  border: $border-card;
  border-radius: $radius-card;
  padding: 26rpx;
  box-shadow: $shadow-card;
}

.card + .card {
  margin-top: 20rpx;
}

.section-title {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
  margin: 32rpx 0 16rpx;
}

.muted {
  font-size: 24rpx;
  color: $ink2;
}

.tiny {
  font-size: 22rpx;
  color: $ink3;
}

.row {
  display: flex;
  align-items: center;
}

.row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.btn {
  height: 92rpx;
  border-radius: $radius-pill;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
  font-weight: 600;
  box-sizing: border-box;
  transition: transform 0.12s ease, opacity 0.12s ease;
}

.btn:active {
  opacity: 0.88;
  transform: scale(0.985);
}

.btn-primary {
  background: $green;
  color: $card;
}

.btn-secondary {
  background: $card;
  border: 1.5px solid $green;
  color: $green-d;
}

.btn-subtle {
  background: $surface-subtle;
  color: $ink2;
}

.btn-danger {
  background: $red-l;
  color: $red;
}

.btn-ghost {
  background: transparent;
  color: $ink2;
  font-weight: 400;
}

.btn.disabled {
  opacity: 0.4;
}

.btn-sm {
  height: 64rpx;
  padding: 0 28rpx;
  font-size: 24rpx;
  border-radius: $radius-pill;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.fab {
  position: fixed;
  right: 32rpx;
  bottom: calc(48rpx + env(safe-area-inset-bottom));
  /* #ifdef H5 */
  bottom: calc(48rpx + var(--window-bottom, 0px) + env(safe-area-inset-bottom));
  /* #endif */
  width: 104rpx;
  height: 104rpx;
  border-radius: 50%;
  background: $green;
  color: $card;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: $shadow-float;
  z-index: 20;
  transition: transform 0.15s ease;
}

.fab:active {
  transform: scale(0.93);
}

.form-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 96rpx;
  padding: 12rpx 0;
  border-bottom: 1px solid $line;
}

.form-item:last-child {
  border-bottom: none;
}

.form-label {
  font-size: 28rpx;
  color: $ink;
  flex-shrink: 0;
}

.form-label.required::after {
  content: '*';
  color: $red;
  margin-left: 4rpx;
}

.form-value {
  flex: 1;
  text-align: right;
  font-size: 28rpx;
  color: $ink;
  margin-left: 24rpx;
  min-width: 0;
}

.form-placeholder {
  color: $ink3;
}

.form-input {
  flex: 1;
  text-align: right;
  font-size: 28rpx;
  color: $ink;
  margin-left: 24rpx;
  min-width: 0;
}

.form-error {
  font-size: 22rpx;
  color: $red;
  padding: 8rpx 0 12rpx;
}

.empty-holder {
  height: 40rpx;
}
.name-line { display: flex; align-items: center; margin-top: 10rpx; }
.name-line .hero-name-input, .name-line .loc-name-input { flex: 1; min-width: 0; margin-top: 0; }
.name-preview { width: 86rpx; height: 72rpx; margin-right: 14rpx; flex: none; }
.name-ideas { display: flex; gap: 10rpx; margin-top: 16rpx; }
.name-idea {
  flex: 1;
  min-width: 0;
  padding: 10rpx 0;
  background: $bg;
  color: $ink2;
  font-size: 22rpx;
  border-radius: 20rpx;
  text-align: center;
}
.idea-art { display: block; width: 78rpx; height: 58rpx; margin: 0 auto 4rpx; }
.name-idea:active { background: $green-l; }
.form-value { overflow-wrap: anywhere; }
.form-item:focus-within { border-color: $green; }

</style>
