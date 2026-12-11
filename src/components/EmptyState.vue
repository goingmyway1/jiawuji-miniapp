<script setup lang="ts">
withDefaults(defineProps<{ text: string; actionText?: string }>(), { actionText: '' })

const emit = defineEmits<{ (e: 'action'): void }>()
</script>

<template>
  <view class="empty">
    <uni-icons type="info" size="34" color="#9aa9a1" />
    <text class="empty-text">{{ text }}</text>
    <view v-if="actionText" class="btn btn-secondary btn-sm empty-action" @tap="emit('action')">
      {{ actionText }}
    </view>
  </view>
</template>

<style scoped lang="scss">
.empty {
  padding: 120rpx 48rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-text {
  margin-top: 20rpx;
  font-size: 26rpx;
  color: $ink3;
  text-align: center;
  line-height: 1.6;
}

.empty-action {
  margin-top: 28rpx;
}
</style>
