<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{ state: 'NORMAL' | 'LOW' | 'OUT' | 'EXPIRED' | 'SOON'; text?: string }>(),
  { text: '' }
)

const labelMap: Record<string, string> = {
  NORMAL: '充足',
  LOW: '偏低',
  OUT: '缺货',
  SOON: '即将过期',
  EXPIRED: '已过期'
}

const label = computed(() => props.text || labelMap[props.state] || '')

const tone = computed(() => {
  if (props.state === 'LOW' || props.state === 'SOON') {
    return 'warn'
  }
  if (props.state === 'OUT' || props.state === 'EXPIRED') {
    return 'danger'
  }
  return 'normal'
})
</script>

<template>
  <text class="status-pill" :class="tone">{{ label }}</text>
</template>

<style scoped lang="scss">
.status-pill {
  display: inline-flex;
  align-items: center;
  height: 40rpx;
  padding: 0 16rpx;
  border-radius: $radius-pill;
  font-size: 20rpx;
  font-weight: 600;
  flex-shrink: 0;
}

.normal {
  background: $green-l;
  color: $green-d;
}

.warn {
  background: $amber-l;
  color: #c9762a;
}

.danger {
  background: $red-l;
  color: #d04b4b;
}
</style>
