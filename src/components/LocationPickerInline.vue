<script setup lang="ts">
import { ref, watch } from 'vue'
import type { FlatLocation } from '@/types/location'
import { loadFlatLocations } from '@/utils/locationTree'
import { useUserStore } from '@/stores/user'

const props = withDefaults(
  defineProps<{
    modelValue: number | null
    allowNull?: boolean
    placeholder?: string
    nullLabel?: string
    excludeIds?: number[]
  }>(),
  { allowNull: true, placeholder: '请选择位置', nullLabel: '未指定位置', excludeIds: () => [] }
)

const emit = defineEmits<{ (e: 'update:modelValue', value: number | null): void }>()

const user = useUserStore()
const locations = ref<FlatLocation[]>([])
const loading = ref(false)

async function load(): Promise<void> {
  if (!user.isLoggedIn) {
    locations.value = []
    loading.value = false
    return
  }
  loading.value = true
  try {
    locations.value = await loadFlatLocations()
  } catch (error) {
    locations.value = []
  } finally {
    loading.value = false
  }
}

watch(
  () => user.isLoggedIn,
  (loggedIn) => {
    if (loggedIn) {
      load()
    } else {
      locations.value = []
    }
  },
  { immediate: true }
)

function options(): { id: number | null; label: string }[] {
  const list: { id: number | null; label: string }[] = []
  if (props.allowNull) {
    list.push({ id: null, label: props.nullLabel })
  }
  locations.value.forEach((item) => {
    if (props.excludeIds.includes(item.id)) {
      return
    }
    list.push({ id: item.id, label: item.fullPath ? `🏠 › ${item.fullPath}` : item.displayName })
  })
  return list
}

function currentLabel(): string {
  if (props.modelValue === null) {
    return props.allowNull ? props.nullLabel : props.placeholder
  }
  const target = locations.value.find((item) => item.id === props.modelValue)
  if (!target) {
    return props.nullLabel
  }
  return target.fullPath ? `🏠 › ${target.fullPath}` : target.name
}

function currentIndex(): number {
  const list = options()
  const index = list.findIndex((item) => item.id === props.modelValue)
  return index >= 0 ? index : 0
}

function onChange(event: { detail: { value: string | number } }): void {
  const list = options()
  const index = Number(event.detail.value)
  const target = list[index]
  if (target) {
    emit('update:modelValue', target.id)
  }
}
</script>

<template>
  <picker
    mode="selector"
    :range="options().map((item) => item.label)"
    :value="currentIndex()"
    :disabled="loading"
    @change="onChange"
  >
    <view class="picker-value" :class="{ placeholder: modelValue === null }">
      {{ loading ? '加载位置…' : currentLabel() }}
      <uni-icons type="right" size="14" color="#9aa9a1" />
    </view>
  </picker>
</template>

<style scoped lang="scss">
.picker-value {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  font-size: 28rpx;
  color: $ink;
  min-height: 88rpx;
}

.picker-value.placeholder {
  color: $ink3;
}
</style>
