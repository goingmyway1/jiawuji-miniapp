<script setup lang="ts">
import { useFamilySharing } from '@/composables/useFamilySharing'
const sharing = useFamilySharing()
import { computed, ref, watch } from 'vue'
import { onPullDownRefresh, onShareAppMessage, onShow } from '@dcloudio/uni-app'
import { getDataRevision } from '@/utils/request'
import { listItems } from '@/api/item'
import { cancelRestock, listRestock, stockRestock } from '@/api/restock'
import type { Category } from '@/types/item'
import type { PurchaseResult, RestockStatus, RestockView } from '@/types/restock'
import type { FlatLocation } from '@/types/location'
import { formatMoney } from '@/utils/format'
import { useCatalogStore } from '@/stores/catalog'
import { useRestockStore } from '@/stores/restock'
import { useUserStore } from '@/stores/user'
import { ensureLogin } from '@/utils/authGuard'
import { loadFlatLocations, locationNameMap } from '@/utils/locationTree'
import { idempotencyKey } from '@/utils/idempotency'
import { ApiError } from '@/utils/request'
import { confirm, errorMessage, successToast, toast, toastError } from '@/utils/ui'
import FilterChips from '@/components/FilterChips.vue'
import CategoryIcon from '@/components/CategoryIcon.vue'
import RestockCard from '@/components/RestockCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import ListSkeleton from '@/components/ListSkeleton.vue'
import ErrorState from '@/components/ErrorState.vue'
import GuestGuide from '@/components/GuestGuide.vue'
import RestockAddSheet from '@/components/sheets/RestockAddSheet.vue'
import PurchaseSheet from '@/components/sheets/PurchaseSheet.vue'
// #ifdef FAMILY_SHARING
import RestockPosterSheet from '@/components/sheets/RestockPosterSheet.vue'

// #endif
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

const selectedSet = computed(() => new Set(selectedIds.value))
const selectedRecords = computed(() =>
  list.value.filter((record) => selectedSet.value.has(record.id))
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
    const cat = record.categoryId && record.categoryName
      ? { id: record.categoryId, name: record.categoryName, iconKey: record.categoryIconKey || 'daily' }
      : record.categoryId === undefined && catId ? catById.get(catId) : undefined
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

let mappedAt = 0
let mappedRevision = -1
let mappedIds = new Set<number>()

async function loadItemCategories(sequence: number): Promise<void> {
  const ids = list.value.filter(record => record.categoryId === undefined).map(record => record.itemId).filter((id): id is number => id !== null)
  if (!ids.length) return
  const revision = getDataRevision()
  if (mappedRevision === revision && Date.now() - mappedAt < 60000 &&
      ids.every(id => mappedIds.has(id))) return
  try {
    const remaining = new Set(ids)
    const map: Record<number, number> = {}
    const [groups] = await Promise.all([
      catalog.loadCategories(),
      (async () => {
        let count = 0
        for (let page = 1; remaining.size; page++) {
          const res = await listItems({ includeArchived: true, page, size: 100 })
          if (sequence !== loadSequence) return
          for (const item of res.list) {
            if (remaining.delete(item.id)) map[item.id] = item.categoryId
          }
          count += res.list.length
          if (!res.list.length || count >= res.total) break
        }
      })()
    ])
    if (sequence !== loadSequence) return
    categories.value = groups
    mappedIds = new Set(ids)
    mappedRevision = revision
    mappedAt = Date.now()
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
    const countRead = tab.value === 'PENDING' ? restockStore.beginCountRead() : 0
    const records = await listRestock(tab.value)
    if (sequence !== loadSequence) return
    list.value = records
    if (tab.value === 'PENDING') {
      restockStore.applyCount(countRead, list.value.length)
      const available = new Set(records.map(record => record.id))
      selectedIds.value = selectedIds.value.filter(id => available.has(id))
    }
    loadedOnce = true
    if (records.some(record => record.locationId)) {
      loadFlatLocations().then((res) => {
        if (sequence === loadSequence) locations.value = res
      }).catch(() => undefined)
    }
    if (tab.value === 'PENDING') void loadItemCategories(sequence)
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
    refreshAfterChange()
  } catch (err) {
    toastError(err, '操作失败')
  }
}

const stockKeys = new Map<number, string>()
const stocking = new Set<number>()

async function onStock(id: number): Promise<void> {
  if (stocking.has(id)) return
  const record = list.value.find((item) => item.id === id)
  if (!record) {
    return
  }
  const ok = await confirm(`确认将「${record.name}」入库？`, '补入库')
  if (!ok) {
    return
  }
  if (stocking.has(id)) return
  stocking.add(id)
  const key = stockKeys.get(id) ?? idempotencyKey()
  try {
    await stockRestock(record.id, key)
    stockKeys.delete(id)
    successToast('已入库')
    catalog.markItemsDirty()
    catalog.markLocationsDirty()
    refreshAfterChange()
  } catch (err) {
    if (err instanceof ApiError && err.code === -1) stockKeys.set(id, key)
    else stockKeys.delete(id)
    toastError(err, '入库失败')
  } finally {
    stocking.delete(id)
  }
}

function refreshAfterChange(): void {
  // 待买页的列表结果已经包含最新角标数量。
  if (tab.value !== 'PENDING') void restockStore.refreshPendingCount()
  void load()
}

function onPurchased(result: PurchaseResult): void {
  if (result.success.length > 0) {
    catalog.markItemsDirty()
    catalog.markLocationsDirty()
    selectedIds.value = selectedIds.value.filter(
      (id) => !result.success.some((item) => item.id === id)
    )
  }
  refreshAfterChange()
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

// #ifdef FAMILY_SHARING
watch(sharing, enabled => {
  if (!enabled) posterVisible.value = false
  // #ifdef MP-WEIXIN
  if (enabled) uni.showShareMenu({ menus: ['shareAppMessage'] })
  else uni.hideShareMenu({})
  // #endif
}, { immediate: true, flush: 'sync' })

onShareAppMessage(() => {
  if (!sharing.value) return { title: '物有所家', path: '/pages/home/index' }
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

// #endif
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
<!-- #ifdef FAMILY_SHARING -->
        <view
          v-if="sharing && tab === 'PENDING' && list.length > 0"
          class="share-pill"
          @tap="posterVisible = true"
        >
          <uni-icons type="paperplane-filled" size="14" color="#c8663e" />
          <text class="share-pill-text">发微信群</text>
        </view>
<!-- #endif -->
      </view>

      <!-- 待购买顶部全选进度栏 -->
      <view v-if="tab === 'PENDING' && list.length > 0" class="checklist-bar">
        <view class="progress-copy">
          <text class="checklist-summary num-tabular">
            {{ allSelected ? '全部选好，可以入库了' : '已选 ' + selectedIds.length + ' / ' + list.length + ' 项' }}
          </text>
          <view class="progress-track">
            <view class="progress-fill" :style="{ width: (selectedIds.length / list.length * 100) + '%' }" />
          </view>
        </view>
        <text class="select-all-link" @tap="toggleSelectAll">
          {{ allSelected ? '取消全选' : '全选' }}
        </text>
        <view class="add-pending" aria-role="button" aria-label="添加待买物品" @tap="openAdd">
          <uni-icons type="plusempty" size="14" color="#fff" />添加
        </view>
      </view>

      <list-skeleton v-if="loading && !loadedOnce" />
      <error-state v-else-if="error && list.length === 0" :message="error" @retry="load" />
      <empty-state
        v-else-if="list.length === 0"
        :scene="tab === 'PENDING' ? 'cart' : tab === 'PURCHASED' ? 'bag' : 'box'"
        :text="tab === 'PENDING' ? '清单空空，想买什么就记下来吧' : tab === 'PURCHASED' ? '还没有采购记录' : '没有已取消的补货项'"
        :action-text="tab === 'PENDING' ? '添加待买物品' : ''"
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
            :selected="selectedSet.has(record.id)"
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

      <restock-add-sheet v-if="addVisible" v-model:visible="addVisible" @done="refreshAfterChange" />
      <restock-add-sheet v-if="editVisible" v-model:visible="editVisible" :record="editingRecord" @done="refreshAfterChange" />
      <purchase-sheet v-if="purchasing" v-model:visible="purchasing" :records="selectedRecords" @done="onPurchased" />
<!-- #ifdef FAMILY_SHARING -->
      <restock-poster-sheet
        v-if="sharing && posterVisible"
        v-model:visible="posterVisible"
        :family-name="user.family?.name || '我的家'"
        :items="list"
      />
<!-- #endif -->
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
  position: sticky;
  top: var(--window-top, 0px);
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14rpx 20rpx;
  margin: 10rpx 0 24rpx;
  background: $green-l;
  border-radius: 28rpx;
}

.progress-copy { flex: 1; margin-right: 14rpx; }
.progress-track {
  margin-top: 12rpx;
  background: $card;
  height: 10rpx;
  border-radius: $radius-pill;
  overflow: hidden;
}
.progress-fill {
  background: $green;
  height: 100%;
  border-radius: $radius-pill;
  transition: width .22s ease;
}
.checklist-summary {
  font-size: 26rpx;
  font-weight: 600;
  color: $green-d;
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
  /* #ifdef H5 */
  bottom: var(--window-bottom, 0px);
  /* #endif */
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

.add-pending {
  display: flex;
  align-items: center;
  margin-left: 18rpx;
  padding: 12rpx 18rpx;
  gap: 6rpx;
  background: $green;
  color: $card;
  border-radius: $radius-pill;
  font-size: 24rpx;
  font-weight: 600;
}
.add-pending:active { opacity: .78; }
</style>
