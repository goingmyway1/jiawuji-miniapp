<script setup lang="ts">
import { computed } from 'vue'
import { getCategoryIconMeta } from '@/utils/svgIcons'

const props = withDefaults(
  defineProps<{ iconKey?: string; icon?: string; size?: 'xs' | 'sm' | 'md' | 'lg' }>(),
  { iconKey: '', icon: '', size: 'md' }
)

const meta = computed(() => getCategoryIconMeta(props.iconKey || props.icon || 'other'))
</script>

<template>
  <view class="cat-icon" :class="size" :style="{ backgroundColor: meta.bg }">
    <image class="cat-svg" :src="meta.uri" mode="aspectFit" />
  </view>
</template>

<style scoped lang="scss">
.cat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 22rpx;
  flex-shrink: 0;
}

.xs {
  width: 36rpx;
  height: 36rpx;
  border-radius: 12rpx;
}

.xs .cat-svg {
  width: 22rpx;
  height: 22rpx;
}

.sm {
  width: 52rpx;
  height: 52rpx;
  border-radius: 16rpx;
}

.sm .cat-svg {
  width: 30rpx;
  height: 30rpx;
}

.md {
  width: 76rpx;
  height: 76rpx;
  border-radius: 24rpx;
}

.md .cat-svg {
  width: 44rpx;
  height: 44rpx;
}

.lg {
  width: 100rpx;
  height: 100rpx;
  border-radius: 30rpx;
}

.lg .cat-svg {
  width: 56rpx;
  height: 56rpx;
}
</style>
