<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ItemSummary } from '@/types/item'
import type { RestockView } from '@/types/restock'
import { COMMON_UNITS, isCountUnit } from '@/utils/constants'
import { quantityText } from '@/utils/format'
import { ApiError } from '@/utils/request'
import { toast, toastError } from '@/utils/ui'
import { createRestock, updateRestock } from '@/api/restock'
import { useIdempotentSubmit } from '@/composables/useIdempotentSubmit'
import BottomSheet from '@/components/BottomSheet.vue'
import QuantityStepper from '@/components/QuantityStepper.vue'
import ItemPickerInline from '@/components/ItemPickerInline.vue'
import LocationPickerInline from '@/components/LocationPickerInline.vue'

const props = withDefaults(
  defineProps<{
    visible: boolean
    item?: ItemSummary | null
    record?: RestockView | null
  }>(),
  { item: null, record: null }
)

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'done'): void
}>()

const mode = ref<'item' | 'temp'>('item')
const selected = ref<ItemSummary | null>(null)
const tempName = ref('')
const quantity = ref(1)
const unit = ref('个')
const locationId = ref<number | null>(null)
const price = ref('')
const note = ref('')
const { submitting, submit, reset } = useIdempotentSubmit()

const isEdit = computed(() => !!props.record)
const title = computed(() => (isEdit.value ? '修改补货项' : '加入补货'))
const integer = computed(() => isCountUnit(unit.value))
const unitIndex = computed(() => {
  const index = COMMON_UNITS.indexOf(unit.value)
  return index >= 0 ? index : 0
})
const canSubmit = computed(() => {
  if (submitting.value || quantity.value <= 0) {
    return false
  }
  if (isEdit.value) {
    return true
  }
  if (mode.value === 'item') {
    return !!selected.value
  }
  return !!tempName.value.trim() && !!unit.value
})

watch(
  () => props.visible,
  (visible) => {
    if (!visible) {
      return
    }
    reset()
    price.value = ''
    note.value = ''
    locationId.value = null
    tempName.value = ''
    if (props.record) {
      quantity.value = props.record.quantity
      unit.value = props.record.unit || '个'
      locationId.value = props.record.locationId
      price.value = props.record.purchasePrice !== null ? String(props.record.purchasePrice) : ''
      note.value = props.record.note || ''
      selected.value = null
      return
    }
    quantity.value = 1
    selected.value = props.item
    if (props.item) {
      mode.value = 'item'
      unit.value = props.item.unit
      locationId.value = props.item.locationId
    } else {
      mode.value = 'item'
      unit.value = '个'
    }
  },
  { immediate: true }
)

function pickItem(item: ItemSummary): void {
  selected.value = item
  unit.value = item.unit
  locationId.value = item.locationId
}

function onUnitChange(event: { detail: { value: string | number } }): void {
  const target = COMMON_UNITS[Number(event.detail.value)]
  if (target) {
    unit.value = target
  }
}

async function onConfirm(): Promise<void> {
  if (quantity.value <= 0) {
    toast('数量必须大于 0')
    return
  }
  if (!isEdit.value) {
    if (mode.value === 'item' && !selected.value) {
      toast('请选择物品')
      return
    }
    if (mode.value === 'temp' && !tempName.value.trim()) {
      toast('请填写物品名称')
      return
    }
  }
  try {
    if (isEdit.value && props.record) {
      await submit(() =>
        updateRestock(props.record!.id, {
          quantity: quantity.value,
          purchasePrice: price.value ? Number(price.value) : null,
          locationId: locationId.value,
          note: note.value
        })
      )
    } else if (mode.value === 'item' && selected.value) {
      await submit(() =>
        createRestock({
          itemId: selected.value!.id,
          quantity: quantity.value,
          locationId: locationId.value,
          purchasePrice: price.value ? Number(price.value) : null,
          note: note.value
        })
      )
    } else {
      await submit(() =>
        createRestock({
          name: tempName.value.trim(),
          quantity: quantity.value,
          unit: unit.value,
          locationId: locationId.value,
          purchasePrice: price.value ? Number(price.value) : null,
          note: note.value
        })
      )
    }
    toast(isEdit.value ? '已更新' : '已加入补货', 'success')
    emit('done')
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
  <bottom-sheet :visible="visible" :closable="!submitting" :title="title" @update:visible="emit('update:visible', $event)">
    <view v-if="visible" class="sheet-block">
      <template v-if="!isEdit">
        <view class="mode-row">
          <view class="mode-chip" :class="{ active: mode === 'item' }" @tap="mode = 'item'">关联已有物品</view>
          <view class="mode-chip" :class="{ active: mode === 'temp' }" @tap="mode = 'temp'">临时物品</view>
        </view>
        <template v-if="mode === 'item'">
          <view v-if="!selected">
            <item-picker-inline @select="pickItem" />
          </view>
          <view v-else class="selected">
            <view class="selected-main">
              <text class="selected-name">{{ selected.name }}</text>
              <text class="selected-sub">当前 {{ quantityText(selected.quantity, selected.unit) }}</text>
            </view>
            <text class="rechoose" @tap="selected = null">更换</text>
          </view>
        </template>
        <view v-else class="form-item">
          <text class="form-label required">物品名称</text>
          <input
            v-model="tempName"
            class="form-input"
            placeholder="例如：洗衣液"
            placeholder-class="form-placeholder"
            maxlength="64"
          />
        </view>
      </template>
      <view class="form-item">
        <text class="form-label required">数量</text>
        <quantity-stepper v-model="quantity" :min="integer ? 1 : 0.001" :max="99999" :integer="integer" :unit="unit" />
      </view>
      <view v-if="!isEdit && mode === 'temp'" class="form-item">
        <text class="form-label required">单位</text>
        <picker mode="selector" :range="COMMON_UNITS" :value="unitIndex" @change="onUnitChange">
          <view class="picker-value">
            {{ unit }}
            <uni-icons type="right" size="14" color="#9aa9a1" />
          </view>
        </picker>
      </view>
      <view class="form-item">
        <text class="form-label">存放位置</text>
        <location-picker-inline v-model="locationId" />
      </view>
      <view class="form-item">
        <text class="form-label">采购价</text>
        <input v-model="price" class="form-input" type="digit" placeholder="选填" placeholder-class="form-placeholder" />
      </view>
      <view class="form-item">
        <text class="form-label">备注</text>
        <input v-model="note" class="form-input" placeholder="选填" placeholder-class="form-placeholder" maxlength="255" />
      </view>
    </view>
    <template #footer>
      <view class="btn btn-primary" :class="{ disabled: !canSubmit }" @tap="onConfirm">
        {{ submitting ? '提交中…' : isEdit ? '保存修改' : '加入补货' }}
      </view>
    </template>
  </bottom-sheet>
</template>

<style scoped lang="scss">
.sheet-block {
  padding-bottom: 12rpx;
}

.mode-row {
  display: flex;
  margin: 8rpx 0 16rpx;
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

.selected {
  display: flex;
  align-items: center;
  background: $bg;
  border-radius: 24rpx;
  padding: 20rpx;
  margin-bottom: 12rpx;
}

.selected-main {
  flex: 1;
  min-width: 0;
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

.picker-value {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  font-size: 28rpx;
  color: $ink;
  min-height: 88rpx;
}
</style>
