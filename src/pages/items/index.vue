<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app'
import { listItems } from '@/api/item'
import type { Category, ItemSort, ItemSummary } from '@/types/item'
import type { FlatLocation } from '@/types/location'
import { ITEM_SORT_OPTIONS, ITEM_STATUS_OPTIONS } from '@/utils/constants'
import { loadFlatLocations } from '@/utils/locationTree'
import { useCatalogStore } from '@/stores/catalog'
import { useUserStore } from '@/stores/user'
import { ensureLogin } from '@/utils/authGuard'
import { usePagination } from '@/composables/usePagination'
import FilterChips from '@/components/FilterChips.vue'
import ItemCard from '@/components/ItemCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'
import GuestGuide from '@/components/GuestGuide.vue'

const catalog = useCatalogStore()
const user = useUserStore()
const keyword = ref('')
const status = ref<'' | 'LOW' | 'OUT'>('')
const categoryId = ref(0)
const locationId = ref(0)
const includeArchived = ref(false)
const sort = ref<ItemSort>('recent')
const categories = ref<Category[]>([])
const locations = ref<FlatLocation[]>([])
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

const categoryOptions = computed(() => [
  { id: 0, label: '全部分类' },
  ...categories.value.map((item) => ({ id: item.id, label: item.name }))
])

const locationOptions = computed(() => [
  { id: 0, label: '全部位置', chipLabel: '全部位置' },
  ...locations.value.map((item) => ({
    id: item.id,
    label: item.fullPath ? `🏠 › ${item.fullPath}` : item.displayName,
    chipLabel: item.name
  }))
])

const hasFilter = computed(
  () =>
    !!keyword.value.trim() ||
    !!status.value ||
    categoryId.value > 0 ||
    locationId.value > 0 ||
    includeArchived.value
)

async function init(): Promise<void> {
  if (!user.isLoggedIn) {
    return
  }
  try {
    categories.value = await catalog.loadCategories()
  } catch (error) {
    categories.value = []
  }
  if (!locations.value.length) {
    try {
      locations.value = await loadFlatLocations()
    } catch (error) {
      locations.value = []
    }
  }
  const pending = uni.getStorageSync('items_pending_filter') as
    | { status?: '' | 'LOW' | 'OUT'; sort?: ItemSort }
    | ''
  if (pending && typeof pending === 'object') {
    uni.removeStorageSync('items_pending_filter')
    if (pending.status) {
      status.value = pending.status
    }
    if (pending.sort) {
      sort.value = pending.sort
    }
    await pager.refresh()
    return
  }
  if (catalog.consumeItemsDirty()) {
    await pager.refresh()
    return
  }
  if (!pager.inited.value) {
    await pager.refresh()
  }
}

function applyFilter(): void {
  pager.refresh()
}

function onKeywordInput(event: { detail: { value: string } }): void {
  keyword.value = event.detail.value
  if (searchTimer) {
    clearTimeout(searchTimer)
  }
  searchTimer = setTimeout(() => {
    pager.refresh()
  }, 300)
}

function onStatusChange(value: string | number): void {
  status.value = value as '' | 'LOW' | 'OUT'
  applyFilter()
}

function onCategoryChange(event: { detail: { value: string | number } }): void {
  const target = categoryOptions.value[Number(event.detail.value)]
  categoryId.value = target ? target.id : 0
  applyFilter()
}

function onLocationChange(event: { detail: { value: string | number } }): void {
  const target = locationOptions.value[Number(event.detail.value)]
  locationId.value = target ? target.id : 0
  applyFilter()
}

function onSortChange(event: { detail: { value: string | number } }): void {
  const target = ITEM_SORT_OPTIONS[Number(event.detail.value)]
  if (target) {
    sort.value = target.value
    applyFilter()
  }
}

function categoryIndex(): number {
  const index = categoryOptions.value.findIndex((item) => item.id === categoryId.value)
  return index >= 0 ? index : 0
}

function locationIndex(): number {
  const index = locationOptions.value.findIndex((item) => item.id === locationId.value)
  return index >= 0 ? index : 0
}

function sortIndex(): number {
  const index = ITEM_SORT_OPTIONS.findIndex((item) => item.value === sort.value)
  return index >= 0 ? index : 0
}

function toggleArchived(): void {
  includeArchived.value = !includeArchived.value
  applyFilter()
}

function clearFilters(): void {
  keyword.value = ''
  status.value = ''
  categoryId.value = 0
  locationId.value = 0
  includeArchived.value = false
  sort.value = 'recent'
  applyFilter()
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
    <view class="search-box">
      <uni-icons type="search" size="18" color="#9aa9a1" />
      <input
        class="search-input"
        :value="keyword"
        placeholder="搜索物品名称、品牌、规格"
        placeholder-class="form-placeholder"
        @input="onKeywordInput"
      />
    </view>

    <view class="status-row">
      <filter-chips :options="ITEM_STATUS_OPTIONS" :model-value="status" @update:model-value="onStatusChange" />
    </view>

    <view class="filter-row">
      <picker mode="selector" :range="categoryOptions.map((item) => item.label)" :value="categoryIndex()" @change="onCategoryChange">
        <view class="filter-chip" :class="{ active: categoryId > 0 }">{{ categoryOptions[categoryIndex()].label }}</view>
      </picker>
      <picker mode="selector" :range="locationOptions.map((item) => item.label)" :value="locationIndex()" @change="onLocationChange">
        <view class="filter-chip" :class="{ active: locationId > 0 }">{{ locationOptions[locationIndex()].chipLabel }}</view>
      </picker>
      <picker mode="selector" :range="ITEM_SORT_OPTIONS.map((item) => item.label)" :value="sortIndex()" @change="onSortChange">
        <view class="filter-chip">{{ ITEM_SORT_OPTIONS[sortIndex()].label }}</view>
      </picker>
      <view class="filter-chip" :class="{ active: includeArchived }" @tap="toggleArchived">已归档</view>
    </view>

    <view v-if="pager.loading.value && pager.list.value.length === 0" class="loading-tip">加载中…</view>
    <error-state
      v-else-if="pager.error.value && pager.list.value.length === 0"
      :message="pager.error.value"
      @retry="pager.refresh()"
    />
    <empty-state
      v-else-if="pager.inited.value && pager.list.value.length === 0"
      :text="hasFilter ? '没有符合条件的物品，换个条件试试' : '还没有物品，先添加一个吧'"
      :action-text="hasFilter ? '清空筛选' : '添加物品'"
      @action="hasFilter ? clearFilters() : goCreate()"
    />
    <template v-else>
      <view class="list">
        <item-card v-for="item in pager.list.value" :key="item.id" :item="item" @select="goDetail(item.id)" />
      </view>
      <view v-if="pager.loading.value" class="loading-tip">加载中…</view>
      <view v-else-if="!pager.hasMore.value && pager.list.value.length > 0" class="loading-tip">没有更多了</view>
    </template>
    </template>

    <view v-if="user.isLoggedIn" class="fab" @tap="goCreate">
      <uni-icons type="plusempty" size="26" color="#ffffff" />
    </view>
  </view>
</template>

<style scoped lang="scss">
.items-page {
  padding-top: 24rpx;
}

.search-box {
  display: flex;
  align-items: center;
  height: 84rpx;
  background: $card;
  border-radius: $radius-pill;
  padding: 0 28rpx;
  box-shadow: $shadow-card;
}

.search-input {
  flex: 1;
  margin-left: 14rpx;
  font-size: 26rpx;
  color: $ink;
}

.status-row {
  margin-top: 20rpx;
}

.filter-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin: 8rpx 0 16rpx;
}

.filter-chip {
  height: 60rpx;
  line-height: 60rpx;
  padding: 0 22rpx;
  background: $card;
  border-radius: $radius-pill;
  font-size: 22rpx;
  color: $ink2;
  margin-right: 12rpx;
  margin-top: 12rpx;
  max-width: 260rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.filter-chip.active {
  background: $green-l;
  color: $green-d;
  font-weight: 600;
}

.list {
  margin-top: 8rpx;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 24rpx 0 40rpx;
}
</style>
