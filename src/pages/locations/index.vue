<script setup lang="ts">
import { computed, ref } from 'vue'
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import { roomArt } from '@/utils/roomArt'
import { listItems } from '@/api/item'
import type { FlatLocation, LocationType } from '@/types/location'
import { LOCATION_TYPE_TEXT } from '@/utils/constants'
import { loadFlatLocations, summarizeLocations } from '@/utils/locationTree'
import { useCatalogStore } from '@/stores/catalog'
import { useRestockStore } from '@/stores/restock'
import { useUserStore } from '@/stores/user'
import { ensureLogin } from '@/utils/authGuard'
import { errorMessage } from '@/utils/ui'
import FilterChips from '@/components/FilterChips.vue'
import LocationIcon from '@/components/LocationIcon.vue'
import SpaceTemplateSheet from '@/components/sheets/SpaceTemplateSheet.vue'
import EmptyState from '@/components/EmptyState.vue'
import ListSkeleton from '@/components/ListSkeleton.vue'
import ErrorState from '@/components/ErrorState.vue'
import GuestGuide from '@/components/GuestGuide.vue'

const catalog = useCatalogStore()
const restockStore = useRestockStore()
const user = useUserStore()

const type = ref<'' | LocationType>('')
const viewMode = ref<'bento' | 'tree'>('bento')
const allNodes = ref<FlatLocation[]>([])
const lowLocIds = ref<number[]>([])
const outLocIds = ref<number[]>([])
const expandedIds = ref<number[]>([])
const templateVisible = ref(false)
const loading = ref(false)
const error = ref('')
let loadedOnce = false
let loadSequence = 0

const typeOptions: { label: string; value: '' | LocationType }[] = [
  { label: '全部', value: '' },
  { label: '房间', value: 'ROOM' },
  { label: '柜子', value: 'CABINET' },
  { label: '抽屉', value: 'DRAWER' },
  { label: '收纳箱', value: 'BOX' },
  { label: '冰箱', value: 'FRIDGE' }
]

const topRooms = computed(() => allNodes.value.filter((item) => item.parentId === null))

const roomCards = computed(() => topRooms.value.map(room => ({
  ...room,
  art: roomArt(room.name, room.type)
})))

const childrenByParent = computed(() => {
  const map = new Map<number, FlatLocation[]>()
  for (const node of allNodes.value) {
    if (node.parentId !== null) {
      const list = map.get(node.parentId)
      if (list) {
        list.push(node)
      } else {
        map.set(node.parentId, [node])
      }
    }
  }
  return map
})

const summaries = computed(() =>
  summarizeLocations(allNodes.value, lowLocIds.value, outLocIds.value)
)

const visibleTreeNodes = computed(() => {
  const expanded = new Set(expandedIds.value)
  const out: FlatLocation[] = []
  function walk(parentId: number | null): void {
    const list =
      parentId === null ? topRooms.value : childrenByParent.value.get(parentId) || []
    for (const node of list) {
      out.push(node)
      if (expanded.has(node.id)) {
        walk(node.id)
      }
    }
  }
  walk(null)
  return out
})

const filteredList = computed(() => {
  if (!type.value) {
    return allNodes.value
  }
  return allNodes.value.filter((item) => item.type === type.value)
})

function directChildren(parentId: number): FlatLocation[] {
  return childrenByParent.value.get(parentId) || []
}

function subtreeCount(id: number): number {
  return summaries.value.get(id)?.count ?? 0
}

function subtreeAlert(id: number): '' | 'LOW' | 'OUT' {
  return summaries.value.get(id)?.alert || ''
}

function toggleExpand(id: number): void {
  if (expandedIds.value.includes(id)) {
    expandedIds.value = expandedIds.value.filter((v) => v !== id)
  } else {
    expandedIds.value = [...expandedIds.value, id]
  }
}

function switchViewMode(mode: 'bento' | 'tree'): void {
  if (viewMode.value === mode) return
  viewMode.value = mode
}

async function load(force = false): Promise<void> {
  if (!user.isLoggedIn) {
    loading.value = false
    return
  }
  const current = ++loadSequence
  const dirty = catalog.consumeLocationsDirty()
  loading.value = true
  error.value = ''
  try {
    // 库存角标慢时，先展示位置树。
    void Promise.all([
      listItems({ status: 'LOW', page: 1, size: 100 }).catch(() => null),
      listItems({ status: 'OUT', page: 1, size: 100 }).catch(() => null)
    ]).then(([lowRes, outRes]) => {
      if (current !== loadSequence) return
      lowLocIds.value = (lowRes?.list || [])
        .map((i) => i.locationId)
        .filter((id): id is number => typeof id === 'number' && id > 0)
      outLocIds.value = (outRes?.list || [])
        .map((i) => i.locationId)
        .filter((id): id is number => typeof id === 'number' && id > 0)
    })
    const nodes = await loadFlatLocations(force || dirty)
    if (current !== loadSequence) return
    allNodes.value = nodes
    if (!loadedOnce && topRooms.value.length > 0) {
      expandedIds.value = topRooms.value.slice(0, 3).map((r) => r.id)
    }
    loadedOnce = true
  } catch (err) {
    if (current === loadSequence) {
      if (dirty) catalog.markLocationsDirty()
      error.value = errorMessage(err)
    }
  } finally {
    if (current === loadSequence) loading.value = false
  }
}

function onTypeChange(value: string | number): void {
  type.value = value as '' | LocationType
}

function goDetail(id: number): void {
  uni.navigateTo({ url: `/pkg-location/detail/index?id=${id}` })
}

function goCreate(): void {
  if (!ensureLogin()) {
    return
  }
  uni.navigateTo({ url: '/pkg-location/edit/index?mode=create' })
}

function openTemplates(): void {
  if (!ensureLogin()) {
    return
  }
  templateVisible.value = true
}

function goLogin(): void {
  uni.navigateTo({ url: '/pages/login/index?from=guard' })
}

onShow(() => {
  restockStore.syncTabBarBadge()
  if (!user.isLoggedIn) {
    return
  }
  if (catalog.locationsDirty || (!loadedOnce && !loading.value)) {
    load()
  }
})

onPullDownRefresh(async () => {
  if (user.isLoggedIn) {
    await load(true)
  }
  uni.stopPullDownRefresh()
})
</script>

<template>
  <view class="page locations-page">
    <guest-guide
      v-if="!user.isLoggedIn"
      icon="location-filled"
      title="登录后整理你的收纳空间"
      desc="按房间、柜子、收纳箱分层整理，支持打印收纳箱二维码贴纸"
      @login="goLogin"
    />
    <template v-else>
      <view class="type-row">
        <filter-chips compact :options="typeOptions" :model-value="type" @update:model-value="onTypeChange" />
      </view>

      <!-- 视图切换与户型模板快捷栏 -->
      <view v-if="allNodes.length > 0 && !type" class="sub-bar">
        <view class="mode-switch">
          <view
            class="mode-pill"
            :class="{ active: viewMode === 'bento' }"
            @tap="switchViewMode('bento')"
          >
            空间卡片
          </view>
          <view
            class="mode-pill"
            :class="{ active: viewMode === 'tree' }"
            @tap="switchViewMode('tree')"
          >
            层级目录
          </view>
        </view>
        <view class="tpl-trigger" @tap="openTemplates">
          <uni-icons type="plusempty" size="12" color="#226042" />
          <text class="tpl-trigger-text">空间模板</text>
        </view>
      </view>

      <list-skeleton v-if="loading && !loadedOnce" />
      <error-state v-else-if="error && allNodes.length === 0" :message="error" @retry="load(true)" />
      <template v-else-if="filteredList.length === 0">
        <empty-state
          :text="type ? '暂无该类型的收纳位置' : '还没有收纳位置，创建房间或套用户型模板开始吧'"
          action-text="新增位置"
          @action="goCreate"
        />
        <view v-if="!type" class="tpl-empty-card card" @tap="openTemplates">
          <view class="tpl-empty-badge">懒人推荐</view>
          <view class="tpl-empty-copy">
            <text class="tpl-empty-title">从户型模板 10 秒生成房间与柜子</text>
            <text class="tpl-empty-sub">支持租房极简 / 独居公寓 / 二人世界 / 有娃家庭</text>
          </view>
          <uni-icons type="right" size="15" color="#9c9488" />
        </view>
      </template>

      <!-- 模式 1：2 列 Bento 房间空间大卡片 -->
      <view v-else-if="!type && viewMode === 'bento'" class="bento-grid" :class="{ single: roomCards.length === 1 }">
        <view
          v-for="room in roomCards"
          :key="room.id"
          class="bento-room card"
          :style="{ backgroundColor: room.art?.background || '#ffffff' }"
          @tap="goDetail(room.id)"
        >
          <view class="bento-top">
            <text class="bento-name">{{ room.name }}</text>
            <view class="bento-badges">
              <view
                v-if="subtreeAlert(room.id)"
                class="alert-dot"
                :class="subtreeAlert(room.id).toLowerCase()"
              />
              <text class="bento-count num-tabular">{{ subtreeCount(room.id) }} 件</text>
            </view>
          </view>

          <view class="room-scene">
            <image v-if="room.art" class="room-art" :src="room.art.uri" mode="aspectFit" />
            <location-icon v-else :type="room.type" size="lg" />
          </view>
          <text class="bento-meta">
            {{ room.description || `${directChildren(room.id).length} 个子位置` }}
          </text>

          <view v-if="directChildren(room.id).length > 0" class="bento-children">
            <text
              v-for="child in directChildren(room.id).slice(0, 3)"
              :key="child.id"
              class="child-chip"
            >
              {{ child.name }}
            </text>
            <text v-if="directChildren(room.id).length > 3" class="child-chip more num-tabular">
              +{{ directChildren(room.id).length - 3 }}
            </text>
          </view>
          <view v-else class="bento-children">
            <text class="child-chip empty">{{ LOCATION_TYPE_TEXT[room.type] }}</text>
          </view>
        </view>
        <view v-if="roomCards.length % 2" class="add-space" @tap="goCreate">
          <uni-icons type="plusempty" size="20" color="#2f7d57" />
          <text>添加空间</text>
        </view>
      </view>

      <!-- 模式 2：可折叠层级目录树 -->
      <view v-else-if="!type && viewMode === 'tree'" class="card tree-card">
        <view
          v-for="node in visibleTreeNodes"
          :key="node.id"
          class="tree-row"
          :style="{ paddingLeft: `${Math.max(0, node.depth - 1) * 32}rpx` }"
          @tap="goDetail(node.id)"
        >
          <view
            v-if="directChildren(node.id).length > 0"
            class="tree-arrow"
            @tap.stop="toggleExpand(node.id)"
          >
            <uni-icons
              :type="expandedIds.includes(node.id) ? 'down' : 'right'"
              size="13"
              color="#655e54"
            />
          </view>
          <view v-else class="tree-arrow-placeholder" />

          <location-icon :type="node.type" size="sm" />
          <view class="tree-main">
            <view class="tree-name-row">
              <text class="tree-name">{{ node.name }}</text>
              <text class="tree-type">{{ LOCATION_TYPE_TEXT[node.type] }}</text>
              <view
                v-if="subtreeAlert(node.id)"
                class="alert-dot inline"
                :class="subtreeAlert(node.id).toLowerCase()"
              />
            </view>
            <text class="tree-sub num-tabular">
              {{ subtreeCount(node.id) }} 件物品
              <text v-if="node.childCount > 0"> · {{ node.childCount }} 个子位置</text>
            </text>
          </view>
          <uni-icons type="right" size="14" color="#9c9488" />
        </view>
      </view>

      <!-- 模式 3：按容器类型筛选的跨房间列表 -->
      <view v-else class="list">
        <view
          v-for="item in filteredList"
          :key="item.id"
          class="location-card card"
          @tap="goDetail(item.id)"
        >
          <location-icon :type="item.type" size="md" />
          <view class="loc-main">
            <view class="loc-title-row">
              <text class="loc-name">{{ item.name }}</text>
              <text class="loc-type">{{ LOCATION_TYPE_TEXT[item.type] }}</text>
            </view>
            <text class="loc-path">{{ item.fullPath }}</text>
            <text class="loc-sub num-tabular">{{ subtreeCount(item.id) }} 件物品 · {{ item.childCount }} 个子位置</text>
          </view>
          <uni-icons type="right" size="16" color="#9c9488" />
        </view>
      </view>

      <view v-if="filteredList.length && (type || viewMode === 'tree' || roomCards.length % 2 === 0 || roomCards.length > 4)" class="fab" @tap="goCreate">
        <uni-icons type="plusempty" size="26" color="#ffffff" />
      </view>

      <space-template-sheet v-if="templateVisible" v-model:visible="templateVisible" @done="load(true)" />
    </template>
  </view>
</template>

<style scoped lang="scss">
.locations-page {
  padding-top: 20rpx;
  padding-bottom: 160rpx;
}

.type-row {
  margin-bottom: 16rpx;
}

.sub-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}

.mode-switch {
  display: inline-flex;
  background: $card;
  border: $border-card;
  border-radius: $radius-pill;
  padding: 4rpx;
}

.mode-pill {
  height: 52rpx;
  line-height: 52rpx;
  padding: 0 22rpx;
  border-radius: $radius-pill;
  font-size: 22rpx;
  color: $ink2;
}

.mode-pill.active {
  background: $surface-subtle;
  color: $ink;
  font-weight: 600;
}

.tpl-trigger {
  display: inline-flex;
  align-items: center;
  height: 56rpx;
  padding: 0 20rpx;
  border-radius: $radius-pill;
  background: $green-l;
}

.tpl-trigger-text {
  margin-left: 6rpx;
  font-size: 22rpx;
  font-weight: 600;
  color: $green-d;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 60rpx 0;
}

.tpl-empty-card {
  margin-top: 24rpx;
  display: flex;
  align-items: center;
  background: linear-gradient(135deg, $surface-subtle 0%, $card 70%);
}

.tpl-empty-badge {
  font-size: 20rpx;
  font-weight: 700;
  color: $terra;
  background: $terra-l;
  padding: 6rpx 14rpx;
  border-radius: 12rpx;
  flex-shrink: 0;
}

.tpl-empty-copy {
  flex: 1;
  min-width: 0;
  margin: 0 16rpx;
}

.tpl-empty-title {
  display: block;
  font-size: 27rpx;
  font-weight: 600;
  color: $ink;
}

.tpl-empty-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink2;
}

.bento-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20rpx;
}

.single { grid-template-columns: minmax(0, 1fr); }
.single .bento-room {
  position: relative;
  justify-content: center;
  padding: 34rpx 316rpx 34rpx 32rpx;
  min-height: 184rpx;
}
.single .room-scene {
  position: absolute;
  width: 268rpx;
  height: 184rpx;
  top: 50%;
  right: 24rpx;
  margin: 0;
  transform: translateY(-50%);
}
.single .bento-top { align-items: center; }
.single .bento-name { font-size: 36rpx; }
.single .bento-meta { margin-top: 16rpx; }
.add-space {
  border: 2rpx dashed #a4bea9;
  background: #f1f6ee;
  border-radius: $radius-card;
  display: flex;
  gap: 12rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 106rpx;
  color: $green-d;
  font-weight: 600;
}
.single .add-space { flex-direction: row; }
.add-space:active { background: $green-l; }

.bento-room {
  margin-top: 0 !important;
  padding: 24rpx;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.room-scene {
  height: 148rpx;
  margin: 14rpx 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.room-art { width: 100%; height: 100%; }

.bento-room:active {
  opacity: 0.88;
}

.bento-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.bento-badges {
  flex-shrink: 0;
  margin-left: 6rpx;
  display: inline-flex;
  align-items: center;
  gap: 10rpx;
}

.alert-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: $amber;
  flex-shrink: 0;
}

.alert-dot.out {
  background: $red;
}

.alert-dot.inline {
  margin-left: 10rpx;
}

.bento-count {
  font-size: 22rpx;
  font-weight: 600;
  color: $green-d;
  background: rgba(255,255,255,.72);
  padding: 4rpx 12rpx;
  border-radius: $radius-pill;
}

.bento-name {
  min-width: 0;
  font-size: 30rpx;
  font-weight: 700;
  color: $ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.bento-meta {
  font-size: 23rpx;
  color: $ink2;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.bento-children {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 18rpx;
}

.child-chip {
  font-size: 20rpx;
  color: $ink2;
  background: rgba(255,255,255,.7);
  padding: 4rpx 12rpx;
  border-radius: 10rpx;
  max-width: 140rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.child-chip.more {
  color: $green-d;
  background: $green-l;
  font-weight: 600;
}

.child-chip.empty {
  color: $ink2;
}

.tree-card {
  padding: 10rpx 24rpx;
}

.tree-row {
  display: flex;
  align-items: center;
  padding: 18rpx 0;
  border-bottom: 1px solid $line;
}

.tree-row:last-child {
  border-bottom: none;
}

.tree-arrow {
  width: 44rpx;
  height: 56rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tree-arrow-placeholder {
  width: 44rpx;
  flex-shrink: 0;
}

.tree-main {
  flex: 1;
  min-width: 0;
  margin: 0 16rpx;
}

.tree-name-row {
  display: flex;
  align-items: center;
}

.tree-name {
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
  max-width: 300rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tree-type {
  margin-left: 10rpx;
  font-size: 19rpx;
  color: $blue;
  background: $blue-l;
  border-radius: 8rpx;
  padding: 2rpx 10rpx;
  flex-shrink: 0;
}

.tree-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink3;
}

.list {
  margin-top: 8rpx;
}

.location-card {
  display: flex;
  align-items: center;
  margin-bottom: 18rpx;
}

.loc-main {
  flex: 1;
  min-width: 0;
  margin: 0 20rpx;
}

.loc-title-row {
  display: flex;
  align-items: center;
}

.loc-name {
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
  max-width: 300rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.loc-type {
  margin-left: 12rpx;
  font-size: 20rpx;
  color: $blue;
  background: $blue-l;
  border-radius: 8rpx;
  padding: 2rpx 10rpx;
}

.loc-path {
  display: block;
  margin-top: 6rpx;
  font-size: 23rpx;
  color: $green-d;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.loc-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink3;
}
</style>
