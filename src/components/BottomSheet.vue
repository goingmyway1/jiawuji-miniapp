<script setup lang="ts">
const props = withDefaults(
  defineProps<{ visible: boolean; title?: string; closable?: boolean }>(),
  {
    title: '',
    closable: true
  }
)

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'close'): void
}>()

function close(): void {
  if (!props.closable) {
    return
  }
  emit('update:visible', false)
  emit('close')
}
</script>

<template>
  <view v-if="visible" class="sheet-mask" @tap="close" @touchmove.stop.prevent>
    <view class="sheet" @tap.stop>
      <view class="sheet-head">
        <text class="sheet-title">{{ title }}</text>
        <view v-if="closable" class="sheet-close" @tap="close">
          <uni-icons type="closeempty" size="20" color="#6b7f74" />
        </view>
      </view>
      <scroll-view scroll-y class="sheet-body">
        <slot />
      </scroll-view>
      <view class="sheet-foot">
        <slot name="footer" />
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.sheet-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(10, 30, 20, 0.35);
  z-index: 100;
  display: flex;
  align-items: flex-end;
}

.sheet {
  width: 100%;
  max-height: 80vh;
  background: $card;
  border-radius: 40rpx 40rpx 0 0;
  display: flex;
  flex-direction: column;
  animation: slide-up 0.2s ease-out;
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 32rpx 12rpx;
}

.sheet-title {
  font-size: 32rpx;
  font-weight: 600;
  color: $ink;
}

.sheet-close {
  width: 88rpx;
  height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.sheet-body {
  max-height: 60vh;
  padding: 0 32rpx;
  box-sizing: border-box;
}

.sheet-foot {
  padding: 20rpx 32rpx calc(24rpx + env(safe-area-inset-bottom));
}

@keyframes slide-up {
  from {
    transform: translateY(60rpx);
    opacity: 0.6;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}
</style>
