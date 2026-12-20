<script setup lang="ts">
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { listItems } from '@/api/item'
import { listActivities } from '@/api/activity'
import { getUnreadCount } from '@/api/notification'
import { useUserStore } from '@/stores/user'
import { useCatalogStore } from '@/stores/catalog'
import { useRestockStore } from '@/stores/restock'
import { loadFlatLocations } from '@/utils/locationTree'
import { daysUntil, formatRelative, quantityText } from '@/utils/format'
import { ACTIVITY_ACTION_TEXT, ACTIVITY_GROUP_TEXT, familyIcon } from '@/utils/constants'
import { features } from '@/utils/features'
import { errorMessage, getWindowMetrics } from '@/utils/ui'
import { ensureLogin } from '@/utils/authGuard'
import { useUndo } from '@/composables/useUndo'
import type { CommandResult, ItemSummary } from '@/types/item'
import type { ActivityItem } from '@/types/activity'
import ErrorState from '@/components/ErrorState.vue'
import UseSheet from '@/components/sheets/UseSheet.vue'
import InboundSheet from '@/components/sheets/InboundSheet.vue'
import RestockAddSheet from '@/components/sheets/RestockAddSheet.vue'
import UndoBar from '@/components/UndoBar.vue'
import GuestHome from '@/components/GuestHome.vue'

const user = useUserStore()
const catalog = useCatalogStore()
const restockStore = useRestockStore()
const { state: undoState, show: showUndo, undo } = useUndo(refresh)

const systemInfo = getWindowMetrics()
const statusBarHeight = systemInfo.statusBarHeight
const loading = ref(true)

interface MenuRect {
  width?: number
  height?: number
  top?: number
  left?: number
}

// 小程序端右上角有胶囊按钮，导航栏需避让，否则通知按钮会被遮挡
const menuRect: MenuRect = uni.getMenuButtonBoundingClientRect?.() || {}
const hasMenuButton = (menuRect.width || 0) > 0 && (menuRect.left || 0) > 0
const navPaddingRight = hasMenuButton ? `${systemInfo.windowWidth - (menuRect.left as number) + 8}px` : ''
const navInnerPaddingTop = hasMenuButton ? `${Math.max((menuRect.top || 0) - statusBarHeight, 0)}px` : ''
const bellMarginTop = hasMenuButton
  ? `${Math.max(((menuRect.height || 0) - (72 * systemInfo.windowWidth) / 750) / 2, 0)}px`
  : ''
const pageError = ref('')
const itemTotal = ref(0)
const categoryCount = ref(0)
const locationCount = ref(0)
const locationLimited = ref(false)
const lowCount = ref(0)
const outCount = ref(0)
const alertNames = ref<string[]>([])
const expiringCount = ref(0)
const expiringNames = ref<string[]>([])
const useVisible = ref(false)
const inboundVisible = ref(false)
const restockVisible = ref(false)
const unreadCount = ref(0)
const activities = ref<ActivityItem[]>([])
const alertTotal = computed(() => lowCount.value + outCount.value)
const greeting = computed(() =>
  user.isLoggedIn ? `你好，${user.user?.nickname || '朋友'}` : '你好，朋友'
)
let refreshing = false

async function loadExpiring(): Promise<{ count: number; names: string[] }> {
  const items: ItemSummary[] = []
  let page = 1
  let total = 0
  do {
    const result = await listItems({ sort: 'expiry', page, size: 100 })
    total = result.total
    items.push(...result.list)
    page += 1
  } while (items.length < total && page <= 3)
  const expiring = items
    .filter((item) => {
      const days = daysUntil(item.expiryDate)
      return days !== null && days <= 30
    })
    .sort((a, b) => (daysUntil(a.expiryDate) || 0) - (daysUntil(b.expiryDate) || 0))
  return { count: expiring.length, names: expiring.slice(0, 2).map((item) => item.name) }
}

async function refresh(): Promise<void> {
  if (refreshing) {
    return
  }
  refreshing = true
  loading.value = true
  pageError.value = ''
  try {
    if (!user.isLoggedIn) {
      itemTotal.value = 0
      categoryCount.value = 0
      locationCount.value = 0
      locationLimited.value = false
      lowCount.value = 0
      outCount.value = 0
      expiringCount.value = 0
      alertNames.value = []
      expiringNames.value = []
      unreadCount.value = 0
      activities.value = []
      return
    }
    user.loadProfile().catch(() => undefined)
    const family = await user.loadFamily()
    if (!family) {
      uni.reLaunch({ url: '/pages/family-setup/index' })
      return
    }
    const results = await Promise.allSettled([
      listItems({ page: 1, size: 1 }),
      catalog.loadCategories(),
      loadFlatLocations(),
      listItems({ status: 'LOW', page: 1, size: 1 }),
      listItems({ status: 'OUT', page: 1, size: 1 }),
      listItems({ sort: 'low', page: 1, size: 2 }),
      loadExpiring(),
      getUnreadCount(),
      listActivities({ page: 1, size: 5 })
    ])

    const totalResult = results[0]
    if (totalResult.status === 'fulfilled') {
      itemTotal.value = totalResult.value.total
    }
    const categoryResult = results[1]
    if (categoryResult.status === 'fulfilled') {
      categoryCount.value = categoryResult.value.length
    }
    const locationResult = results[2]
    if (locationResult.status === 'fulfilled') {
      locationCount.value = locationResult.value.length
      locationLimited.value = locationResult.value.length >= 200
    }
    const lowResult = results[3]
    const outResult = results[4]
    lowCount.value = lowResult.status === 'fulfilled' ? lowResult.value.total : 0
    outCount.value = outResult.status === 'fulfilled' ? outResult.value.total : 0
    const namesResult = results[5]
    alertNames.value = namesResult.status === 'fulfilled' ? namesResult.value.list.map((item) => item.name) : []
    const expiringResult = results[6]
    if (expiringResult.status === 'fulfilled') {
      expiringCount.value = expiringResult.value.count
      expiringNames.value = expiringResult.value.names
    }
    const unreadResult = results[7]
    unreadCount.value = unreadResult.status === 'fulfilled' ? unreadResult.value : 0
    const activityResult = results[8]
    activities.value = activityResult.status === 'fulfilled' ? activityResult.value.list : []
    restockStore.refreshPendingCount()
  } catch (error) {
    pageError.value = errorMessage(error)
  } finally {
    loading.value = false
    refreshing = false
  }
}

function goFamily(): void {
  uni.switchTab({ url: '/pages/family/index' })
}

function goLogin(): void {
  uni.navigateTo({ url: '/pages/login/index?from=guard' })
}

function goMessage(): void {
  if (!ensureLogin()) {
    return
  }
  uni.navigateTo({ url: '/pkg-message/index/index' })
}

function goHistory(): void {
  if (!ensureLogin()) {
    return
  }
  uni.navigateTo({ url: '/pkg-family/history/index' })
}

function activityTitle(row: ActivityItem): string {
  const action = ACTIVITY_ACTION_TEXT[row.action] || row.action
  const target = row.targetName || ACTIVITY_GROUP_TEXT[row.group] || '家庭'
  return `${action} · ${target}`
}

function openActivity(row: ActivityItem): void {
  if (row.itemId) {
    uni.navigateTo({ url: `/pkg-item/detail/index?id=${row.itemId}` })
    return
  }
  goHistory()
}

function goCreateItem(): void {
  if (!ensureLogin()) {
    return
  }
  uni.navigateTo({ url: '/pkg-item/edit/index?mode=create' })
}

function goCreateLocation(): void {
  if (!ensureLogin()) {
    return
  }
  uni.navigateTo({ url: '/pkg-location/edit/index?mode=create' })
}

function openUse(): void {
  if (!ensureLogin()) {
    return
  }
  useVisible.value = true
}

function openInbound(): void {
  if (!ensureLogin()) {
    return
  }
  inboundVisible.value = true
}

function openRestock(): void {
  if (!ensureLogin()) {
    return
  }
  restockVisible.value = true
}

function goItemsWithStatus(status: 'LOW' | 'OUT'): void {
  uni.setStorageSync('items_pending_filter', { status })
  uni.switchTab({ url: '/pages/items/index' })
}

function goExpiringItems(): void {
  uni.setStorageSync('items_pending_filter', { sort: 'expiry' })
  uni.switchTab({ url: '/pages/items/index' })
}

function onUseDone(result: CommandResult): void {
  catalog.markItemsDirty()
  restockStore.refreshPendingCount()
  showUndo({
    itemId: result.itemId,
    logId: result.logId,
    message: `已记录使用 · 剩 ${quantityText(result.quantity, result.unit)}`
  })
  refresh()
}

function onInboundDone(): void {
  catalog.markItemsDirty()
  restockStore.refreshPendingCount()
  refresh()
}

function onRestockDone(): void {
  restockStore.refreshPendingCount()
  refresh()
}

onShow(refresh)
</script>

<template>
  <view class="home">
    <view class="bg-hero">
      <image class="bg-hero-img" src="/static/bg/home-bg.jpg" mode="widthFix" />
      <view class="bg-hero-fade" />
    </view>
    <view class="nav" :style="{ paddingTop: `${statusBarHeight}px`, paddingRight: navPaddingRight }">
      <view class="nav-inner" :style="{ paddingTop: navInnerPaddingTop }">
        <view class="brand-block">
          <view class="brand-text">
            <text class="brand">{{ greeting }}</text>
            <text class="slogan">家里有什么，一查便知</text>
          </view>
        </view>
        <view v-if="user.isLoggedIn" class="bell" :class="{ capsule: hasMenuButton }" :style="{ marginTop: bellMarginTop }" @tap="goMessage">
          <uni-icons type="notification-filled" size="22" color="#218357" />
          <view v-if="unreadCount > 0" class="bell-badge">{{ unreadCount > 99 ? '99+' : unreadCount }}</view>
        </view>
      </view>
      <view v-if="user.isLoggedIn" class="family-chip" @tap="goFamily">
        <uni-icons :type="familyIcon(user.family?.iconKey || 'house')" size="16" color="#218357" />
        <text class="family-name">{{ user.family?.name || '我的家' }}</text>
      </view>
    </view>

    <view class="page">
      <view v-if="loading" class="card skeleton-card">
        <view class="skeleton-line wide" />
        <view class="skeleton-line" />
        <view class="skeleton-line short" />
      </view>
      <error-state v-else-if="pageError" :message="pageError" @retry="refresh" />
      <template v-else>
        <guest-home v-if="!user.isLoggedIn" @login="goLogin" />
        <template v-else>
        <view class="overview card">
          <view class="stat">
            <text class="stat-num">{{ itemTotal }}</text>
            <text class="stat-label">物品种类</text>
          </view>
          <view class="stat">
            <text class="stat-num">{{ categoryCount }}</text>
            <text class="stat-label">分类</text>
          </view>
          <view class="stat">
            <text class="stat-num">{{ locationLimited ? `${locationCount}+` : locationCount }}</text>
            <text class="stat-label">位置</text>
          </view>
        </view>

        <view class="alert-grid">
          <view
            class="alert-card card"
            :class="{ clickable: alertTotal > 0 }"
            @tap="alertTotal > 0 && goItemsWithStatus(outCount > 0 ? 'OUT' : 'LOW')"
          >
            <view class="alert-head">
              <view class="alert-icon warn">
                <uni-icons type="sound" size="18" color="#c9762a" />
              </view>
              <text class="alert-title">库存预警</text>
              <uni-icons v-if="alertTotal > 0" type="right" size="14" color="#9aa9a1" />
            </view>
            <view class="alert-body">
              <text class="alert-count" :class="{ zero: alertTotal === 0 }">{{ alertTotal }}</text>
              <text class="alert-unit">项</text>
            </view>
            <text class="alert-names" :class="{ calm: alertTotal === 0 }">
              {{ alertTotal > 0 ? (alertNames.join('、') || '查看需要补充的物品') : '库存充足，状态良好' }}
            </text>
          </view>
          <view
            class="alert-card card"
            :class="{ clickable: expiringCount > 0 }"
            @tap="expiringCount > 0 && goExpiringItems()"
          >
            <view class="alert-head">
              <view class="alert-icon info">
                <uni-icons type="calendar" size="18" color="#8b6cef" />
              </view>
              <text class="alert-title">临期提醒</text>
              <uni-icons v-if="expiringCount > 0" type="right" size="14" color="#9aa9a1" />
            </view>
            <view class="alert-body">
              <text class="alert-count purple" :class="{ zero: expiringCount === 0 }">{{ expiringCount }}</text>
              <text class="alert-unit">项</text>
            </view>
            <text class="alert-names" :class="{ calm: expiringCount === 0 }">
              {{ expiringCount > 0 ? (expiringNames.join('、') || '查看即将过期的物品') : '30 天内没有到期物品' }}
            </text>
          </view>
        </view>

        <text class="section-title">快捷操作</text>
        <view class="quick-grid card">
          <view class="quick-item" @tap="goCreateItem">
            <view class="quick-icon add"><uni-icons type="plus-filled" size="22" color="#218357" /></view>
            <text class="quick-text">添加物品</text>
          </view>
          <view class="quick-item" @tap="openUse">
            <view class="quick-icon use"><uni-icons type="minus-filled" size="22" color="#c9762a" /></view>
            <text class="quick-text">记录使用</text>
          </view>
          <view class="quick-item" @tap="openInbound">
            <view class="quick-icon inbound"><uni-icons type="download" size="22" color="#5b8ff9" /></view>
            <text class="quick-text">入库</text>
          </view>
          <view class="quick-item" @tap="openRestock">
            <view class="quick-icon restock"><uni-icons type="cart-filled" size="22" color="#8b6cef" /></view>
            <text class="quick-text">加补货</text>
          </view>
        </view>

        <view v-if="itemTotal === 0" class="onboard card">
          <view class="onboard-head">
            <view class="onboard-icon">
              <uni-icons type="home-filled" size="22" color="#218357" />
            </view>
            <text class="onboard-title">开始整理你的家</text>
          </view>
          <text class="onboard-desc">添加第一件物品，或先建好房间与收纳位置，库存预警、临期提醒和补货都会自动生效。</text>
          <view class="onboard-actions">
            <view class="btn btn-primary onboard-btn" @tap="goCreateItem">添加第一件物品</view>
            <view class="btn btn-secondary onboard-btn" @tap="goCreateLocation">创建位置</view>
          </view>
        </view>

        <view v-if="features.homeActivity" class="card activity">
          <view class="activity-head">
            <text class="section-title-inner">最近动态</text>
            <text class="activity-all" @tap="goHistory">查看全部</text>
          </view>
          <view
            v-for="row in activities"
            :key="`${row.source}-${row.id}`"
            class="activity-row"
            @tap="openActivity(row)"
          >
            <text class="activity-title">{{ activityTitle(row) }}</text>
            <text class="activity-time">{{ formatRelative(row.createdAt) }}</text>
          </view>
          <text v-if="activities.length === 0" class="activity-empty">还没有操作记录</text>
        </view>
        </template>
      </template>
    </view>

    <use-sheet v-model:visible="useVisible" :default-amount="1" @done="onUseDone" />
    <inbound-sheet v-model:visible="inboundVisible" @done="onInboundDone" />
    <restock-add-sheet v-model:visible="restockVisible" @done="onRestockDone" />
    <undo-bar :visible="undoState.visible" :message="undoState.message" @undo="undo" />
  </view>
</template>

<style scoped lang="scss">
.home {
  position: relative;
  min-height: 100vh;
  background: $bg;
}

.bg-hero {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 620rpx;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}

.bg-hero-img {
  display: block;
  width: 100%;
}

.bg-hero-fade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 200rpx;
  background: linear-gradient(180deg, rgba(241, 250, 245, 0), #f1faf5 92%);
}

.nav {
  position: relative;
  z-index: 1;
  padding-left: 32rpx;
  padding-right: 32rpx;
  padding-bottom: 16rpx;
}

.page {
  position: relative;
  z-index: 1;
  padding-top: 110rpx;
}

.nav-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 16rpx;
}

.brand-block {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex: 1;
  min-width: 0;
  margin-right: 16rpx;
}

.brand-text {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.brand {
  font-size: 34rpx;
  font-weight: 700;
  color: $ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.slogan {
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink2;
}

.family-chip {
  display: inline-flex;
  align-items: center;
  height: 64rpx;
  margin-top: 18rpx;
  padding: 0 20rpx;
  background: $card;
  border-radius: $radius-pill;
  box-shadow: $shadow-card;
  max-width: 300rpx;
}

.bell {
  position: relative;
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: $card;
  box-shadow: $shadow-card;
  display: flex;
  align-items: center;
  justify-content: center;
}

.bell.capsule {
  align-self: flex-start;
}

.bell-badge {
  position: absolute;
  top: -4rpx;
  right: -4rpx;
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 6rpx;
  border-radius: 15rpx;
  background: $red;
  color: #fff;
  font-size: 18rpx;
  line-height: 30rpx;
  text-align: center;
}

.family-name {
  margin-left: 8rpx;
  font-size: 24rpx;
  color: $green-d;
  max-width: 220rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.skeleton-card {
  padding: 36rpx;
  margin-top: 24rpx;
}

.skeleton-line {
  height: 28rpx;
  border-radius: 14rpx;
  background: $line;
  margin-bottom: 20rpx;
  width: 60%;
}

.skeleton-line.wide {
  width: 100%;
}

.skeleton-line.short {
  width: 36%;
  margin-bottom: 0;
}

.overview {
  display: flex;
  align-items: center;
  padding: 32rpx 26rpx;
  margin-top: 24rpx;
}

.stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat + .stat {
  border-left: 1px solid $line;
}

.stat-num {
  font-size: 44rpx;
  font-weight: 700;
  color: $ink;
}

.stat-label {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: $ink2;
}

.alert-grid {
  display: flex;
  align-items: stretch;
  margin-top: 20rpx;
}

.alert-card {
  flex: 1;
  min-width: 0;
  margin-top: 0;
  padding: 24rpx;
  display: flex;
  flex-direction: column;
}

.alert-card + .alert-card {
  margin-top: 0;
  margin-left: 20rpx;
}

.alert-card.clickable:active {
  opacity: 0.86;
}

.alert-head {
  display: flex;
  align-items: center;
}

.alert-icon {
  width: 52rpx;
  height: 52rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.alert-icon.warn {
  background: $amber-l;
}

.alert-icon.info {
  background: #f2eefc;
}

.alert-title {
  flex: 1;
  margin-left: 12rpx;
  font-size: 26rpx;
  font-weight: 600;
  color: $ink;
}

.alert-body {
  display: flex;
  align-items: baseline;
  margin-top: 16rpx;
}

.alert-count {
  font-size: 48rpx;
  font-weight: 700;
  line-height: 1;
  color: $amber;
}

.alert-count.purple {
  color: $purple;
}

.alert-count.zero {
  color: $ink3;
}

.alert-unit {
  margin-left: 6rpx;
  font-size: 22rpx;
  color: $ink3;
}

.alert-names {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  height: 66rpx;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: $ink2;
  line-height: 33rpx;
  overflow: hidden;
}

.alert-names.calm {
  color: $ink3;
}

.quick-grid {
  display: flex;
  padding: 24rpx 12rpx;
}

.quick-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8rpx 0;
}

.quick-icon {
  width: 88rpx;
  height: 88rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.quick-icon.add {
  background: $green-l;
}

.quick-icon.use {
  background: $amber-l;
}

.quick-icon.inbound {
  background: #eef3fb;
}

.quick-icon.restock {
  background: #f2eefc;
}

.quick-item:active .quick-icon {
  transform: scale(0.94);
}

.quick-icon {
  transition: transform 0.15s ease;
}

.quick-text {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: $ink2;
}

.onboard {
  margin-top: 20rpx;
}

.onboard-head {
  display: flex;
  align-items: center;
}

.onboard-icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: $green-l;
  display: flex;
  align-items: center;
  justify-content: center;
}

.onboard-title {
  margin-left: 16rpx;
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
}

.onboard-desc {
  display: block;
  margin-top: 14rpx;
  font-size: 24rpx;
  color: $ink2;
  line-height: 1.7;
}

.onboard-actions {
  display: flex;
  margin-top: 24rpx;
}

.onboard-btn {
  flex: 1;
  height: 80rpx;
  font-size: 26rpx;
}

.onboard-btn + .onboard-btn {
  margin-left: 16rpx;
}

.activity {
  margin-top: 20rpx;
}

.section-title-inner {
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
}

.activity-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.activity-all {
  font-size: 23rpx;
  color: $green-d;
}

.activity-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18rpx 0;
  border-bottom: 1px solid $line;
}

.activity-row:last-child {
  border-bottom: none;
}

.activity-title {
  flex: 1;
  min-width: 0;
  font-size: 25rpx;
  color: $ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.activity-time {
  margin-left: 16rpx;
  font-size: 21rpx;
  color: $ink3;
  flex-shrink: 0;
}

.activity-empty {
  display: block;
  padding: 24rpx 0 8rpx;
  font-size: 23rpx;
  color: $ink3;
}
</style>
