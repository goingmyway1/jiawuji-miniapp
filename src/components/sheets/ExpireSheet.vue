<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CommandResult, ExpireMode, ItemSummary } from '@/types/item'
import { isCountUnit } from '@/utils/constants'
import { quantityText } from '@/utils/format'
import { ApiError } from '@/utils/request'
import { toast, toastError } from '@/utils/ui'
import { handleExpired } from '@/api/item'
import { useIdempotentSubmit } from '@/composables/useIdempotentSubmit'
import BottomSheet from '@/components/BottomSheet.vue'
import QuantityStepper from '@/components/QuantityStepper.vue'

const props = defineProps<{ visible: boolean; item: ItemSummary | null }>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'done', result: CommandResult): void
}>()

const modes: { value: ExpireMode; label: string }[] = [
  { value: 'USE', label: '仍使用' },
  { value: 'DISCARD', label: '丢弃' },
  { value: 'MARK', label: '标记已处理' }
]

const mode = ref<ExpireMode>('USE')
const amount = ref(1)
const { submitting, submit, reset } = useIdempotentSubmit(() => [
  props.item?.id, mode.value, mode.value === 'MARK' ? null : amount.value
])

const unit = computed(() => props.item?.unit || '')
const integer = computed(() => isCountUnit(unit.value))
const maxQuantity = computed(() => props.item?.quantity || 0)
const needAmount = computed(() => mode.value !== 'MARK')
const canSubmit = computed(() => {
  if (!props.item || submitting.value) {
    return false
  }
  return needAmount.value ? amount.value > 0 && amount.value <= maxQuantity.value : true
})

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      mode.value = 'USE'
      amount.value = 1
      reset()
    }
  },
  { immediate: true }
)

async function onConfirm(): Promise<void> {
  if (!props.item) {
    return
  }
  if (needAmount.value && (amount.value <= 0 || amount.value > maxQuantity.value)) {
    toast('数量需在库存范围内')
    return
  }
  try {
    const result = await submit((key) =>
      handleExpired(
        props.item!.id,
        { mode: mode.value, amount: needAmount.value ? amount.value : undefined },
        key
      )
    )
    toast('已处理', 'success')
    emit('done', result)
    emit('update:visible', false)
  } catch (error) {
    if (error instanceof ApiError && error.code > 0) {
      reset()
    }
    toastError(error, '处理失败')
  }
}
</script>

<template>
  <bottom-sheet :visible="visible" :closable="!submitting" title="过期处理" @update:visible="emit('update:visible', $event)">
    <view v-if="item" class="sheet-block">
      <view class="mode-row">
        <view
          v-for="option in modes"
          :key="option.value"
          class="mode-chip"
          :class="{ active: mode === option.value }"
          @tap="mode = option.value"
        >{{ option.label }}</view>
      </view>
      <view v-if="needAmount" class="form-item">
        <text class="form-label required">数量</text>
        <quantity-stepper v-model="amount" :min="integer ? 1 : 0.001" :max="maxQuantity" :integer="integer" :unit="item.unit" />
      </view>
      <text class="mode-tip">
        {{ mode === 'MARK' ? '仅标记为已处理，不改变库存数量' : `处理后库存将减少，当前 ${quantityText(item.quantity, item.unit)}` }}
      </text>
    </view>
    <template #footer>
      <view class="btn btn-primary" :class="{ disabled: !canSubmit }" @tap="onConfirm">
        {{ submitting ? '提交中…' : '确认处理' }}
      </view>
    </template>
  </bottom-sheet>
</template>

<style scoped lang="scss">
.sheet-block {
  padding: 8rpx 0 20rpx;
}

.mode-row {
  display: flex;
  margin-bottom: 12rpx;
}

.mode-chip {
  flex: 1;
  height: 72rpx;
  line-height: 72rpx;
  text-align: center;
  background: $bg;
  color: $ink2;
  border-radius: $radius-pill;
  font-size: 26rpx;
  margin-right: 16rpx;
}

.mode-chip:last-child {
  margin-right: 0;
}

.mode-chip.active {
  background: $green-l;
  color: $green-d;
  font-weight: 600;
}

.mode-tip {
  display: block;
  margin-top: 20rpx;
  font-size: 24rpx;
  color: $ink2;
  line-height: 1.6;
}
</style>
