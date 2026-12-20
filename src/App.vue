<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app'
import { useUserStore } from '@/stores/user'

onLaunch(async () => {
  const user = useUserStore()
  uni.$off('auth:expired')
  uni.$on('auth:expired', () => user.logout())
  const launch = uni.getLaunchOptionsSync()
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
  // 游客可直接浏览首页，不再强制登录
  if (!user.token) {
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
}

.page {
  padding: 0 32rpx 40rpx;
  box-sizing: border-box;
}

.card {
  background: $card;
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
  height: 96rpx;
  border-radius: $radius-pill;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
  font-weight: 600;
  box-sizing: border-box;
}

.btn:active {
  opacity: 0.86;
}

.btn-primary {
  background: $green;
  color: #ffffff;
}

.btn-secondary {
  background: $card;
  border: 1.5px solid $green;
  color: $green-d;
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
  width: 104rpx;
  height: 104rpx;
  border-radius: 50%;
  background: $green;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8rpx 24rpx rgba(33, 131, 87, 0.28);
  z-index: 20;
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
</style>
