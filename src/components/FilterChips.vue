<script setup lang="ts">
withDefaults(
  defineProps<{ options: { label: string; value: string | number }[]; modelValue: string | number }>(),
  {}
)

const emit = defineEmits<{ (e: 'update:modelValue', value: string | number): void }>()

function select(value: string | number): void {
  emit('update:modelValue', value)
}
</script>

<template>
  <scroll-view scroll-x class="chips" :show-scrollbar="false">
    <view class="chips-inner">
      <view
        v-for="option in options"
        :key="String(option.value)"
        class="chip"
        :class="{ active: option.value === modelValue }"
        @tap="select(option.value)"
      >
        {{ option.label }}
      </view>
    </view>
  </scroll-view>
</template>

<style scoped lang="scss">
.chips {
  width: 100%;
  white-space: nowrap;
}

.chips-inner {
  display: inline-flex;
  align-items: center;
  padding: 4rpx 0;
}

.chip {
  height: 64rpx;
  line-height: 64rpx;
  padding: 0 28rpx;
  margin-right: 16rpx;
  border-radius: $radius-pill;
  background: $card;
  color: $ink2;
  font-size: 24rpx;
  flex-shrink: 0;
}

.chip.active {
  background: $green-l;
  color: $green-d;
  font-weight: 600;
}
</style>
