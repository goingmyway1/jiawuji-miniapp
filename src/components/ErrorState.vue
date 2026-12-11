<script setup lang="ts">
withDefaults(defineProps<{ message?: string; retryText?: string }>(), {
  message: '加载失败',
  retryText: '重试'
})

const emit = defineEmits<{ (e: 'retry'): void }>()
</script>

<template>
  <view class="error">
    <uni-icons type="info-filled" size="34" color="#ef5b5b" />
    <text class="error-text">{{ message }}</text>
    <view class="btn btn-secondary btn-sm error-action" @tap="emit('retry')">{{ retryText }}</view>
  </view>
</template>

<style scoped lang="scss">
.error {
  padding: 120rpx 48rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.error-text {
  margin-top: 20rpx;
  font-size: 26rpx;
  color: $ink2;
  text-align: center;
}

.error-action {
  margin-top: 28rpx;
}
</style>
