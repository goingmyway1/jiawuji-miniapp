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
      <view class="sheet-grabber" />
      <view class="sheet-head">
        <text class="sheet-title">{{ title }}</text>
        <view v-if="closable" class="sheet-close" aria-role="button" aria-label="关闭" @tap="close">
          <uni-icons type="closeempty" size="20" color="#655e54" />
        </view>
      </view>
      <scroll-view scroll-y class="sheet-body" :show-scrollbar="false">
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
  background: rgba(39, 36, 31, 0.38);
  z-index: 100;
  display: flex;
  align-items: flex-end;
}

.sheet {
  width: 100%;
  max-height: 88vh;
  box-shadow: 0 -12rpx 60rpx rgba(45,36,23,.12);
  background: $card;
  border-radius: 40rpx 40rpx 0 0;
  display: flex;
  flex-direction: column;
  animation: slide-up 0.2s ease-out;
}

.sheet-grabber, .sheet-head, .sheet-foot { flex: none; }

.sheet-grabber {
  width: 72rpx;
  height: 8rpx;
  border-radius: $radius-pill;
  background: $line;
  margin: 16rpx auto 0;
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12rpx 26rpx 18rpx 32rpx;
  gap: 16rpx;
  border-bottom: 1px solid $line;
}

.sheet-title {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 32rpx;
  font-weight: 600;
  color: $ink;
}

.sheet-close {
  width: 72rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  border-radius: 50%;
  background: $surface-subtle;
}

.sheet-body {
  min-height: 0;
  max-height: 59vh;
  margin-top: 14rpx;
  padding: 0 32rpx;
  box-sizing: border-box;
}

.sheet-foot {
  border-top: 1px solid $line;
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
.sheet-close:active { background: $line; }
@media (prefers-reduced-motion: reduce) { .sheet { animation: none; } }
</style>
