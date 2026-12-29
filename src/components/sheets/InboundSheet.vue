<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CommandResult, ItemSummary } from '@/types/item'
import { isCountUnit } from '@/utils/constants'
import { quantityText, todayString } from '@/utils/format'
import { ApiError } from '@/utils/request'
import { successToast, toast, toastError } from '@/utils/ui'
import { inboundItem } from '@/api/item'
import { useIdempotentSubmit } from '@/composables/useIdempotentSubmit'
import BottomSheet from '@/components/BottomSheet.vue'
import QuantityStepper from '@/components/QuantityStepper.vue'
import ItemPickerInline from '@/components/ItemPickerInline.vue'
import LocationPickerInline from '@/components/LocationPickerInline.vue'
import CategoryIcon from '@/components/CategoryIcon.vue'

const props = withDefaults(
  defineProps<{ visible: boolean; item?: ItemSummary | null }>(),
  { item: null }
)

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'done', result: CommandResult): void
}>()

const selected = ref<ItemSummary | null>(props.item)
const amount = ref(1)
const locationId = ref<number | null>(props.item?.locationId ?? null)
const price = ref('')
const expiryDate = ref('')
const note = ref('')
const { submitting, submit, reset } = useIdempotentSubmit(() => [
  selected.value?.id, amount.value, locationId.value, price.value, expiryDate.value, note.value
])

const unit = computed(() => selected.value?.unit || '')
const integer = computed(() => isCountUnit(unit.value))
const canSubmit = computed(() => !!selected.value && amount.value > 0 && !submitting.value)

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      selected.value = props.item
      amount.value = 1
      locationId.value = props.item?.locationId ?? null
      price.value = ''
      expiryDate.value = ''
      note.value = ''
      reset()
    }
  },
  { immediate: true }
)

function close(): void {
  if (submitting.value) {
    return
  }
  emit('update:visible', false)
}

function pickItem(item: ItemSummary): void {
  selected.value = item
  locationId.value = item.locationId
}

function onExpiryChange(event: { detail: { value: string } }): void {
  expiryDate.value = event.detail.value
}

async function onConfirm(): Promise<void> {
  if (!selected.value) {
    toast('请选择物品')
    return
  }
  if (amount.value <= 0) {
    toast('入库数量必须大于 0')
    return
  }
  try {
    const result = await submit((key) =>
      inboundItem(
        selected.value!.id,
        {
          amount: amount.value,
          locationId: locationId.value,
          purchasePrice: price.value ? Number(price.value) : null,
          expiryDate: expiryDate.value || null,
          note: note.value || undefined
        },
        key
      )
    )
    successToast('已入库')
    emit('done', result)
    emit('update:visible', false)
  } catch (error) {
    if (error instanceof ApiError && error.code > 0) {
      reset()
    }
    toastError(error, '入库失败')
  }
}
</script>

<template>
  <bottom-sheet :visible="visible" :closable="!submitting" title="入库" @update:visible="emit('update:visible', $event)">
    <view v-if="visible" class="sheet-block">
      <view v-if="!selected">
        <item-picker-inline @select="pickItem" />
      </view>
      <template v-else>
        <view class="selected">
          <category-icon size="sm" />
          <view class="selected-main">
            <text class="selected-name">{{ selected.name }}</text>
            <text class="selected-sub">当前 {{ quantityText(selected.quantity, selected.unit) }}</text>
          </view>
          <text class="rechoose" @tap="selected = null">更换</text>
        </view>
        <view class="form-item">
          <text class="form-label required">入库数量</text>
          <quantity-stepper
            v-model="amount"
            :min="integer ? 1 : 0.001"
            :max="99999"
            :integer="integer"
            :unit="selected.unit"
          />
        </view>
        <view class="form-item">
          <text class="form-label">存放位置</text>
          <location-picker-inline v-model="locationId" />
        </view>
        <view class="form-item">
          <text class="form-label">采购总价</text>
          <input v-model="price" class="form-input" type="digit" placeholder="选填" placeholder-class="form-placeholder" />
        </view>
        <view class="form-item">
          <text class="form-label">到期日期</text>
          <picker mode="date" :value="expiryDate || todayString()" :start="todayString()" @change="onExpiryChange">
            <view class="date-value" :class="{ placeholder: !expiryDate }">
              {{ expiryDate || '选填' }}
              <uni-icons type="right" size="14" color="#9aa9a1" />
            </view>
          </picker>
        </view>
        <view class="form-item">
          <text class="form-label">备注</text>
          <input v-model="note" class="form-input" placeholder="选填" placeholder-class="form-placeholder" maxlength="255" />
        </view>
      </template>
    </view>
    <template #footer>
      <view class="btn btn-primary" :class="{ disabled: !canSubmit }" @tap="onConfirm">
        {{ submitting ? '提交中…' : '确认入库' }}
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

.rechoose {
  font-size: 24rpx;
  color: $green-d;
  padding: 12rpx 0 12rpx 20rpx;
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
</style>
