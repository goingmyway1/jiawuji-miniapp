<script setup lang="ts">
withDefaults(
  defineProps<{
    icon?: string
    title: string
    desc?: string
  }>(),
  { icon: 'home-filled', desc: '' }
)

const emit = defineEmits<{ (e: 'login'): void }>()
</script>

<template>
  <view class="gg-empty">
    <view class="gg-halo">
      <view class="gg-badge">
        <uni-icons :type="icon" size="32" color="#226042" />
      </view>
    </view>
    <text class="gg-title">{{ title }}</text>
    <text v-if="desc" class="gg-desc">{{ desc }}</text>
    <view class="gg-action" hover-class="gg-tap" @tap="emit('login')">微信登录</view>
  </view>
</template>

<style scoped lang="scss">
/* 未登录提示，用于列表/家庭页；首页使用 GuestHome */
.gg-empty {
  margin-top: 24rpx;
  padding: 72rpx 44rpx 64rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  background: linear-gradient(180deg, $surface-subtle 0%, $card 100%);
  border: $border-card;
  border-radius: $radius-card;
  box-shadow: $shadow-card;
}

.gg-halo {
  width: 136rpx;
  height: 136rpx;
  border-radius: 50%;
  background: rgba(47, 163, 107, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
}

.gg-badge {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  background: $card;
  border: $border-card;
  box-shadow: 0 6rpx 16rpx rgba(33, 131, 87, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
}

.gg-title {
  margin-top: 30rpx;
  font-size: 32rpx;
  font-weight: 600;
  color: $ink;
  text-align: center;
}

.gg-desc {
  margin-top: 14rpx;
  font-size: 24rpx;
  color: $ink2;
  line-height: 1.7;
  text-align: center;
  max-width: 560rpx;
}

.gg-action {
  margin-top: 40rpx;
  height: 80rpx;
  padding: 0 72rpx;
  border-radius: $radius-pill;
  background: linear-gradient(135deg, $green 0%, $green-d 100%);
  color: $card;
  font-size: 28rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 10rpx 24rpx rgba(33, 131, 87, 0.26);
}

.gg-tap {
  opacity: 0.86;
}
</style>
