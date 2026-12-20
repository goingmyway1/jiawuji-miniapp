<script setup lang="ts">
import { ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: number
    step?: number
    min?: number
    max?: number
    integer?: boolean
    unit?: string
  }>(),
  { step: 1, min: 0, max: 99999, integer: true, unit: '' }
)

const emit = defineEmits<{ (e: 'update:modelValue', value: number): void }>()

const text = ref(String(props.modelValue))

watch(
  () => props.modelValue,
  (value) => {
    if (Number(text.value) !== value) {
      text.value = String(value)
    }
  }
)

function normalize(raw: number): number {
  let value = Number.isFinite(raw) ? raw : props.min
  if (props.integer) {
    value = Math.round(value)
  } else {
    value = Number(value.toFixed(3))
  }
  value = Math.min(props.max, Math.max(props.min, value))
  return value
}

function change(delta: number): void {
  const next = normalize(props.modelValue + delta)
  text.value = String(next)
  emit('update:modelValue', next)
}

function onInput(event: { detail: { value: string } }): void {
  const raw = event.detail.value
  text.value = raw
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '-' || trimmed.endsWith('.')) {
    return
  }
  const parsed = Number(trimmed)
  if (Number.isFinite(parsed)) {
    const next = normalize(parsed)
    if (next !== props.modelValue) {
      emit('update:modelValue', next)
    }
  }
}

function onBlur(): void {
  const next = normalize(Number(text.value))
  text.value = String(next)
  if (next !== props.modelValue) {
    emit('update:modelValue', next)
  }
}

function disabledMinus(): boolean {
  return props.modelValue <= props.min
}

function disabledPlus(): boolean {
  return props.modelValue >= props.max
}
</script>

<template>
  <view class="stepper">
    <view class="step-btn" :class="{ disabled: disabledMinus() }" @tap="!disabledMinus() && change(-step)">
      <uni-icons type="minus" size="16" color="#218357" />
    </view>
    <view class="step-input-wrap">
      <input
        class="step-input"
        :type="integer ? 'number' : 'digit'"
        :value="text"
        @input="onInput"
        @blur="onBlur"
      />
      <text v-if="unit" class="step-unit">{{ unit }}</text>
    </view>
    <view class="step-btn" :class="{ disabled: disabledPlus() }" @tap="!disabledPlus() && change(step)">
      <uni-icons type="plus" size="16" color="#218357" />
    </view>
  </view>
</template>

<style scoped lang="scss">
.stepper {
  display: flex;
  align-items: center;
}

.step-btn {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: $green-l;
  display: flex;
  align-items: center;
  justify-content: center;
}

.step-btn.disabled {
  opacity: 0.4;
}

.step-input-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 160rpx;
}

.step-input {
  width: 110rpx;
  text-align: center;
  font-size: 36rpx;
  font-weight: 600;
  color: $ink;
}

.step-unit {
  font-size: 24rpx;
  color: $ink2;
  margin-left: 4rpx;
}
</style>
