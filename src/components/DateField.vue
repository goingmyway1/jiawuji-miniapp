<script setup lang="ts">
import { todayString } from '@/utils/format'

withDefaults(defineProps<{ modelValue: string | null; placeholder?: string }>(), {
  placeholder: '选填'
})

const emit = defineEmits<{ (e: 'update:modelValue', value: string | null): void }>()

function onChange(event: { detail: { value: string } }): void {
  emit('update:modelValue', event.detail.value)
}
</script>

<template>
  <view class="date-field">
    <picker mode="date" :value="modelValue || todayString()" @change="onChange">
      <view class="date-value" :class="{ placeholder: !modelValue }">
        {{ modelValue || placeholder }}
        <uni-icons type="right" size="14" color="#9aa9a1" />
      </view>
    </picker>
    <text v-if="modelValue" class="date-clear" @tap="emit('update:modelValue', null)">清空</text>
  </view>
</template>

<style scoped lang="scss">
.date-field {
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.date-value {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  font-size: 28rpx;
  color: $ink;
  min-height: 88rpx;
}

.date-value.placeholder {
  color: $ink3;
}

.date-clear {
  font-size: 22rpx;
  color: $ink3;
  margin-left: 16rpx;
  padding: 12rpx 0;
}
</style>
