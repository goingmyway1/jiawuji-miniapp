<script setup lang="ts">
import { ref, watch } from 'vue'
import type { CommandResult } from '@/types/item'
import { ApiError } from '@/utils/request'
import { toast, toastError } from '@/utils/ui'
import { moveItem } from '@/api/item'
import { useIdempotentSubmit } from '@/composables/useIdempotentSubmit'
import BottomSheet from '@/components/BottomSheet.vue'
import LocationPickerInline from '@/components/LocationPickerInline.vue'

const props = defineProps<{
  visible: boolean
  itemId: number | null
  itemName?: string
  currentLocationId: number | null
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'done', result: CommandResult): void
}>()

const locationId = ref<number | null>(props.currentLocationId)
const { submitting, submit, reset } = useIdempotentSubmit(() => [
  props.itemId, locationId.value
])

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      locationId.value = props.currentLocationId
      reset()
    }
  },
  { immediate: true }
)

async function onConfirm(): Promise<void> {
  if (!props.itemId) {
    return
  }
  try {
    const result = await submit((key) => moveItem(props.itemId!, locationId.value, key))
    toast('位置已更新', 'success')
    emit('done', result)
    emit('update:visible', false)
  } catch (error) {
    if (error instanceof ApiError && error.code > 0) {
      reset()
    }
    toastError(error, '移动失败')
  }
}
</script>

<template>
  <bottom-sheet :visible="visible" :closable="!submitting" title="移动位置" @update:visible="emit('update:visible', $event)">
    <view v-if="visible" class="sheet-block">
      <text class="tip">将「{{ itemName || '物品' }}」移动到：</text>
      <view class="form-item">
        <text class="form-label">目标位置</text>
        <location-picker-inline v-model="locationId" />
      </view>
      <text class="hint">选择「未指定位置」可将物品从当前位置移除，库存数量不变。</text>
    </view>
    <template #footer>
      <view class="btn btn-primary" :class="{ disabled: submitting }" @tap="onConfirm">
        {{ submitting ? '提交中…' : '确认移动' }}
      </view>
    </template>
  </bottom-sheet>
</template>

<style scoped lang="scss">
.sheet-block {
  padding: 8rpx 0 20rpx;
}

.tip {
  display: block;
  font-size: 26rpx;
  color: $ink2;
  padding: 12rpx 0;
}

.hint {
  display: block;
  font-size: 22rpx;
  color: $ink3;
  line-height: 1.6;
  margin-top: 12rpx;
}
</style>
