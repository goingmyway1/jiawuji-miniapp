<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ aboveActions?: boolean; logId: number; durationMs: number; visible: boolean; message: string }>()
// 小程序端不会因动态 key 重新挂载组件，交替渲染进度条重启倒计时。
const alternate = ref(false)
watch(() => props.logId, () => { alternate.value = !alternate.value })
const emit = defineEmits<{ (e: 'undo'): void }>()
</script>

<template>
  <view v-if="visible" class="undo-bar" :class="{ raised: aboveActions }">
    <view class="undo-content">
      <image class="undo-cat" src="/static/brand/guigui.png" mode="aspectFit" />
      <text class="undo-text">{{ message }}</text>
      <text class="undo-action" aria-role="button" @tap="emit('undo')">撤销</text>
    </view>
    <view v-if="alternate" class="undo-progress" :style="{ animationDuration: durationMs + 'ms' }" />
    <view v-else class="undo-progress" :style="{ animationDuration: durationMs + 'ms' }" />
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

.undo-bar.raised { bottom: calc(148rpx + env(safe-area-inset-bottom)); }

.undo-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12rpx 28rpx;
}

.undo-cat { width: 60rpx; height: 60rpx; margin-right: 16rpx; }
.undo-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: $card;
  font-size: 26rpx;
  flex: 1;
  margin-right: 20rpx;
}

.undo-action {
  color: $amber-l;
  font-size: 26rpx;
  font-weight: 600;
  padding: 14rpx 10rpx;
}

.undo-progress {
  height: 4rpx;
  background: $terra;
  transform-origin: left;
  animation: shrink 5s linear forwards;
}

@keyframes shrink {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(0);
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
