<script setup lang="ts">
import { computed } from 'vue'
import type { LocationType } from '@/types/location'
import { getLocationIconMeta } from '@/utils/svgIcons'

const props = withDefaults(
  defineProps<{ type?: LocationType | string; size?: 'sm' | 'md' | 'lg' }>(),
  { type: 'ROOM', size: 'md' }
)

const meta = computed(() => getLocationIconMeta(props.type))
</script>

<template>
  <view class="loc-icon" :class="size" :style="{ backgroundColor: meta.bg }">
    <image class="loc-svg" :src="meta.uri" mode="aspectFit" />
  </view>
</template>

<style scoped lang="scss">
.loc-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sm {
  width: 56rpx;
  height: 56rpx;
  border-radius: 18rpx;
}

.sm .loc-svg {
  width: 32rpx;
  height: 32rpx;
}

.md {
  width: 80rpx;
  height: 80rpx;
  border-radius: 24rpx;
}

.md .loc-svg {
  width: 44rpx;
  height: 44rpx;
}

.lg {
  width: 100rpx;
  height: 100rpx;
  border-radius: 30rpx;
}

.lg .loc-svg {
  width: 56rpx;
  height: 56rpx;
}
</style>
