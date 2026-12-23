<script setup lang="ts">
import GuiguiMascot from '@/components/GuiguiMascot.vue'
withDefaults(defineProps<{ text: string; actionText?: string; scene?: 'box' | 'search' | 'cart' | 'bag' }>(), { actionText: '', scene: 'box' })

const emit = defineEmits<{ (e: 'action'): void }>()
</script>

<template>
  <view class="empty">
    <view class="empty-cat"><guigui-mascot :size="208" :scene="scene" lively /></view>
    <text class="empty-text">{{ text }}</text>
    <view v-if="actionText" class="btn btn-primary empty-action" @tap="emit('action')">
      {{ actionText }}
    </view>
  </view>
</template>

<style scoped lang="scss">
.empty {
  padding: 13vh 36rpx 60rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-cat {
  position: relative;
  width: 208rpx;
  height: 208rpx;
  &::before {
    content: '';
    position: absolute;
    inset: 6% -22% 0;
    background: radial-gradient(ellipse at 50% 93%, #dce5d5 0 28%, transparent 29%),
      radial-gradient(circle at 10% 37%, #f9cd88 0 2%, transparent 2.5%),
      radial-gradient(circle at 88% 57%, #93c4ac 0 3%, transparent 3.5%),
      radial-gradient(circle at 50% 60%, #f2ebdb 0 49%, transparent 50%);
    border-radius: 50%;
  }
}
@media (max-height: 680px) {
  .empty { padding-top: 5vh; }
}

.empty-text {
  margin-top: 20rpx;
  font-size: 26rpx;
  color: $ink2;
  text-align: center;
  line-height: 1.6;
}

.empty-action {
  margin-top: 32rpx;
  min-width: 260rpx;
}
</style>
