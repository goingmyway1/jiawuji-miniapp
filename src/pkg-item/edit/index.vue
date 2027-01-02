<script setup lang="ts">
import { itemArt } from '@/utils/itemArt'
import ListSkeleton from '@/components/ListSkeleton.vue'
import { computed, reactive, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { createItem, getItem, moveItem, updateItem } from '@/api/item'
import type { Category, ItemDetail, ItemPayload } from '@/types/item'
import type { FlatLocation } from '@/types/location'
import {
  COMMON_UNITS,
  PAO_SHELF_PRESETS,
  QUICK_UNITS,
  REPLACE_CYCLE_PRESETS,
  SHELF_LIFE_PRESETS,
  isCountUnit
} from '@/utils/constants'
import { addDays, computeEffectiveExpiryDate, normalizeQuantity, todayString } from '@/utils/format'
import { idempotencyKey } from '@/utils/idempotency'
import { loadFlatLocations } from '@/utils/locationTree'
import { ApiError, request } from '@/utils/request'
import { confirm, errorMessage, successToast, toast, toastError } from '@/utils/ui'
import { useCatalogStore } from '@/stores/catalog'
import CategoryIcon from '@/components/CategoryIcon.vue'
import ErrorState from '@/components/ErrorState.vue'
import QuantityStepper from '@/components/QuantityStepper.vue'
import LocationPickerInline from '@/components/LocationPickerInline.vue'
import DateField from '@/components/DateField.vue'

const RECENT_LOC_KEY = 'recent_location_ids'

const catalog = useCatalogStore()
const mode = ref<'create' | 'edit'>('create')
const itemId = ref(0)
const detail = ref<ItemDetail | null>(null)
const categories = ref<Category[]>([])
const flatLocations = ref<FlatLocation[]>([])
const recentLocationIds = ref<number[]>([])
const loading = ref(true)
const loadError = ref('')
const submitting = ref(false)
const formError = ref('')

// 三个渐进式折叠面板状态
const expandStock = ref(false)
const expandExpiry = ref(false)
const expandMore = ref(false)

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
  openedDate: null as string | null,
  enableReplaceAlert: false,
  lastReplacedDate: null as string | null
})

const initialQuantity = ref(1)
const minQty = ref('0')
const targetQty = ref('0')
const defaultQty = ref('1')
const shelfDays = ref('')
const openedShelfDays = ref('')
const replaceCycleDays = ref('')
const price = ref('')

interface ItemTemplate { name: string; unit: string; category: string }
const templates = ref<ItemTemplate[]>([])
const suggestions = computed(() => templates.value.map(idea => ({ ...idea, art: itemArt(idea.name) })))

function applyTemplate(idea: ItemTemplate) {
  form.name = idea.name
  selectUnit(idea.unit)
  const category = categories.value.find(c => c.name === idea.category)
  if (category) form.categoryId = category.id
}

const preview = computed(() => itemArt(form.name))
const isEdit = computed(() => mode.value === 'edit')
const integer = computed(() => isCountUnit(form.unit))
let filling = false

const unitIndex = computed(() => {
  const index = COMMON_UNITS.indexOf(form.unit)
  return index >= 0 ? index : 0
})

const recentLocations = computed(() => {
  if (!recentLocationIds.value.length || !flatLocations.value.length) {
    return []
  }
  return recentLocationIds.value
    .map((id) => flatLocations.value.find((loc) => loc.id === id))
    .filter((loc): loc is FlatLocation => !!loc)
    .slice(0, 3)
})

const stockSummary = computed(() => {
  const min = Number(minQty.value) || 0
  if (!form.enableStockAlert) {
    return '已关闭库存提醒'
  }
  if (min > 0) {
    return `低于 ${min}${form.unit}${form.enableAutoRestock ? ' 自动加待买' : ' 预警'}`
  }
  return form.enableAutoRestock ? '用完自动加待买' : '默认安全线'
})

const expirySummary = computed(() => {
  const { effectiveDate } = computeEffectiveExpiryDate(
    form.expiryDate,
    form.openedDate,
    Number(openedShelfDays.value) || null
  )
  if (effectiveDate) {
    return `${form.openedDate ? '开封后' : ''}到期 ${effectiveDate}`
  }
  return form.enableExpiryAlert ? '请填写到期日' : '选填到期与开封管理'
})

const moreSummary = computed(() => {
  const parts: string[] = []
  if (form.enableReplaceAlert && Number(replaceCycleDays.value) > 0) {
    parts.push(`每${replaceCycleDays.value}天换新`)
  }
  if (form.brand.trim()) {
    parts.push(form.brand.trim())
  }
  if (price.value) {
    parts.push(`¥${price.value}`)
  }
  return parts.length > 0 ? parts.join(' · ') : '换新周期、品牌规格、价格'
})

function loadRecentLocationIds(): void {
  const saved = uni.getStorageSync(RECENT_LOC_KEY)
  if (Array.isArray(saved)) {
    recentLocationIds.value = saved.map((v) => Number(v)).filter((v) => v > 0)
  }
}

function rememberLocation(id: number | null): void {
  if (!id) {
    return
  }
  const next = [id, ...recentLocationIds.value.filter((v) => v !== id)].slice(0, 4)
  recentLocationIds.value = next
  uni.setStorageSync(RECENT_LOC_KEY, next)
}

async function loadCategories(): Promise<void> {
  try {
    categories.value = await catalog.loadCategories(true)
  } catch {
    categories.value = []
  }
  if (form.categoryId === 0 && categories.value.length) {
    const fallback =
      categories.value.find((item) => item.iconKey === 'daily') ||
      categories.value.find((item) => item.name === '其他') ||
      categories.value[0]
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
  form.enableReplaceAlert = Boolean(item.enableReplaceAlert)
  form.lastReplacedDate = item.lastReplacedDate || null
  minQty.value = String(item.minQuantity ?? 0)
  targetQty.value = String(item.targetQuantity ?? 0)
  defaultQty.value = String(item.defaultUsageAmount ?? 1)
  shelfDays.value = item.shelfLifeDays !== null && item.shelfLifeDays !== undefined ? String(item.shelfLifeDays) : ''
  openedShelfDays.value =
    item.openedShelfDays !== null && item.openedShelfDays !== undefined ? String(item.openedShelfDays) : ''
  replaceCycleDays.value =
    item.replaceCycleDays !== null && item.replaceCycleDays !== undefined ? String(item.replaceCycleDays) : ''
  price.value = item.purchasePrice !== null && item.purchasePrice !== undefined ? String(item.purchasePrice) : ''

  // 编辑模式下自动展开已有配置数据的折叠面板
  expandStock.value = (item.minQuantity ?? 0) > 0 || (item.targetQuantity ?? 0) > 0
  expandExpiry.value = Boolean(item.enableExpiryAlert || item.expiryDate || item.openedDate)
  expandMore.value = Boolean(
    item.enableReplaceAlert || item.brand || item.specification || item.purchasePrice !== null || item.note
  )

  setTimeout(() => {
    filling = false
  }, 0)
}

async function init(): Promise<void> {
  loading.value = true
  loadError.value = ''
  loadRecentLocationIds()
  try {
    const [item] = await Promise.all([
      isEdit.value && itemId.value ? getItem(itemId.value) : null,
      loadCategories(),
      loadFlatLocations().then((res) => {
        flatLocations.value = res
      }).catch(() => undefined)
    ])
    if (item) {
      detail.value = item
      fillForm(item)
    }
  } catch (err) {
    loadError.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}

function selectCategory(id: number): void {
  form.categoryId = id
}

function selectUnit(target: string): void {
  form.unit = target
  initialQuantity.value = normalizeQuantity(initialQuantity.value, target)
  defaultQty.value = String(normalizeQuantity(Number(defaultQty.value) || 1, target))
}

function onUnitChange(event: { detail: { value: string | number } }): void {
  const target = COMMON_UNITS[Number(event.detail.value)]
  if (target) {
    selectUnit(target)
  }
}

function applyShelfPreset(days: number): void {
  shelfDays.value = String(days)
  const base = form.productionDate || todayString()
  form.expiryDate = addDays(base, days)
  form.enableExpiryAlert = true
}

function applyPaoPreset(days: number): void {
  openedShelfDays.value = String(days)
  if (!form.openedDate) {
    form.openedDate = todayString()
  }
  form.enableExpiryAlert = true
}

function applyReplacePreset(days: number): void {
  replaceCycleDays.value = String(days)
  form.enableReplaceAlert = true
  if (!form.lastReplacedDate) {
    form.lastReplacedDate = todayString()
  }
}

function onSwitch(
  key: 'enableStockAlert' | 'enableAutoRestock' | 'enableExpiryAlert' | 'enableReplaceAlert',
  event: { detail: { value: boolean } }
): void {
  form[key] = event.detail.value
  if (key === 'enableReplaceAlert' && event.detail.value && !form.lastReplacedDate) {
    form.lastReplacedDate = todayString()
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
    const values = [min, target, Number(defaultQty.value) || 0]
    if (values.some((value) => !Number.isInteger(value))) {
      return '计数单位的数量必须为整数'
    }
  }
  const { effectiveDate } = computeEffectiveExpiryDate(
    form.expiryDate,
    form.openedDate,
    openedShelfDays.value ? Number(openedShelfDays.value) : null
  )
  if (form.enableExpiryAlert && !effectiveDate) {
    expandExpiry.value = true
    return '开启保质期管理后请填写到期日或开封有效天数'
  }
  if (form.enableReplaceAlert && !(Number(replaceCycleDays.value) > 0)) {
    expandMore.value = true
    return '开启定期换新后请设置更换周期天数'
  }
  return ''
}

function resetForContinue(): void {
  form.name = ''
  form.brand = ''
  form.specification = ''
  form.note = ''
  form.expiryDate = null
  form.productionDate = null
  form.openedDate = null
  shelfDays.value = ''
  openedShelfDays.value = ''
  price.value = ''
  initialQuantity.value = 1
}

async function onSubmit(continueAdding = false): Promise<void> {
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
      openedDate: form.openedDate,
      openedShelfDays: openedShelfDays.value ? Number(openedShelfDays.value) : null,
      enableReplaceAlert: form.enableReplaceAlert,
      replaceCycleDays: replaceCycleDays.value ? Number(replaceCycleDays.value) : null,
      lastReplacedDate: form.lastReplacedDate
    }
    rememberLocation(form.locationId)
    if (isEdit.value && itemId.value) {
      if (!detail.value) return
      detail.value = await updateItem(itemId.value, payload, detail.value.version)
      if (form.locationId !== detail.value.locationId) {
        await moveItem(itemId.value, form.locationId, idempotencyKey())
      }
      catalog.markItemsDirty()
      catalog.markLocationsDirty()
      successToast('已保存')
      setTimeout(() => uni.navigateBack(), 300)
      return
    }
    payload.initialQuantity = initialQuantity.value
    payload.locationId = form.locationId
    const created = await createItem(payload)
    catalog.markItemsDirty()
    catalog.markLocationsDirty()
    if (continueAdding) {
      successToast('已保存，继续添加')
      resetForContinue()
      return
    }
    successToast('物品已创建')
    setTimeout(() => {
      uni.redirectTo({ url: `/pkg-item/detail/index?id=${created.id}` })
    }, 300)
  } catch (err) {
    if (err instanceof ApiError && err.code === 12021) {
      formError.value = '物品已经更新，本次修改未保存。请核对后重新加载。'
      if (await confirm('物品已发生变化。重新加载会替换当前输入，取消可保留表单供核对。', '保存冲突', '重新加载')) {
        formError.value = ''
        await init()
      }
    } else if (err instanceof ApiError && err.code === 12020) {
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
  if (mode.value === 'create') {
    request<{ templates: ItemTemplate[] }>('/client-settings')
      .then(data => { templates.value = data.templates })
      .catch(() => { templates.value = [] })
  }
  if (query?.locationId) {
    form.locationId = Number(query.locationId)
  }
  init()
})
</script>

<template>
  <view class="page edit-page">
    <list-skeleton v-if="loading" />
    <error-state v-else-if="loadError" :message="loadError" @retry="init" />
    <template v-else>
      <view v-if="formError" class="form-error banner">{{ formError }}</view>

      <!-- 核心首屏卡：4 项高频信息一气呵成 -->
      <view class="card core-card">
        <view class="name-block-full">
          <text class="field-caption required">物品名称</text>
          <view class="name-line">
            <image v-if="preview" class="name-preview" :src="preview.uri" mode="aspectFit" />
            <input :cursor-spacing="88"
              v-model="form.name"
              class="hero-name-input"
              placeholder="如：维达抽纸、鲜牛奶"
              placeholder-class="form-placeholder"
              maxlength="64"
            />
          </view>
          <view v-if="!isEdit && !form.name && suggestions.length" class="name-ideas">
            <view v-for="idea in suggestions" :key="idea.name" class="name-idea" @tap="applyTemplate(idea)">
              <image v-if="idea.art" class="idea-art" :src="idea.art.uri" mode="aspectFit" />
              <text>{{ idea.name }}</text>
            </view>
          </view>
        </view>

        <!-- 可视化分类图标网格 -->
        <view class="core-block">
          <text class="field-caption required">所属分类</text>
          <view class="cat-select-grid">
            <view
              v-for="cat in categories"
              :key="cat.id"
              class="cat-select-item"
              :class="{ active: form.categoryId === cat.id }"
              @tap="selectCategory(cat.id)"
            >
              <category-icon :icon-key="cat.iconKey" size="sm" />
              <text class="cat-select-label">{{ cat.name }}</text>
            </view>
          </view>
        </view>

        <!-- 数量与快捷单位胶囊 -->
        <view class="core-block">
          <view class="qty-head">
            <text class="field-caption">{{ isEdit ? '当前库存' : '初始数量' }}</text>
            <text v-if="isEdit" class="current-qty num-tabular">{{ detail?.quantity }} {{ form.unit }}</text>
            <quantity-stepper
              v-else
              v-model="initialQuantity"
              :min="0"
              :max="99999"
              :integer="integer"
              :unit="form.unit"
            />
          </view>

          <view class="unit-pills-row">
            <view
              v-for="u in QUICK_UNITS"
              :key="u"
              class="unit-pill"
              :class="{ active: form.unit === u }"
              @tap="selectUnit(u)"
            >
              {{ u }}
            </view>
            <picker mode="selector" :range="COMMON_UNITS" :value="unitIndex" @change="onUnitChange">
              <view class="unit-pill more" :class="{ active: !QUICK_UNITS.includes(form.unit) }">
                {{ QUICK_UNITS.includes(form.unit) ? '更多▾' : `${form.unit}▾` }}
              </view>
            </picker>
          </view>
        </view>

        <!-- 存放位置 + 最近常用位置胶囊 -->
        <view class="core-block last">
          <view class="loc-row">
            <text class="field-caption">存放位置</text>
            <location-picker-inline v-model="form.locationId" />
          </view>
          <view v-if="recentLocations.length > 0" class="recent-locs">
            <text class="recent-label">最近：</text>
            <view
              v-for="loc in recentLocations"
              :key="loc.id"
              class="recent-pill"
              :class="{ active: form.locationId === loc.id }"
              @tap="form.locationId = loc.id"
            >
              {{ loc.name }}
            </view>
          </view>
        </view>
      </view>

      <!-- 折叠面板 1：库存预警与自动补货 -->
      <view class="card collapse-card">
        <view class="collapse-head" @tap="expandStock = !expandStock">
          <view class="collapse-title-wrap">
            <text class="collapse-title">库存预警与自动补货</text>
            <text class="collapse-summary">{{ stockSummary }}</text>
          </view>
          <uni-icons :type="expandStock ? 'up' : 'down'" size="15" color="#9c9488" />
        </view>
        <view v-if="expandStock" class="collapse-body">
          <view class="form-item">
            <text class="form-label">最低安全库存</text>
            <input :cursor-spacing="88" v-model="minQty" class="form-input num-tabular" type="digit" placeholder="0" placeholder-class="form-placeholder" />
          </view>
          <view class="form-item">
            <text class="form-label">理想目标库存</text>
            <input :cursor-spacing="88" v-model="targetQty" class="form-input num-tabular" type="digit" placeholder="0" placeholder-class="form-placeholder" />
          </view>
          <view class="form-item">
            <text class="form-label required">单次默认使用量</text>
            <input :cursor-spacing="88" v-model="defaultQty" class="form-input num-tabular" type="digit" placeholder="1" placeholder-class="form-placeholder" />
          </view>
          <view class="form-item">
            <text class="form-label">库存提醒</text>
            <switch :checked="form.enableStockAlert" color="#2f7d57" @change="onSwitch('enableStockAlert', $event)" />
          </view>
          <view class="form-item">
            <text class="form-label">跌破安全线自动加待买</text>
            <switch :checked="form.enableAutoRestock" color="#2f7d57" @change="onSwitch('enableAutoRestock', $event)" />
          </view>
        </view>
      </view>

      <!-- 折叠面板 2：保质期与开封有效期（PAO） -->
      <view class="card collapse-card">
        <view class="collapse-head" @tap="expandExpiry = !expandExpiry">
          <view class="collapse-title-wrap">
            <text class="collapse-title">保质期与开封提醒</text>
            <text class="collapse-summary">{{ expirySummary }}</text>
          </view>
          <uni-icons :type="expandExpiry ? 'up' : 'down'" size="15" color="#9c9488" />
        </view>
        <view v-if="expandExpiry" class="collapse-body">
          <view class="form-item">
            <text class="form-label">开启临期提醒</text>
            <switch :checked="form.enableExpiryAlert" color="#2f7d57" @change="onSwitch('enableExpiryAlert', $event)" />
          </view>

          <view class="preset-section">
            <text class="preset-caption">快捷推算保质期（按生产日或今天起算）</text>
            <view class="preset-pills">
              <view
                v-for="p in SHELF_LIFE_PRESETS"
                :key="p.days"
                class="preset-pill"
                :class="{ active: Number(shelfDays) === p.days }"
                @tap="applyShelfPreset(p.days)"
              >
                {{ p.label }}
              </view>
            </view>
          </view>

          <view class="form-item">
            <text class="form-label">生产日期</text>
            <date-field v-model="form.productionDate" />
          </view>
          <view class="form-item">
            <text class="form-label">保质期天数</text>
            <input :cursor-spacing="88"
              v-model="shelfDays"
              class="form-input num-tabular"
              type="number"
              placeholder="选填"
              placeholder-class="form-placeholder"
              @blur="syncExpiry"
            />
          </view>
          <view class="form-item">
            <text class="form-label">包装到期日</text>
            <date-field v-model="form.expiryDate" />
          </view>

          <view class="pao-divider" />
          <view class="preset-section">
            <text class="preset-caption">开封保质期（PAO · 如鲜奶、酱料、护肤品）</text>
            <view class="preset-pills">
              <view
                v-for="p in PAO_SHELF_PRESETS"
                :key="p.days"
                class="preset-pill terra"
                :class="{ active: Number(openedShelfDays) === p.days }"
                @tap="applyPaoPreset(p.days)"
              >
                开封{{ p.label }}内
              </view>
            </view>
          </view>
          <view class="form-item">
            <text class="form-label">开封日期</text>
            <date-field v-model="form.openedDate" />
          </view>
          <view class="form-item">
            <text class="form-label">开封后有效天数</text>
            <input :cursor-spacing="88"
              v-model="openedShelfDays"
              class="form-input num-tabular"
              type="number"
              placeholder="如：30"
              placeholder-class="form-placeholder"
            />
          </view>
        </view>
      </view>

      <!-- 折叠面板 3：定期换新、品牌规格与购买信息 -->
      <view class="card collapse-card">
        <view class="collapse-head" @tap="expandMore = !expandMore">
          <view class="collapse-title-wrap">
            <text class="collapse-title">定期换新与补充信息</text>
            <text class="collapse-summary">{{ moreSummary }}</text>
          </view>
          <uni-icons :type="expandMore ? 'up' : 'down'" size="15" color="#9c9488" />
        </view>
        <view v-if="expandMore" class="collapse-body">
          <view class="form-item">
            <text class="form-label">耗材定期更换提醒</text>
            <switch :checked="form.enableReplaceAlert" color="#2f7d57" @change="onSwitch('enableReplaceAlert', $event)" />
          </view>
          <template v-if="form.enableReplaceAlert">
            <view class="preset-section">
              <text class="preset-caption">适用牙刷头、净水滤芯、毛巾、猫砂整换等</text>
              <view class="preset-pills">
                <view
                  v-for="p in REPLACE_CYCLE_PRESETS"
                  :key="p.days"
                  class="preset-pill"
                  :class="{ active: Number(replaceCycleDays) === p.days }"
                  @tap="applyReplacePreset(p.days)"
                >
                  {{ p.label }}
                </view>
              </view>
            </view>
            <view class="form-item">
              <text class="form-label required">更换周期（天）</text>
              <input :cursor-spacing="88" v-model="replaceCycleDays" class="form-input num-tabular" type="number" placeholder="如：90" placeholder-class="form-placeholder" />
            </view>
            <view class="form-item">
              <text class="form-label">上次换新日</text>
              <date-field v-model="form.lastReplacedDate" />
            </view>
          </template>

          <view class="form-item">
            <text class="form-label">品牌</text>
            <input :cursor-spacing="88" v-model="form.brand" class="form-input" placeholder="选填" placeholder-class="form-placeholder" maxlength="64" />
          </view>
          <view class="form-item">
            <text class="form-label">规格</text>
            <input :cursor-spacing="88" v-model="form.specification" class="form-input" placeholder="例如：500ml/瓶" placeholder-class="form-placeholder" maxlength="64" />
          </view>
          <view class="form-item">
            <text class="form-label">购买日期</text>
            <date-field v-model="form.purchaseDate" />
          </view>
          <view class="form-item">
            <text class="form-label">购买总价 (¥)</text>
            <input :cursor-spacing="88" v-model="price" class="form-input num-tabular" type="digit" placeholder="选填" placeholder-class="form-placeholder" />
          </view>
          <view class="note-row">
            <text class="form-label">备注</text>
            <textarea :cursor-spacing="88" v-model="form.note" class="note-input" placeholder="选填备注" placeholder-class="form-placeholder" maxlength="255" />
          </view>
        </view>
      </view>

      <!-- 吸底提交栏 -->
      <view class="bottom-submit-bar">
        <view
          v-if="!isEdit"
          class="btn btn-secondary continue-btn"
          :class="{ disabled: submitting }"
          @tap="onSubmit(true)"
        >
          保存并继续记
        </view>
        <view
          class="btn btn-primary save-btn"
          :class="{ disabled: submitting }"
          @tap="onSubmit(false)"
        >
          {{ submitting ? '保存中…' : isEdit ? '保存修改' : '创建物品' }}
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.edit-page {
  padding-top: 20rpx;
  padding-bottom: calc(180rpx + env(safe-area-inset-bottom));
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

.core-card {
  padding: 28rpx;
}

.name-block-full {
  padding-bottom: 24rpx;
  border-bottom: 1px solid $line;
}

.field-caption {
  font-size: 24rpx;
  font-weight: 600;
  color: $ink2;
}

.field-caption.required::after {
  content: '*';
  color: $red;
  margin-left: 4rpx;
}

.hero-name-input {
  margin-top: 12rpx;
  font-size: 34rpx;
  font-weight: 600;
  color: $ink;
  height: 60rpx;
}

.core-block {
  padding: 24rpx 0;
  border-bottom: 1px solid $line;
}

.core-block.last {
  padding-bottom: 4rpx;
  border-bottom: none;
}

.cat-select-grid {
  display: flex;
  flex-wrap: wrap;
  margin-top: 16rpx;
  margin-left: -8rpx;
  margin-right: -8rpx;
}

.cat-select-item {
  width: 16.666%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12rpx 4rpx;
  border-radius: 20rpx;
  box-sizing: border-box;
  border: 1.5px solid transparent;
}

.cat-select-item.active {
  background: $green-l;
  border-color: $green;
}

.cat-select-label {
  margin-top: 8rpx;
  font-size: 21rpx;
  color: $ink2;
  max-width: 96rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.cat-select-item.active .cat-select-label {
  color: $green-d;
  font-weight: 600;
}

.qty-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.current-qty {
  font-size: 30rpx;
  font-weight: 700;
  color: $ink;
}

.unit-pills-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 18rpx;
}

.unit-pill {
  height: 56rpx;
  line-height: 56rpx;
  padding: 0 22rpx;
  border-radius: $radius-pill;
  background: $surface-subtle;
  font-size: 24rpx;
  color: $ink2;
  border: 1px solid transparent;
}

.unit-pill.active {
  background: $green-l;
  border-color: $green;
  color: $green-d;
  font-weight: 600;
}

.unit-pill.more {
  color: $ink2;
}

.loc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.recent-locs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 14rpx;
}

.recent-label {
  font-size: 22rpx;
  color: $ink3;
}

.recent-pill {
  padding: 6rpx 18rpx;
  border-radius: $radius-pill;
  background: $surface-subtle;
  font-size: 22rpx;
  color: $ink2;
}

.recent-pill.active {
  background: $green-l;
  color: $green-d;
  font-weight: 600;
}

.collapse-card {
  padding: 24rpx 28rpx;
}

.collapse-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.collapse-title-wrap {
  flex: 1;
  min-width: 0;
  margin-right: 16rpx;
}

.collapse-title {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
}

.collapse-summary {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink3;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.collapse-body {
  margin-top: 16rpx;
  padding-top: 12rpx;
  border-top: 1px solid $line;
}

.preset-section {
  padding: 14rpx 0 8rpx;
}

.preset-caption {
  display: block;
  font-size: 22rpx;
  color: $ink3;
  margin-bottom: 12rpx;
}

.preset-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.preset-pill {
  height: 54rpx;
  line-height: 54rpx;
  padding: 0 20rpx;
  border-radius: $radius-pill;
  background: $surface-subtle;
  font-size: 22rpx;
  color: $ink2;
  border: 1px solid transparent;
}

.preset-pill.active {
  background: $green-l;
  border-color: $green;
  color: $green-d;
  font-weight: 600;
}

.preset-pill.terra.active {
  background: $terra-l;
  border-color: $terra;
  color: $terra;
}

.pao-divider {
  height: 1px;
  background: $line;
  margin: 12rpx 0;
}

.note-row {
  padding: 20rpx 0 4rpx;
}

.note-input {
  width: 100%;
  height: 130rpx;
  background: $surface-subtle;
  border-radius: 20rpx;
  padding: 18rpx 20rpx;
  margin-top: 12rpx;
  font-size: 26rpx;
  box-sizing: border-box;
}

.bottom-submit-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  gap: 16rpx;
  padding: 18rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  background: $card;
  box-shadow: 0 -4rpx 20rpx rgba(51, 43, 32, 0.06);
  z-index: 30;
}

.continue-btn {
  flex: 1;
  height: 88rpx;
  font-size: 26rpx;
}

.save-btn {
  flex: 1.3;
  height: 88rpx;
}
.name-ideas { flex-wrap: wrap; }
.name-ideas .name-idea { flex: 0 0 calc(20% - 8rpx); overflow-wrap: anywhere; }
</style>
