<script setup lang="ts">
import { computed, ref } from 'vue'
import { onPullDownRefresh, onShareAppMessage, onShow } from '@dcloudio/uni-app'
import { listItems } from '@/api/item'
import { cancelRestock, listRestock, stockRestock } from '@/api/restock'
import type { Category, ItemSummary } from '@/types/item'
import type { PurchaseResult, RestockStatus, RestockView } from '@/types/restock'
import type { FlatLocation } from '@/types/location'
import { formatMoney } from '@/utils/format'
import { useCatalogStore } from '@/stores/catalog'
import { useRestockStore } from '@/stores/restock'
import { useUserStore } from '@/stores/user'
import { ensureLogin } from '@/utils/authGuard'
import { loadFlatLocations, locationNameMap } from '@/utils/locationTree'
import { idempotencyKey } from '@/utils/idempotency'
import { confirm, errorMessage, toast, toastError } from '@/utils/ui'
import FilterChips from '@/components/FilterChips.vue'
import CategoryIcon from '@/components/CategoryIcon.vue'
import RestockCard from '@/components/RestockCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'
import GuestGuide from '@/components/GuestGuide.vue'
import RestockAddSheet from '@/components/sheets/RestockAddSheet.vue'
import PurchaseSheet from '@/components/sheets/PurchaseSheet.vue'
import RestockPosterSheet from '@/components/sheets/RestockPosterSheet.vue'

interface RestockGroup {
  key: string
  title: string
  iconKey: string
  items: RestockView[]
}

const catalog = useCatalogStore()
const restockStore = useRestockStore()
const user = useUserStore()

const tab = ref<RestockStatus>('PENDING')
const list = ref<RestockView[]>([])
const categories = ref<Category[]>([])
const itemCategoryMap = ref<Record<number, number>>({})
const locations = ref<FlatLocation[]>([])
const loading = ref(false)
const error = ref('')
const selectedIds = ref<number[]>([])
const addVisible = ref(false)
const editVisible = ref(false)
const posterVisible = ref(false)
const purchasing = ref(false)
const editingRecord = ref<RestockView | null>(null)
let loadedOnce = false
let loadSequence = 0

const tabOptions: { label: string; value: RestockStatus }[] = [
  { label: '待购买', value: 'PENDING' },
  { label: '已购买', value: 'PURCHASED' },
  { label: '已取消', value: 'CANCELED' }
]

const names = computed(() => locationNameMap(locations.value))

const selectedRecords = computed(() =>
  list.value.filter((record) => selectedIds.value.includes(record.id))
)

const allSelected = computed(
  () => list.value.length > 0 && selectedIds.value.length === list.value.length
)

const selectedEstimatedTotal = computed(() => {
  let sum = 0
  let hasPrice = false
  for (const r of selectedRecords.value) {
    if (r.purchasePrice !== null && Number.isFinite(Number(r.purchasePrice))) {
      sum += Number(r.purchasePrice)
      hasPrice = true
    }
  }
  return hasPrice ? formatMoney(sum) : ''
})

const groupedPending = computed<RestockGroup[]>(() => {
  if (tab.value !== 'PENDING') {
    return []
  }
  const catById = new Map<number, Category>()
  for (const cat of categories.value) {
    catById.set(cat.id, cat)
  }
  const buckets = new Map<string, RestockGroup>()
  for (const record of list.value) {
    const catId = record.itemId ? itemCategoryMap.value[record.itemId] : undefined
    const cat = catId ? catById.get(catId) : undefined
    const key = cat ? `cat_${cat.id}` : 'manual_temp'
    const existing = buckets.get(key)
    if (existing) {
      existing.items.push(record)
    } else {
      buckets.set(key, {
        key,
        title: cat ? cat.name : '临时添置',
        iconKey: cat ? cat.iconKey : 'daily',
        items: [record]
      })
    }
  }
  return Array.from(buckets.values())
})

async function loadItemCategories(): Promise<void> {
  try {
    categories.value = await catalog.loadCategories()
    const res = await listItems({ includeArchived: true, page: 1, size: 100 })
    const map: Record<number, number> = {}
    res.list.forEach((it: ItemSummary) => {
      map[it.id] = it.categoryId
    })
    itemCategoryMap.value = map
  } catch {
    // 分类映射加载失败时自动退回默认分组，不阻塞主列表
  }
}

async function load(): Promise<void> {
  const sequence = ++loadSequence
  if (!user.isLoggedIn) {
    loading.value = false
    return
  }
  loading.value = true
  error.value = ''
  try {
    const records = await listRestock(tab.value)
    if (sequence !== loadSequence) return
    list.value = records
    if (tab.value === 'PENDING') {
      restockStore.pendingCount = list.value.length
      restockStore.syncTabBarBadge()
      selectedIds.value = selectedIds.value.filter((id) => list.value.some((r) => r.id === id))
    }
    loadedOnce = true
    if (!locations.value.length) {
      loadFlatLocations().then((res) => {
        locations.value = res
      }).catch(() => undefined)
    }
    if (tab.value === 'PENDING' && (!categories.value.length || Object.keys(itemCategoryMap.value).length === 0)) {
      loadItemCategories()
    }
  } catch (err) {
    if (sequence === loadSequence) error.value = errorMessage(err)
  } finally {
    if (sequence === loadSequence) loading.value = false
  }
}

function onTabChange(value: string | number): void {
  if (tab.value === value) return
  list.value = []
  loadedOnce = false
  tab.value = value as RestockStatus
  selectedIds.value = []
  load()
}

function toggleSelect(id: number): void {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter((item) => item !== id)
  } else {
    selectedIds.value = selectedIds.value.concat(id)
  }
}

function toggleSelectAll(): void {
  if (allSelected.value) {
    selectedIds.value = []
  } else {
    selectedIds.value = list.value.map((r) => r.id)
  }
}

function openEdit(id: number): void {
  const record = list.value.find((item) => item.id === id)
  if (!record) {
    return
  }
  editingRecord.value = record
  editVisible.value = true
}

async function onCancel(id: number): Promise<void> {
  const record = list.value.find((item) => item.id === id)
  if (!record) {
    return
  }
  const ok = await confirm(`确定移除「${record.name}」的待购项吗？`, '移除待购')
  if (!ok) {
    return
  }
  try {
    await cancelRestock(record.id)
    toast('已移除', 'success')
    restockStore.refreshPendingCount()
    load()
  } catch (err) {
    toastError(err, '操作失败')
  }
}

async function onStock(id: number): Promise<void> {
  const record = list.value.find((item) => item.id === id)
  if (!record) {
    return
  }
  const ok = await confirm(`确认将「${record.name}」入库？`, '补入库')
  if (!ok) {
    return
  }
  try {
    await stockRestock(record.id, idempotencyKey())
    toast('已入库', 'success')
    catalog.markItemsDirty()
    catalog.markLocationsDirty()
    restockStore.refreshPendingCount()
    load()
  } catch (err) {
    toastError(err, '入库失败')
  }
}

function onAdded(): void {
  loadItemCategories()
  restockStore.refreshPendingCount()
  load()
}

function onPurchased(result: PurchaseResult): void {
  restockStore.refreshPendingCount()
  if (result.success.length > 0) {
    catalog.markItemsDirty()
    catalog.markLocationsDirty()
    selectedIds.value = selectedIds.value.filter(
      (id) => !result.success.some((item) => item.id === id)
    )
  }
  load()
}

function openPurchase(): void {
  if (selectedIds.value.length === 0) {
    toast('请先勾选已买到的物品')
    return
  }
  purchasing.value = true
}

function openAdd(): void {
  if (!ensureLogin()) {
    return
  }
  addVisible.value = true
}

function goLogin(): void {
  uni.navigateTo({ url: '/pages/login/index?from=guard' })
}

onShareAppMessage(() => {
  const fam = user.family?.name || '我的家'
  if (tab.value === 'PENDING' && list.value.length > 0) {
    const preview = list.value
      .slice(0, 3)
      .map((r) => r.name)
      .join('、')
    const suffix = list.value.length > 3 ? '等' : ''
    return {
      title: `【${fam}】待采购 ${list.value.length} 项：${preview}${suffix}`,
      path: '/pages/restock/index'
    }
  }
  return {
    title: `【${fam}】家庭补货清单 · 物有所家`,
    path: '/pages/restock/index'
  }
})

onShow(() => {
  restockStore.syncTabBarBadge()
  if (!user.isLoggedIn) {
    return
  }
  load()
})

onPullDownRefresh(async () => {
  if (user.isLoggedIn) {
    await load()
  }
  uni.stopPullDownRefresh()
})
</script>

<template>
  <view class="page restock-page">
    <guest-guide
      v-if="!user.isLoggedIn"
      icon="cart-filled"
      title="登录后管理补货清单"
      desc="快用完的物品自动进待买，超市采购勾选后一键入库"
      @login="goLogin"
    />
    <template v-else>
      <view class="top-bar">
        <view class="tabs-wrap">
          <filter-chips :options="tabOptions" :model-value="tab" @update:model-value="onTabChange" />
        </view>
        <view
          v-if="tab === 'PENDING' && list.length > 0"
          class="share-pill"
          @tap="posterVisible = true"
        >
          <uni-icons type="paperplane-filled" size="14" color="#c8663e" />
          <text class="share-pill-text">发微信群</text>
        </view>
      </view>

      <!-- 待购买顶部全选进度栏 -->
      <view v-if="tab === 'PENDING' && list.length > 0" class="checklist-bar">
        <text class="checklist-summary num-tabular">
          待买共 {{ list.length }} 项 · 去超市按货架顺手勾选
        </text>
        <text class="select-all-link" @tap="toggleSelectAll">
          {{ allSelected ? '取消全选' : '全选' }}
        </text>
      </view>

      <view v-if="loading && !loadedOnce" class="loading-tip">加载中…</view>
      <error-state v-else-if="error && list.length === 0" :message="error" @retry="load" />
      <empty-state
        v-else-if="!loading && list.length === 0"
        :text="tab === 'PENDING' ? '暂无待买项，家里库存很充实' : tab === 'PURCHASED' ? '还没有采购记录' : '没有已取消的补货项'"
        :action-text="tab === 'PENDING' ? '手动加一项' : ''"
        @action="openAdd"
      />

      <!-- 待购买：按分类分组的沉浸式超市清单 -->
      <view v-else-if="tab === 'PENDING'" class="grouped-list">
        <view v-for="group in groupedPending" :key="group.key" class="cat-group">
          <view class="cat-group-head">
            <category-icon :icon-key="group.iconKey" size="xs" />
            <text class="cat-group-title">{{ group.title }}</text>
            <text class="cat-group-count num-tabular">{{ group.items.length }}</text>
          </view>
          <restock-card
            v-for="record in group.items"
            :key="record.id"
            :record="record"
            selectable
            :selected="selectedIds.includes(record.id)"
            pending
            :location-name="record.locationId ? names[record.locationId] || '' : ''"
            @toggle="toggleSelect(record.id)"
            @edit="openEdit(record.id)"
            @cancel="onCancel(record.id)"
          />
        </view>
      </view>

      <!-- 已购买 / 已取消列表 -->
      <view v-else class="list">
        <restock-card
          v-for="record in list"
          :key="record.id"
          :record="record"
          :selectable="false"
          :pending="false"
          :location-name="record.locationId ? names[record.locationId] || '' : ''"
          @stock="onStock(record.id)"
        />
      </view>

      <!-- 吸底结算栏 -->
      <view v-if="tab === 'PENDING'" class="purchase-bar" :class="{ visible: selectedIds.length > 0 }">
        <view class="purchase-summary">
          <text class="purchase-count num-tabular">已勾选 {{ selectedIds.length }} / {{ list.length }} 项</text>
          <text v-if="selectedEstimatedTotal" class="purchase-est num-tabular">参考小计 ¥{{ selectedEstimatedTotal }}</text>
        </view>
        <view class="btn btn-primary purchase-btn num-tabular" @tap="openPurchase">
          买好了，去入库 ({{ selectedIds.length }})
        </view>
      </view>

      <view v-if="tab === 'PENDING'" class="fab" :class="{ lifted: selectedIds.length > 0 }" @tap="openAdd">
        <uni-icons type="plusempty" size="26" color="#ffffff" />
      </view>

      <restock-add-sheet v-model:visible="addVisible" @done="onAdded" />
      <restock-add-sheet v-model:visible="editVisible" :record="editingRecord" @done="onAdded" />
      <purchase-sheet v-model:visible="purchasing" :records="selectedRecords" @done="onPurchased" />
      <restock-poster-sheet
        v-if="posterVisible"
        v-model:visible="posterVisible"
        :family-name="user.family?.name || '我的家'"
        :items="list"
      />
    </template>
  </view>
</template>

<style scoped lang="scss">
.restock-page {
  padding-top: 20rpx;
  padding-bottom: 200rpx;
}

.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14rpx;
}

.tabs-wrap {
  flex: 1;
  min-width: 0;
}

.share-pill {
  display: inline-flex;
  align-items: center;
  height: 60rpx;
  padding: 0 22rpx;
  margin-left: 12rpx;
  border-radius: $radius-pill;
  background: $terra-l;
  flex-shrink: 0;
}

.share-pill-text {
  margin-left: 8rpx;
  font-size: 23rpx;
  font-weight: 600;
  color: $terra;
}

.checklist-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8rpx 4rpx 16rpx;
}

.checklist-summary {
  font-size: 23rpx;
  color: $ink3;
}

.select-all-link {
  font-size: 24rpx;
  font-weight: 600;
  color: $green-d;
  padding: 4rpx 8rpx;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 60rpx 0;
}

.grouped-list {
  margin-top: 4rpx;
}

.cat-group {
  margin-bottom: 20rpx;
}

.cat-group-head {
  display: flex;
  align-items: center;
  padding: 8rpx 4rpx 14rpx;
}

.cat-group-title {
  margin-left: 12rpx;
  font-size: 26rpx;
  font-weight: 600;
  color: $ink;
}

.cat-group-count {
  margin-left: 10rpx;
  font-size: 21rpx;
  color: $ink3;
  background: $surface-subtle;
  padding: 2rpx 12rpx;
  border-radius: $radius-pill;
}

.list {
  margin-top: 8rpx;
}

.purchase-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  background: $card;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  display: none;
  align-items: center;
  box-shadow: 0 -4rpx 20rpx rgba(51, 43, 32, 0.07);
  z-index: 30;
}

.purchase-bar.visible {
  display: flex;
}

.purchase-summary {
  flex: 1;
  min-width: 0;
}

.purchase-count {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: $ink;
}

.purchase-est {
  display: block;
  margin-top: 2rpx;
  font-size: 22rpx;
  color: $terra;
}

.purchase-btn {
  width: 360rpx;
  height: 86rpx;
  font-size: 27rpx;
  flex-shrink: 0;
}

.fab.lifted {
  bottom: calc(150rpx + env(safe-area-inset-bottom));
}
</style>
