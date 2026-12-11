<script setup lang="ts">
import { onUnmounted } from 'vue'

withDefaults(defineProps<{ visible: boolean; message: string }>(), {})

const emit = defineEmits<{ (e: 'undo'): void }>()

let timer: ReturnType<typeof setTimeout> | null = null

function undo(): void {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  emit('undo')
}

onUnmounted(() => {
  if (timer) {
    clearTimeout(timer)
  }
})
</script>

<template>
  <view v-if="visible" class="undo-bar">
    <view class="undo-content">
      <text class="undo-text">{{ message }}</text>
      <text class="undo-action" @tap="undo">撤销</text>
    </view>
    <view class="undo-progress" />
  </view>
</template>

<style scoped lang="scss">
.undo-bar {
  position: fixed;
  left: 32rpx;
  right: 32rpx;
  bottom: calc(40rpx + env(safe-area-inset-bottom));
  background: $ink;
  border-radius: $radius-pill;
  overflow: hidden;
  z-index: 60;
  animation: fade-in 0.2s ease-out;
}

.undo-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22rpx 32rpx;
}

.undo-text {
  color: #ffffff;
  font-size: 26rpx;
  flex: 1;
  margin-right: 20rpx;
}

.undo-action {
  color: #7fe0ae;
  font-size: 26rpx;
  font-weight: 600;
  padding: 8rpx 4rpx;
}

.undo-progress {
  height: 4rpx;
  background: #7fe0ae;
  animation: shrink 5s linear forwards;
}

@keyframes shrink {
  from {
    width: 100%;
  }
  to {
    width: 0;
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
    transform: translateY(12rpx);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
