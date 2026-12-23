<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { PurchaseMode, PurchaseResult, RestockView } from '@/types/restock'
import { isCountUnit } from '@/utils/constants'
import { successToast, toast, toastError } from '@/utils/ui'
import { ApiError } from '@/utils/request'
import { purchaseRestock } from '@/api/restock'
import { useIdempotentSubmit } from '@/composables/useIdempotentSubmit'
import BottomSheet from '@/components/BottomSheet.vue'
import QuantityStepper from '@/components/QuantityStepper.vue'
import LocationPickerInline from '@/components/LocationPickerInline.vue'

interface Row {
  id: number
  name: string
  unit: string
  quantity: number
  price: string
  locationId: number | null
}

const props = defineProps<{ visible: boolean; records: RestockView[] }>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'done', result: PurchaseResult): void
}>()

const rows = ref<Row[]>([])
const failed = ref<{ id: number; code: number; message: string }[]>([])
const lastMode = ref<PurchaseMode | ''>('')
const { submitting, submit, reset } = useIdempotentSubmit()

const canSubmit = computed(() => rows.value.length > 0 && !submitting.value)

watch(
  () => props.visible,
  (visible) => {
    if (!visible) {
      return
    }
    rows.value = props.records.map((record) => ({
      id: record.id,
      name: record.name,
      unit: record.unit,
      quantity: record.quantity,
      price: record.purchasePrice !== null ? String(record.purchasePrice) : '',
      locationId: record.locationId
    }))
    failed.value = []
    lastMode.value = ''
    reset()
  },
  { immediate: true }
)

function integerOf(unit: string): boolean {
  return isCountUnit(unit)
}

function updateRowQuantity(id: number, value: number): void {
  const target = rows.value.find((row) => row.id === id)
  if (target) {
    target.quantity = value
  }
}

function updateRowPrice(id: number, value: string): void {
  const target = rows.value.find((row) => row.id === id)
  if (target) {
    target.price = value
  }
}

function updateRowLocation(id: number, value: number | null): void {
  const target = rows.value.find((row) => row.id === id)
  if (target) {
    target.locationId = value
  }
}

async function onSubmit(mode: PurchaseMode): Promise<void> {
  if (!canSubmit.value) {
    return
  }
  if (lastMode.value && lastMode.value !== mode) {
    reset()
  }
  lastMode.value = mode
  try {
    const result = await submit((key) =>
      purchaseRestock(
        {
          mode,
          items: rows.value.map((row) => ({
            id: row.id,
            quantity: row.quantity,
            purchasePrice: row.price ? Number(row.price) : null,
            locationId: row.locationId
          }))
        },
        key
      )
    )
    failed.value = result.failed
    emit('done', result)
    if (result.failed.length === 0) {
      successToast(mode === 'STOCK' ? '采购并入库成功' : '已标记购买')
      emit('update:visible', false)
    } else {
      toast(`${result.success.length} 项成功，${result.failed.length} 项失败`)
      rows.value = rows.value.filter((row) => result.failed.some((item) => item.id === row.id))
      reset()
    }
  } catch (error) {
    if (error instanceof ApiError && error.code > 0) {
      reset()
    }
    toastError(error, '采购失败')
  }
}
</script>

<template>
  <bottom-sheet :visible="visible" :closable="!submitting" title="确认采购" @update:visible="emit('update:visible', $event)">
    <view v-if="visible" class="sheet-block">
      <view v-for="row in rows" :key="row.id" class="purchase-row">
        <text class="purchase-name">{{ row.name }}</text>
        <view class="form-item">
          <text class="form-label">数量</text>
          <quantity-stepper
            :model-value="row.quantity"
            :min="integerOf(row.unit) ? 1 : 0.001"
            :max="99999"
            :integer="integerOf(row.unit)"
            :unit="row.unit"
            @update:model-value="updateRowQuantity(row.id, $event)"
          />
        </view>
        <view class="form-item">
          <text class="form-label">价格</text>
          <input
            :value="row.price"
            class="form-input"
            type="digit"
            placeholder="选填"
            placeholder-class="form-placeholder"
            @input="updateRowPrice(row.id, $event.detail.value)"
          />
        </view>
        <view class="form-item">
          <text class="form-label">入库位置</text>
          <location-picker-inline
            :model-value="row.locationId"
            @update:model-value="updateRowLocation(row.id, $event)"
          />
        </view>
      </view>
      <view v-if="failed.length" class="failed-box">
        <text class="failed-title">以下项目未完成</text>
        <text v-for="item in failed" :key="item.id" class="failed-line">
          #{{ item.id }} · {{ item.code }} {{ item.message }}
        </text>
      </view>
    </view>
    <template #footer>
      <view class="footer-actions">
        <view class="btn btn-secondary" :class="{ disabled: !canSubmit }" @tap="onSubmit('MARK_ONLY')">
          仅标记已购买
        </view>
        <view class="btn btn-primary footer-main" :class="{ disabled: !canSubmit }" @tap="onSubmit('STOCK')">
          {{ submitting ? '提交中…' : '确认购买并入库' }}
        </view>
      </view>
    </template>
  </bottom-sheet>
</template>

<style scoped lang="scss">
.sheet-block {
  padding-bottom: 20rpx;
}

.purchase-row {
  border-bottom: 1px solid $line;
  padding-bottom: 12rpx;
  margin-bottom: 8rpx;
}

.purchase-row:last-child {
  border-bottom: none;
}

.purchase-name {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
  padding-top: 16rpx;
}

.failed-box {
  background: $red-l;
  border-radius: 20rpx;
  padding: 20rpx;
  margin-top: 16rpx;
}

.failed-title {
  display: block;
  font-size: 24rpx;
  font-weight: 600;
  color: $red;
  margin-bottom: 8rpx;
}

.failed-line {
  display: block;
  font-size: 22rpx;
  color: $red;
  line-height: 1.6;
}

.footer-actions {
  display: flex;
  align-items: center;
}

.footer-actions .btn {
  flex: 1;
}

.footer-main {
  margin-left: 16rpx;
  flex: 1.2;
}
</style>
