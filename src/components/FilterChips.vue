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
  height: 62rpx;
  line-height: 62rpx;
  padding: 0 26rpx;
  margin-right: 14rpx;
  border-radius: $radius-pill;
  background: $card;
  border: $border-card;
  color: $ink2;
  font-size: 24rpx;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.chip.active {
  background: $green;
  border-color: $green;
  color: $card;
  font-weight: 600;
}
</style>
