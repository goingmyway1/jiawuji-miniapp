<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CommandResult, ItemSummary } from '@/types/item'
import { isCountUnit } from '@/utils/constants'
import { quantityText } from '@/utils/format'
import { ApiError } from '@/utils/request'
import { toast, toastError } from '@/utils/ui'
import { recordUsage } from '@/api/item'
import { useIdempotentSubmit } from '@/composables/useIdempotentSubmit'
import BottomSheet from '@/components/BottomSheet.vue'
import QuantityStepper from '@/components/QuantityStepper.vue'
import ItemPickerInline from '@/components/ItemPickerInline.vue'
import CategoryIcon from '@/components/CategoryIcon.vue'
import StatusPill from '@/components/StatusPill.vue'

const props = withDefaults(
  defineProps<{
    visible: boolean
    item?: ItemSummary | null
    defaultAmount?: number
  }>(),
  { item: null, defaultAmount: 1 }
)

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'done', result: CommandResult): void
}>()

const selected = ref<ItemSummary | null>(props.item)
const amount = ref(props.defaultAmount > 0 ? props.defaultAmount : 1)
const note = ref('')
const { submitting, submit, reset } = useIdempotentSubmit(() => [
  selected.value?.id, amount.value, note.value
])

const unit = computed(() => selected.value?.unit || '')
const integer = computed(() => isCountUnit(unit.value))
const maxQuantity = computed(() => selected.value?.quantity || 0)
const remaining = computed(() => Math.max(0, maxQuantity.value - amount.value))
const canSubmit = computed(
  () => !!selected.value && amount.value > 0 && amount.value <= maxQuantity.value && !submitting.value
)

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      selected.value = props.item
      amount.value = props.defaultAmount > 0 ? props.defaultAmount : 1
      note.value = ''
      reset()
    }
  },
  { immediate: true }
)

watch(
  () => props.item,
  (item) => {
    if (props.visible) {
      selected.value = item
    }
  }
)

function close(): void {
  if (submitting.value) {
    return
  }
  emit('update:visible', false)
}

function pickItem(item: ItemSummary): void {
  selected.value = item
  amount.value = 1
}

async function onConfirm(): Promise<void> {
  if (!selected.value) {
    toast('请选择物品')
    return
  }
  if (amount.value <= 0) {
    toast('使用量必须大于 0')
    return
  }
  if (amount.value > maxQuantity.value) {
    toast('库存不足，请改用调整库存')
    return
  }
  try {
    const result = await submit((key) =>
      recordUsage(
        selected.value!.id,
        { amount: amount.value, note: note.value || undefined },
        key
      )
    )
    toast('已记录使用', 'success')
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
  <bottom-sheet :visible="visible" :closable="!submitting" title="记录使用" @update:visible="emit('update:visible', $event)">
    <template v-if="visible">
    <view v-if="!selected" class="sheet-block">
      <item-picker-inline @select="pickItem" />
    </view>
    <view v-else class="sheet-block">
      <view class="selected">
        <category-icon size="sm" />
        <view class="selected-main">
          <text class="selected-name">{{ selected.name }}</text>
          <text class="selected-sub">当前 {{ quantityText(selected.quantity, selected.unit) }}</text>
        </view>
        <status-pill :state="selected.stockState" />
      </view>
      <view class="form-item">
        <text class="form-label">使用数量</text>
        <quantity-stepper
          v-model="amount"
          :step="defaultAmount > 0 ? defaultAmount : 1"
          :min="integer ? 1 : 0.001"
          :max="maxQuantity"
          :integer="integer"
          :unit="selected.unit"
        />
      </view>
      <view class="form-item">
        <text class="form-label">备注</text>
        <input v-model="note" class="form-input" placeholder="选填" placeholder-class="form-placeholder" maxlength="255" />
      </view>
      <view class="preview">
        <text class="preview-label">使用后库存</text>
        <text class="preview-value" :class="{ danger: remaining === 0 }">{{ quantityText(remaining, selected.unit) }}</text>
      </view>
      <text v-if="amount > maxQuantity" class="form-error">数量超过当前库存，请改用调整库存</text>
      <view class="rechoose" @tap="selected = null">重新选择物品</view>
    </view>
    </template>
    <template #footer>
      <view class="btn btn-primary" :class="{ disabled: !canSubmit }" @tap="onConfirm">
        {{ submitting ? '提交中…' : '确认使用' }}
      </view>
    </template>
  </bottom-sheet>
</template>

<style scoped lang="scss">
.sheet-block {
  padding-bottom: 12rpx;
}

.selected {
  display: flex;
  align-items: center;
  background: $bg;
  border-radius: 24rpx;
  padding: 20rpx;
  margin: 8rpx 0 12rpx;
}

.selected-main {
  flex: 1;
  min-width: 0;
  margin: 0 16rpx;
}

.selected-name {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
}

.selected-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink2;
}

.preview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 0 8rpx;
}

.preview-label {
  font-size: 26rpx;
  color: $ink2;
}

.preview-value {
  font-size: 34rpx;
  font-weight: 600;
  color: $green-d;
}

.preview-value.danger {
  color: $red;
}

.rechoose {
  text-align: center;
  font-size: 24rpx;
  color: $green-d;
  padding: 20rpx 0;
}
</style>
