<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app'
import { listItems, recordUsage } from '@/api/item'
import type { Category, ItemSort, ItemSummary } from '@/types/item'
import type { FlatLocation } from '@/types/location'
import { ITEM_SORT_OPTIONS } from '@/utils/constants'
import { quantityText } from '@/utils/format'
import { createQuickUse, quickUseAmount } from '@/composables/quickUse'
import { loadFlatLocations } from '@/utils/locationTree'
import { hapticLight, toastError } from '@/utils/ui'
import { useCatalogStore } from '@/stores/catalog'
import { useRestockStore } from '@/stores/restock'
import { useUserStore } from '@/stores/user'
import { ensureLogin } from '@/utils/authGuard'
import { usePagination } from '@/composables/usePagination'
import { useUndo } from '@/composables/useUndo'
import ItemCard from '@/components/ItemCard.vue'
import CategoryIcon from '@/components/CategoryIcon.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import UndoBar from '@/components/UndoBar.vue'
import EmptyState from '@/components/EmptyState.vue'
import ListSkeleton from '@/components/ListSkeleton.vue'
import ErrorState from '@/components/ErrorState.vue'
import GuestGuide from '@/components/GuestGuide.vue'

type QuickTab = 'ALL' | 'LOW' | 'OUT' | 'EXPIRY'

const catalog = useCatalogStore()
const restockStore = useRestockStore()
const user = useUserStore()

const grid = ref(uni.getStorageSync('items_view') === 'grid')
function toggleView() {
  grid.value = !grid.value
  uni.setStorageSync('items_view', grid.value ? 'grid' : 'list')
  hapticLight()
}

const keyword = ref('')
const status = ref<'' | 'LOW' | 'OUT'>('')
const categoryId = ref(0)
const locationId = ref(0)
const includeArchived = ref(false)
const sort = ref<ItemSort>('recent')
const categories = ref<Category[]>([])
const locations = ref<FlatLocation[]>([])
const filterDrawerVisible = ref(false)
const quickUse = createQuickUse()

let searchTimer: ReturnType<typeof setTimeout> | null = null

const pager = usePagination<ItemSummary>(
  (page, size) =>
    listItems({
      keyword: keyword.value.trim() || undefined,
      status: status.value || undefined,
      categoryId: categoryId.value || undefined,
      locationId: locationId.value || undefined,
      includeArchived: includeArchived.value,
      sort: sort.value,
      page,
      size
    }),
  20
)

const { state: undoState, show: showUndo, undo } = useUndo(() => {
  restockStore.refreshPendingCount()
  pager.refresh()
})

const quickTabs: { key: QuickTab; label: string }[] = [
  { key: 'ALL', label: '全部' },
  { key: 'LOW', label: '偏低' },
  { key: 'OUT', label: '缺货' },
  { key: 'EXPIRY', label: '临期优先' }
]

const activeQuickTab = computed<QuickTab>(() => {
  if (status.value === 'LOW') {
    return 'LOW'
  }
  if (status.value === 'OUT') {
    return 'OUT'
  }
  if (sort.value === 'expiry') {
    return 'EXPIRY'
  }
  return 'ALL'
})

const locationOptions = computed(() => [
  { id: 0, label: '全部位置', chipLabel: '全部位置' },
  ...locations.value.map((item) => ({
    id: item.id,
    label: item.fullPath ? `🏠 › ${item.fullPath}` : item.displayName,
    chipLabel: item.name
  }))
])

const drawerFilterCount = computed(() => {
  let count = 0
  if (categoryId.value > 0) count += 1
  if (locationId.value > 0) count += 1
  if (includeArchived.value) count += 1
  if (sort.value !== 'recent' && sort.value !== 'expiry') count += 1
  return count
})

const activeFilterTags = computed(() => {
  const tags: string[] = []
  if (categoryId.value > 0) {
    const cat = categories.value.find((c) => c.id === categoryId.value)
    if (cat) tags.push(cat.name)
  }
  if (locationId.value > 0) {
    const loc = locations.value.find((l) => l.id === locationId.value)
    if (loc) tags.push(loc.name)
  }
  if (includeArchived.value) {
    tags.push('含归档')
  }
  return tags
})

const hasFilter = computed(
  () =>
    !!keyword.value.trim() ||
    !!status.value ||
    categoryId.value > 0 ||
    locationId.value > 0 ||
    includeArchived.value ||
    sort.value === 'expiry'
)

async function init(): Promise<void> {
  restockStore.syncTabBarBadge()
  if (!user.isLoggedIn) {
    return
  }
  const dirty = catalog.consumeItemsDirty()
  const pending = uni.getStorageSync('items_pending_filter') as
    | { keyword?: string; status?: '' | 'LOW' | 'OUT'; sort?: ItemSort }
    | ''
  if (pending && typeof pending === 'object') {
    uni.removeStorageSync('items_pending_filter')
    keyword.value = pending.keyword ? String(pending.keyword) : ''
    status.value = pending.status || ''
    sort.value = pending.sort || 'recent'
  }
  // 列表先发请求，分类并行补全图标。位置仅在筛选时需要。
  const listing = pending || dirty || (!pager.inited.value && !pager.loading.value)
    ? pager.refresh() : undefined
  void catalog.loadCategories().then(value => { categories.value = value })
    .catch(() => { categories.value = [] })
  if (locationId.value || filterDrawerVisible.value) void loadFilterLocations()
  await listing
}

const loadingLocations = ref(false)
async function loadFilterLocations(): Promise<void> {
  if (loadingLocations.value) return
  loadingLocations.value = true
  try {
    locations.value = await loadFlatLocations()
  } catch (err) {
    locations.value = []
    if (filterDrawerVisible.value) toastError(err, '位置加载失败')
  } finally {
    loadingLocations.value = false
  }
}

function openFilters(): void {
  filterDrawerVisible.value = true
  void loadFilterLocations()
}

function selectQuickTab(tab: QuickTab): void {
  if (tab === 'ALL') {
    status.value = ''
    if (sort.value === 'expiry') {
      sort.value = 'recent'
    }
  } else if (tab === 'LOW') {
    status.value = 'LOW'
  } else if (tab === 'OUT') {
    status.value = 'OUT'
  } else {
    status.value = ''
    sort.value = 'expiry'
  }
  pager.refresh()
}

function onKeywordInput(event: { detail: { value: string } }): void {
  keyword.value = event.detail.value
  if (searchTimer) {
    clearTimeout(searchTimer)
  }
  searchTimer = setTimeout(() => {
    pager.refresh()
  }, 280)
}

function clearKeyword(): void {
  keyword.value = ''
  pager.refresh()
}

function locationIndex(): number {
  const index = locationOptions.value.findIndex((item) => item.id === locationId.value)
  return index >= 0 ? index : 0
}

function onLocationChange(event: { detail: { value: string | number } }): void {
  const target = locationOptions.value[Number(event.detail.value)]
  locationId.value = target ? target.id : 0
}

function selectCategory(id: number): void {
  categoryId.value = categoryId.value === id ? 0 : id
}

function selectSort(value: ItemSort): void {
  sort.value = value
}

function applyDrawer(): void {
  filterDrawerVisible.value = false
  pager.refresh()
}

function clearFilters(): void {
  keyword.value = ''
  status.value = ''
  categoryId.value = 0
  locationId.value = 0
  includeArchived.value = false
  sort.value = 'recent'
  filterDrawerVisible.value = false
  pager.refresh()
}

async function onQuickUse(item: ItemSummary): Promise<void> {
  const step = quickUseAmount(item)
  if (step <= 0) {
    return
  }
  hapticLight()
  try {
    const result = await quickUse(item.id, step, recordUsage)
    if (!result) return
    const target = pager.list.value.find((entry) => entry.id === item.id)
    if (target) {
      target.quantity = result.quantity
      target.stockState = result.stockState
    }
    restockStore.refreshPendingCount()
    showUndo({
      itemId: result.itemId,
      logId: result.logId,
      undoRemainingMs: result.undoRemainingMs,
      message: `已用 ${quantityText(step, item.unit)} · 剩 ${quantityText(result.quantity, result.unit)}「${item.name}」`
    })
  } catch (err) {
    toastError(err, '记录使用失败')
  }
}

function goDetail(id: number): void {
  uni.navigateTo({ url: `/pkg-item/detail/index?id=${id}` })
}

function goCreate(): void {
  if (!ensureLogin()) {
    return
  }
  uni.navigateTo({ url: '/pkg-item/edit/index?mode=create' })
}

function goLogin(): void {
  uni.navigateTo({ url: '/pages/login/index?from=guard' })
}

onShow(init)

onReachBottom(() => {
  pager.loadMore()
})

onPullDownRefresh(async () => {
  if (user.isLoggedIn) {
    await pager.refresh()
  }
  uni.stopPullDownRefresh()
})

onUnmounted(() => {
  if (searchTimer) {
    clearTimeout(searchTimer)
  }
})
</script>

<template>
  <view class="page items-page">
    <guest-guide
      v-if="!user.isLoggedIn"
      icon="list"
      title="登录后管理你的物品"
      desc="记录位置、数量与保质期，库存不足自动提醒"
      @login="goLogin"
    />
    <template v-else>
      <view class="search-row">
        <view class="search-box">
          <uni-icons type="search" size="18" color="#9c9488" />
          <input
            class="search-input"
            :value="keyword"
            placeholder="搜索物品、品牌、规格"
            placeholder-class="form-placeholder"
            @input="onKeywordInput"
          />
          <view v-if="keyword" class="search-clear" @tap="clearKeyword">
            <uni-icons type="clear" size="16" color="#9c9488" />
          </view>
          <view class="switch-view" aria-role="button" :aria-label="grid ? '切换列表' : '切换图鉴'" @tap="toggleView">
            <uni-icons v-if="grid" type="list" size="19" color="#226042" />
            <view v-else class="grid-icon"><view v-for="n in 4" :key="n" class="tile" /></view>
            <text>{{ grid ? '列表' : '图鉴' }}</text>
          </view>
        </view>
        <view v-if="pager.list.value.length || hasFilter" class="create-item" aria-role="button" aria-label="添加物品" @tap="goCreate">
          <uni-icons type="plusempty" size="22" color="#fff" />
        </view>
      </view>

      <!-- 单行紧凑筛选工具栏 -->
      <view class="toolbar">
        <scroll-view scroll-x class="quick-tabs" :show-scrollbar="false">
          <view class="quick-tabs-inner">
            <view
              v-for="tab in quickTabs"
              :key="tab.key"
              class="q-chip"
              :class="{ active: activeQuickTab === tab.key }"
              @tap="selectQuickTab(tab.key)"
            >
              {{ tab.label }}
            </view>
          </view>
        </scroll-view>

        <view
          class="drawer-trigger"
          :class="{ active: drawerFilterCount > 0 }"
          @tap="openFilters"
        >
          <uni-icons type="settings" size="15" :color="drawerFilterCount > 0 ? '#226042' : '#655e54'" />
          <text class="trigger-label">筛选</text>
          <text v-if="drawerFilterCount > 0" class="trigger-badge num-tabular">{{ drawerFilterCount }}</text>
        </view>
      </view>

      <!-- 已选筛选摘要条 -->
      <view v-if="activeFilterTags.length > 0" class="active-tags-bar">
        <text v-for="(tag, idx) in activeFilterTags" :key="idx" class="active-tag">{{ tag }}</text>
        <text class="reset-link" @tap="clearFilters">清空</text>
      </view>

      <list-skeleton v-if="pager.loading.value && pager.list.value.length === 0" />
      <error-state
        v-else-if="pager.error.value && pager.list.value.length === 0"
        :message="pager.error.value"
        @retry="pager.refresh()"
      />
      <empty-state
        v-else-if="pager.inited.value && pager.list.value.length === 0"
        :scene="hasFilter ? 'search' : 'box'"
        :text="hasFilter ? '没有符合条件的物品，换个筛选条件试试' : '还没有物品，随手记下第一件吧'"
        :action-text="hasFilter ? '清空筛选' : '添加物品'"
        @action="hasFilter ? clearFilters() : goCreate()"
      />
      <template v-else>
        <view class="list" :class="{ gallery: grid }">
          <item-card
            v-for="item in pager.list.value"
            :key="item.id"
            :item="item"
            :grid="grid"
            quick-use
            @select="goDetail(item.id)"
            @quick-use="onQuickUse"
          />
        </view>
        <view v-if="pager.loading.value" class="loading-tip">加载中…</view>
        <view v-else-if="!pager.hasMore.value && pager.list.value.length > 0" class="loading-tip">共 {{ pager.list.value.length }} 件物品</view>
      </template>
    </template>

    <!-- 筛选与排序抽屉 -->
    <bottom-sheet v-if="filterDrawerVisible" v-model:visible="filterDrawerVisible" title="筛选与排序">
      <view class="drawer-body">
        <text class="drawer-sec-title">按分类</text>
        <view class="cat-grid">
          <view
            class="cat-cell"
            :class="{ active: categoryId === 0 }"
            @tap="categoryId = 0"
          >
            <text class="cat-all-text">全部</text>
          </view>
          <view
            v-for="cat in categories"
            :key="cat.id"
            class="cat-cell"
            :class="{ active: categoryId === cat.id }"
            @tap="selectCategory(cat.id)"
          >
            <category-icon :icon-key="cat.iconKey" size="xs" />
            <text class="cat-cell-name">{{ cat.name }}</text>
          </view>
        </view>

        <text class="drawer-sec-title">存放位置</text>
        <picker
          mode="selector"
          :range="locationOptions.map((item) => item.label)"
          :disabled="loadingLocations"
          :value="locationIndex()"
          @change="onLocationChange"
        >
          <view class="loc-select-box">
            <text class="loc-select-text">{{ loadingLocations ? '加载位置…' : locationOptions[locationIndex()]?.label || '全部位置' }}</text>
            <uni-icons type="down" size="14" color="#9c9488" />
          </view>
        </picker>

        <text class="drawer-sec-title">排序方式</text>
        <view class="sort-pills">
          <view
            v-for="opt in ITEM_SORT_OPTIONS"
            :key="opt.value"
            class="sort-pill"
            :class="{ active: sort === opt.value }"
            @tap="selectSort(opt.value)"
          >
            {{ opt.label }}
          </view>
        </view>

        <view class="archive-row">
          <text class="archive-label">包含已归档物品</text>
          <switch
            :checked="includeArchived"
            color="#2f7d57"
            @change="includeArchived = $event.detail.value"
          />
        </view>
      </view>
      <template #footer>
        <view class="drawer-actions">
          <view class="btn btn-subtle drawer-reset" @tap="clearFilters">重置</view>
          <view class="btn btn-primary drawer-confirm" @tap="applyDrawer">查看结果</view>
        </view>
      </template>
    </bottom-sheet>

    <undo-bar :log-id="undoState.logId" :duration-ms="undoState.durationMs" :visible="undoState.visible" :message="undoState.message" @undo="undo" />
  </view>
</template>

<style scoped lang="scss">
.items-page {
  padding-bottom: 120rpx;
}

.search-row {
  position: sticky;
  top: var(--window-top, 0px);
  z-index: 10;
  display: flex;
  align-items: center;
  padding: 20rpx 0 12rpx;
  background: $bg;
}
.create-item {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 84rpx;
  height: 84rpx;
  margin-left: 14rpx;
  border-radius: 50%;
  background: $green;
  box-shadow: $shadow-card;
}
.create-item:active { transform: scale(.94); }
.search-box {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  height: 84rpx;
  background: $card;
  border: $border-card;
  border-radius: $radius-pill;
  padding: 0 24rpx;
  box-shadow: $shadow-card;
}

.search-input {
  min-width: 0;
  flex: 1;
  margin-left: 14rpx;
  font-size: 26rpx;
  color: $ink;
}

.search-clear {
  padding: 10rpx;
}

.toolbar {
  display: flex;
  align-items: center;
  margin-top: 6rpx;
  margin-bottom: 14rpx;
}

.quick-tabs {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
}

.quick-tabs-inner {
  display: inline-flex;
  align-items: center;
}

.q-chip {
  height: 60rpx;
  line-height: 60rpx;
  padding: 0 24rpx;
  margin-right: 12rpx;
  border-radius: $radius-pill;
  background: $card;
  border: $border-card;
  font-size: 23rpx;
  color: $ink2;
  flex-shrink: 0;
}

.q-chip.active {
  background: $green;
  border-color: $green;
  color: $card;
  font-weight: 600;
}

.drawer-trigger {
  display: inline-flex;
  align-items: center;
  height: 60rpx;
  padding: 0 22rpx;
  margin-left: 12rpx;
  border-radius: $radius-pill;
  background: $card;
  border: $border-card;
  flex-shrink: 0;
}

.drawer-trigger.active {
  background: $green-l;
  border-color: $green;
}

.trigger-label {
  margin-left: 6rpx;
  font-size: 23rpx;
  color: $ink2;
}

.drawer-trigger.active .trigger-label {
  color: $green-d;
  font-weight: 600;
}

.trigger-badge {
  margin-left: 6rpx;
  min-width: 28rpx;
  height: 28rpx;
  line-height: 28rpx;
  padding: 0 6rpx;
  border-radius: 14rpx;
  background: $green;
  color: $card;
  font-size: 18rpx;
  text-align: center;
}

.active-tags-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-bottom: 14rpx;
}

.active-tag {
  font-size: 21rpx;
  padding: 4rpx 16rpx;
  border-radius: $radius-pill;
  background: $surface-subtle;
  color: $ink2;
}

.reset-link {
  font-size: 22rpx;
  color: $green-d;
  margin-left: 8rpx;
}

.switch-view {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  padding-left: 22rpx;
  height: 64rpx;
  font-size: 24rpx;
  color: $green-d;
  position: relative;
}
.switch-view::before {
  content: '';
  position: absolute;
  left: 0;
  height: 32rpx;
  border-left: 1px solid $line;
}
.grid-icon {
  display: grid;
  grid-template-columns: repeat(2, 13rpx);
  gap: 4rpx;
}
.tile { height: 13rpx; border-radius: 4rpx; background: $green; }
.gallery {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20rpx;
}
.list {
  margin-top: 6rpx;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 28rpx 0 40rpx;
}

.drawer-body {
  padding-bottom: 16rpx;
}

.drawer-sec-title {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: $ink;
  margin: 22rpx 0 14rpx;
}

.cat-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.cat-cell {
  display: inline-flex;
  align-items: center;
  height: 64rpx;
  padding: 0 20rpx;
  border-radius: 18rpx;
  background: $surface-subtle;
  border: 1.5px solid transparent;
}

.cat-cell.active {
  background: $green-l;
  border-color: $green;
}

.cat-all-text {
  font-size: 24rpx;
  color: $ink2;
}

.cat-cell.active .cat-all-text,
.cat-cell.active .cat-cell-name {
  color: $green-d;
  font-weight: 600;
}

.cat-cell-name {
  margin-left: 10rpx;
  font-size: 24rpx;
  color: $ink;
}

.loc-select-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 80rpx;
  padding: 0 24rpx;
  border-radius: $radius-md;
  background: $surface-subtle;
}

.loc-select-text {
  font-size: 26rpx;
  color: $ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sort-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.sort-pill {
  height: 64rpx;
  line-height: 64rpx;
  padding: 0 24rpx;
  border-radius: $radius-pill;
  background: $surface-subtle;
  font-size: 24rpx;
  color: $ink2;
  border: 1.5px solid transparent;
}

.sort-pill.active {
  background: $green-l;
  border-color: $green;
  color: $green-d;
  font-weight: 600;
}

.archive-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 28rpx;
  padding-top: 20rpx;
  border-top: 1px solid $line;
}

.archive-label {
  font-size: 26rpx;
  color: $ink;
}

.drawer-actions {
  display: flex;
  gap: 16rpx;
}

.drawer-reset {
  flex: 1;
}

.drawer-confirm {
  flex: 2;
}
</style>
