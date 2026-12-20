<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { createItem, getItem, moveItem, updateItem } from '@/api/item'
import type { Category, ItemDetail, ItemPayload } from '@/types/item'
import { COMMON_UNITS, isCountUnit } from '@/utils/constants'
import { addDays, normalizeQuantity } from '@/utils/format'
import { idempotencyKey } from '@/utils/idempotency'
import { ApiError } from '@/utils/request'
import { errorMessage, toast, toastError } from '@/utils/ui'
import { useCatalogStore } from '@/stores/catalog'
import ErrorState from '@/components/ErrorState.vue'
import QuantityStepper from '@/components/QuantityStepper.vue'
import LocationPickerInline from '@/components/LocationPickerInline.vue'
import DateField from '@/components/DateField.vue'

const catalog = useCatalogStore()
const mode = ref<'create' | 'edit'>('create')
const itemId = ref(0)
const detail = ref<ItemDetail | null>(null)
const categories = ref<Category[]>([])
const loading = ref(true)
const loadError = ref('')
const submitting = ref(false)
const formError = ref('')

const form = reactive({
  name: '',
  categoryId: 0,
  unit: '个',
  locationId: null as number | null,
  brand: '',
  specification: '',
  note: '',
  enableStockAlert: true,
  enableAutoRestock: true,
  enableExpiryAlert: false,
  purchaseDate: null as string | null,
  productionDate: null as string | null,
  expiryDate: null as string | null,
  openedDate: null as string | null
})

const initialQuantity = ref(1)
const minQty = ref('0')
const targetQty = ref('0')
const defaultQty = ref('1')
const shelfDays = ref('')
const price = ref('')

const isEdit = computed(() => mode.value === 'edit')
const integer = computed(() => isCountUnit(form.unit))
let filling = false
const unitIndex = computed(() => {
  const index = COMMON_UNITS.indexOf(form.unit)
  return index >= 0 ? index : 0
})
const categoryOptions = computed(() => categories.value.map((item) => item.name))

async function loadCategories(): Promise<void> {
  try {
    categories.value = await catalog.loadCategories(true)
  } catch (err) {
    categories.value = []
  }
  if (form.categoryId === 0 && categories.value.length) {
    const fallback = categories.value.find((item) => item.name === '其他') || categories.value[categories.value.length - 1]
    form.categoryId = fallback.id
  }
}

function fillForm(item: ItemDetail): void {
  filling = true
  form.name = item.name
  form.categoryId = item.categoryId
  form.unit = item.unit
  form.locationId = item.locationId
  form.brand = item.brand || ''
  form.specification = item.specification || ''
  form.note = item.note || ''
  form.enableStockAlert = item.enableStockAlert
  form.enableAutoRestock = item.enableAutoRestock
  form.enableExpiryAlert = item.enableExpiryAlert
  form.purchaseDate = item.purchaseDate
  form.productionDate = item.productionDate
  form.expiryDate = item.expiryDate
  form.openedDate = item.openedDate
  minQty.value = String(item.minQuantity)
  targetQty.value = String(item.targetQuantity)
  defaultQty.value = String(item.defaultUsageAmount)
  shelfDays.value = item.shelfLifeDays !== null ? String(item.shelfLifeDays) : ''
  price.value = item.purchasePrice !== null ? String(item.purchasePrice) : ''
  setTimeout(() => {
    filling = false
  }, 0)
}

async function init(): Promise<void> {
  loading.value = true
  loadError.value = ''
  try {
    await loadCategories()
    if (isEdit.value && itemId.value) {
      detail.value = await getItem(itemId.value)
      fillForm(detail.value)
    }
  } catch (err) {
    loadError.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}

function onUnitChange(event: { detail: { value: string | number } }): void {
  const target = COMMON_UNITS[Number(event.detail.value)]
  if (!target) {
    return
  }
  form.unit = target
  initialQuantity.value = normalizeQuantity(initialQuantity.value, target)
  defaultQty.value = String(normalizeQuantity(Number(defaultQty.value) || 1, target))
}

function onCategoryChange(event: { detail: { value: string | number } }): void {
  const target = categories.value[Number(event.detail.value)]
  if (target) {
    form.categoryId = target.id
  }
}

function categoryIndex(): number {
  const index = categories.value.findIndex((item) => item.id === form.categoryId)
  return index >= 0 ? index : 0
}

function onSwitch(key: 'enableStockAlert' | 'enableAutoRestock' | 'enableExpiryAlert', event: { detail: { value: boolean } }): void {
  if (key === 'enableStockAlert') {
    form.enableStockAlert = event.detail.value
  } else if (key === 'enableAutoRestock') {
    form.enableAutoRestock = event.detail.value
  } else {
    form.enableExpiryAlert = event.detail.value
  }
}

function syncExpiry(): void {
  const days = Number(shelfDays.value)
  if (form.productionDate && Number.isFinite(days) && days > 0) {
    form.expiryDate = addDays(form.productionDate, days)
  }
}

watch([() => form.productionDate, shelfDays], () => {
  if (!filling) {
    syncExpiry()
  }
})

function validate(): string {
  if (!form.name.trim()) {
    return '请输入物品名称'
  }
  if (form.name.trim().length > 64) {
    return '物品名称不能超过 64 个字'
  }
  if (!form.categoryId) {
    return '请选择分类'
  }
  if (!form.unit.trim()) {
    return '请选择单位'
  }
  if (form.unit.length > 16) {
    return '单位不能超过 16 个字符'
  }
  if (form.note.length > 255) {
    return '备注不能超过 255 个字'
  }
  const min = Number(minQty.value) || 0
  const target = Number(targetQty.value) || 0
  if (min < 0 || target < 0) {
    return '库存阈值不能为负数'
  }
  if (target > 0 && target < min) {
    return '目标库存不能小于最低库存'
  }
  if (!(Number(defaultQty.value) > 0)) {
    return '默认使用量必须大于 0'
  }
  if (integer.value) {
    const values = [Number(minQty.value) || 0, Number(targetQty.value) || 0, Number(defaultQty.value) || 0]
    if (values.some((value) => !Number.isInteger(value))) {
      return '计数单位的数量必须为整数'
    }
  }
  if (form.enableExpiryAlert && !form.expiryDate) {
    return '开启保质期管理后请填写到期日期'
  }
  return ''
}

async function onSubmit(): Promise<void> {
  if (submitting.value) {
    return
  }
  formError.value = validate()
  if (formError.value) {
    toast(formError.value)
    return
  }
  submitting.value = true
  try {
    const payload: ItemPayload = {
      categoryId: form.categoryId,
      name: form.name.trim(),
      unit: form.unit,
      brand: form.brand,
      specification: form.specification,
      note: form.note,
      minQuantity: Number(minQty.value) || 0,
      targetQuantity: Number(targetQty.value) || 0,
      defaultUsageAmount: Number(defaultQty.value) || 1,
      enableStockAlert: form.enableStockAlert,
      enableAutoRestock: form.enableAutoRestock,
      enableExpiryAlert: form.enableExpiryAlert,
      purchaseDate: form.purchaseDate,
      purchasePrice: price.value ? Number(price.value) : null,
      productionDate: form.productionDate,
      shelfLifeDays: shelfDays.value ? Number(shelfDays.value) : null,
      expiryDate: form.expiryDate,
      openedDate: form.openedDate
    }
    if (isEdit.value && itemId.value) {
      await updateItem(itemId.value, payload)
      if (detail.value && form.locationId !== detail.value.locationId) {
        await moveItem(itemId.value, form.locationId, idempotencyKey())
      }
      catalog.markItemsDirty()
      catalog.markLocationsDirty()
      toast('已保存', 'success')
      setTimeout(() => uni.navigateBack(), 300)
      return
    }
    payload.initialQuantity = initialQuantity.value
    payload.locationId = form.locationId
    const created = await createItem(payload)
    catalog.markItemsDirty()
    catalog.markLocationsDirty()
    toast('物品已创建', 'success')
    setTimeout(() => {
      uni.redirectTo({ url: `/pkg-item/detail/index?id=${created.id}` })
    }, 300)
  } catch (err) {
    if (err instanceof ApiError && err.code === 12020) {
      formError.value = '已有库存记录，如需更换单位请归档后重建'
      toast(formError.value)
    } else {
      toastError(err, '保存失败')
    }
  } finally {
    submitting.value = false
  }
}

onLoad((query) => {
  mode.value = query?.mode === 'edit' ? 'edit' : 'create'
  itemId.value = Number(query?.id || 0)
  init()
})
</script>

<template>
  <view class="page edit-page">
    <view v-if="loading" class="loading-tip">加载中…</view>
    <error-state v-else-if="loadError" :message="loadError" @retry="init" />
    <template v-else>
      <view v-if="formError" class="form-error banner">{{ formError }}</view>

      <view class="card">
        <view class="form-item">
          <text class="form-label required">名称</text>
          <input v-model="form.name" class="form-input" placeholder="例如：洗发水" placeholder-class="form-placeholder" maxlength="64" />
        </view>
        <view class="form-item">
          <text class="form-label required">分类</text>
          <picker mode="selector" :range="categoryOptions" :value="categoryIndex()" @change="onCategoryChange">
            <view class="form-value">
              {{ categories.find((item) => item.id === form.categoryId)?.name || '请选择分类' }}
              <uni-icons type="right" size="14" color="#9aa9a1" />
            </view>
          </picker>
        </view>
        <view class="form-item">
          <text class="form-label required">单位</text>
          <picker mode="selector" :range="COMMON_UNITS" :value="unitIndex" @change="onUnitChange">
            <view class="form-value">
              {{ form.unit }}
              <uni-icons type="right" size="14" color="#9aa9a1" />
            </view>
          </picker>
        </view>
        <view class="form-item">
          <text class="form-label">{{ isEdit ? '当前库存' : '初始数量' }}</text>
          <text v-if="isEdit" class="form-value">{{ detail?.quantity }} {{ form.unit }}</text>
          <quantity-stepper
            v-else
            v-model="initialQuantity"
            :min="integer ? 0 : 0"
            :max="99999"
            :integer="integer"
            :unit="form.unit"
          />
        </view>
        <view class="form-item">
          <text class="form-label">存放位置</text>
          <location-picker-inline v-model="form.locationId" />
        </view>
        <view class="form-item">
          <text class="form-label">品牌</text>
          <input v-model="form.brand" class="form-input" placeholder="选填" placeholder-class="form-placeholder" maxlength="64" />
        </view>
        <view class="form-item">
          <text class="form-label">规格</text>
          <input v-model="form.specification" class="form-input" placeholder="例如：500g/瓶" placeholder-class="form-placeholder" maxlength="64" />
        </view>
        <view class="note-row">
          <text class="form-label">备注</text>
          <textarea v-model="form.note" class="note-input" placeholder="选填" placeholder-class="form-placeholder" maxlength="255" />
        </view>
      </view>

      <text class="section-title">库存设置</text>
      <view class="card">
        <view class="form-item">
          <text class="form-label">最低库存</text>
          <input v-model="minQty" class="form-input" type="digit" placeholder="0" placeholder-class="form-placeholder" />
        </view>
        <view class="form-item">
          <text class="form-label">目标库存</text>
          <input v-model="targetQty" class="form-input" type="digit" placeholder="0" placeholder-class="form-placeholder" />
        </view>
        <view class="form-item">
          <text class="form-label required">默认使用量</text>
          <input v-model="defaultQty" class="form-input" type="digit" placeholder="1" placeholder-class="form-placeholder" />
        </view>
        <view class="form-item">
          <text class="form-label">库存提醒</text>
          <switch :checked="form.enableStockAlert" color="#2fa36b" @change="onSwitch('enableStockAlert', $event)" />
        </view>
        <view class="form-item">
          <text class="form-label">自动补货</text>
          <switch :checked="form.enableAutoRestock" color="#2fa36b" @change="onSwitch('enableAutoRestock', $event)" />
        </view>
        <text class="switch-tip">开启自动补货后，库存跌破最低库存会自动生成待购项</text>
      </view>

      <text class="section-title">保质期</text>
      <view class="card">
        <view class="form-item">
          <text class="form-label">保质期管理</text>
          <switch :checked="form.enableExpiryAlert" color="#2fa36b" @change="onSwitch('enableExpiryAlert', $event)" />
        </view>
        <view class="form-item">
          <text class="form-label">生产日期</text>
          <date-field v-model="form.productionDate" />
        </view>
        <view class="form-item">
          <text class="form-label">保质期天数</text>
          <input
            v-model="shelfDays"
            class="form-input"
            type="number"
            placeholder="选填"
            placeholder-class="form-placeholder"
            @blur="syncExpiry"
          />
        </view>
        <view class="form-item">
          <text class="form-label" :class="{ required: form.enableExpiryAlert }">到期日期</text>
          <date-field v-model="form.expiryDate" />
        </view>
        <view class="form-item">
          <text class="form-label">开封日期</text>
          <date-field v-model="form.openedDate" />
        </view>
      </view>

      <text class="section-title">购买信息</text>
      <view class="card">
        <view class="form-item">
          <text class="form-label">购买日期</text>
          <date-field v-model="form.purchaseDate" />
        </view>
        <view class="form-item">
          <text class="form-label">购买总价</text>
          <input v-model="price" class="form-input" type="digit" placeholder="选填" placeholder-class="form-placeholder" />
        </view>
      </view>

      <view class="submit-wrap">
        <view class="btn btn-primary" :class="{ disabled: submitting }" @tap="onSubmit">
          {{ submitting ? '保存中…' : isEdit ? '保存修改' : '创建物品' }}
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.edit-page {
  padding-top: 24rpx;
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 80rpx 0;
}

.banner {
  background: $red-l;
  border-radius: 16rpx;
  padding: 16rpx 20rpx;
  margin-bottom: 16rpx;
}

.note-row {
  padding: 20rpx 0;
}

.note-input {
  width: 100%;
  height: 140rpx;
  background: $bg;
  border-radius: 20rpx;
  padding: 20rpx;
  margin-top: 12rpx;
  font-size: 26rpx;
  box-sizing: border-box;
}

.form-value {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  font-size: 28rpx;
  color: $ink;
  min-height: 88rpx;
}

.switch-tip {
  display: block;
  font-size: 22rpx;
  color: $ink3;
  line-height: 1.6;
  padding: 8rpx 0 12rpx;
}

.submit-wrap {
  margin-top: 40rpx;
}
</style>
