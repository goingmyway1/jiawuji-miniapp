<script setup lang="ts">
import { computed } from 'vue'
import { CATEGORY_ICON_MAP } from '@/utils/constants'

const props = withDefaults(
  defineProps<{ iconKey?: string; icon?: string; size?: 'sm' | 'md' | 'lg' }>(),
  { iconKey: 'other', icon: '', size: 'md' }
)

const iconName = computed(() => props.icon || CATEGORY_ICON_MAP[props.iconKey] || 'more-filled')

const iconSize = computed(() => {
  if (props.size === 'sm') {
    return 16
  }
  if (props.size === 'lg') {
    return 28
  }
  return 20
})
</script>

<template>
  <view class="cat-icon" :class="size">
    <uni-icons :type="iconName" :size="iconSize" color="#218357" />
  </view>
</template>

<style scoped lang="scss">
.cat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  background: $green-l;
  border-radius: 50%;
  flex-shrink: 0;
}

.sm {
  width: 48rpx;
  height: 48rpx;
}

.md {
  width: 64rpx;
  height: 64rpx;
}

.lg {
  width: 96rpx;
  height: 96rpx;
}
</style>
