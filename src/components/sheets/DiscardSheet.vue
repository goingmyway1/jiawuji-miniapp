<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CommandResult, ItemSummary } from '@/types/item'
import { isCountUnit } from '@/utils/constants'
import { quantityText } from '@/utils/format'
import { ApiError } from '@/utils/request'
import { toast, toastError } from '@/utils/ui'
import { discardItem } from '@/api/item'
import { useIdempotentSubmit } from '@/composables/useIdempotentSubmit'
import BottomSheet from '@/components/BottomSheet.vue'
import QuantityStepper from '@/components/QuantityStepper.vue'

const props = defineProps<{ visible: boolean; item: ItemSummary | null }>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'done', result: CommandResult): void
}>()

const amount = ref(1)
const reason = ref('')
const { submitting, submit, reset } = useIdempotentSubmit(() => [
  props.item?.id, amount.value, reason.value.trim()
])

const unit = computed(() => props.item?.unit || '')
const integer = computed(() => isCountUnit(unit.value))
const maxQuantity = computed(() => props.item?.quantity || 0)
const canSubmit = computed(
  () => !!props.item && amount.value > 0 && amount.value <= maxQuantity.value && !!reason.value.trim() && !submitting.value
)

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      amount.value = 1
      reason.value = ''
      reset()
    }
  },
  { immediate: true }
)

async function onConfirm(): Promise<void> {
  if (!props.item) {
    return
  }
  if (amount.value <= 0 || amount.value > maxQuantity.value) {
    toast('丢弃数量需在库存范围内')
    return
  }
  if (!reason.value.trim()) {
    toast('请填写丢弃原因')
    return
  }
  try {
    const result = await submit((key) =>
      discardItem(props.item!.id, { amount: amount.value, reason: reason.value.trim() }, key)
    )
    toast('已记录丢弃', 'success')
    emit('done', result)
    emit('update:visible', false)
  } catch (error) {
    if (error instanceof ApiError && error.code > 0) {
      reset()
    }
    toastError(error, '提交失败')
  }
}
</script>

<template>
  <bottom-sheet :visible="visible" :closable="!submitting" title="丢弃物品" @update:visible="emit('update:visible', $event)">
    <view v-if="item" class="sheet-block">
      <view class="current-line">
        <text class="current-label">当前库存</text>
        <text class="current-value">{{ quantityText(item.quantity, item.unit) }}</text>
      </view>
      <view class="form-item">
        <text class="form-label required">丢弃数量</text>
        <quantity-stepper v-model="amount" :min="integer ? 1 : 0.001" :max="maxQuantity" :integer="integer" :unit="item.unit" />
      </view>
      <view class="reason-row">
        <text class="form-label required">丢弃原因</text>
        <textarea
          v-model="reason"
          class="reason-input"
          placeholder="例如：变质、破损"
          placeholder-class="form-placeholder"
          maxlength="255"
        />
      </view>
    </view>
    <template #footer>
      <view class="btn btn-primary" :class="{ disabled: !canSubmit }" @tap="onConfirm">
        {{ submitting ? '提交中…' : '确认丢弃' }}
      </view>
    </template>
  </bottom-sheet>
</template>

<style scoped lang="scss">
.sheet-block {
  padding-bottom: 12rpx;
}

.current-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 0;
  border-bottom: 1px solid $line;
}

.current-label {
  font-size: 26rpx;
  color: $ink2;
}

.current-value {
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
}

.reason-row {
  padding: 20rpx 0;
}

.reason-input {
  width: 100%;
  height: 140rpx;
  background: $bg;
  border-radius: 20rpx;
  padding: 20rpx;
  margin-top: 12rpx;
  font-size: 26rpx;
  box-sizing: border-box;
}
</style>
