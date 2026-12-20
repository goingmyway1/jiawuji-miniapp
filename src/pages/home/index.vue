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
import { computeEffectiveExpiryDate, daysUntil, formatRelative, quantityText } from '@/utils/format'
import { ACTIVITY_ACTION_TEXT, ACTIVITY_GROUP_TEXT, familyIcon } from '@/utils/constants'
import { features } from '@/utils/features'
import { errorMessage, getWindowMetrics } from '@/utils/ui'
import { ensureLogin } from '@/utils/authGuard'
import { useUndo } from '@/composables/useUndo'
import type { CommandResult, ItemSummary } from '@/types/item'
import type { FlatLocation } from '@/types/location'
import type { ActivityItem } from '@/types/activity'
import ErrorState from '@/components/ErrorState.vue'
import LocationIcon from '@/components/LocationIcon.vue'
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

// 小程序端右上角有胶囊按钮，导航栏需避让
const menuRect: MenuRect = uni.getMenuButtonBoundingClientRect?.() || {}
const hasMenuButton = (menuRect.width || 0) > 0 && (menuRect.left || 0) > 0
const navPaddingRight = hasMenuButton ? `${systemInfo.windowWidth - (menuRect.left as number) + 8}px` : ''
const navInnerPaddingTop = hasMenuButton ? `${Math.max((menuRect.top || 0) - statusBarHeight, 0)}px` : ''
const bellMarginTop = hasMenuButton
  ? `${Math.max(((menuRect.height || 0) - (72 * systemInfo.windowWidth) / 750) / 2, 0)}px`
  : ''

const pageError = ref('')
const searchQuery = ref('')
const flatLocations = ref<FlatLocation[]>([])
const itemTotal = ref(0)
const categoryCount = ref(0)
const locationCount = ref(0)
const locationLimited = ref(false)
const lowCount = ref(0)
const outCount = ref(0)
const alertPreview = ref<{ name: string; tag: string }[]>([])
const expiringCount = ref(0)
const expiringPreview = ref<{ name: string; tag: string }[]>([])
const useVisible = ref(false)
const inboundVisible = ref(false)
const restockVisible = ref(false)
const unreadCount = ref(0)
const activities = ref<ActivityItem[]>([])

const alertTotal = computed(() => lowCount.value + outCount.value)
const allCalm = computed(() => itemTotal.value > 0 && alertTotal.value === 0 && expiringCount.value === 0)
const greeting = computed(() =>
  user.isLoggedIn ? `你好，${user.user?.nickname || '朋友'}` : '你好，朋友'
)

const matchedLocations = computed<FlatLocation[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) {
    return []
  }
  return flatLocations.value
    .filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.fullPath.toLowerCase().includes(q) ||
        (loc.description && loc.description.toLowerCase().includes(q))
    )
    .slice(0, 4)
})

let refreshing = false

function itemEffectiveDays(item: ItemSummary): number | null {
  const target =
    item.effectiveExpiryDate ||
    computeEffectiveExpiryDate(item.expiryDate, item.openedDate, item.openedShelfDays).effectiveDate
  return daysUntil(target)
}

async function loadExpiring(): Promise<{ count: number; preview: { name: string; tag: string }[] }> {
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
    .map((item) => ({ item, days: itemEffectiveDays(item) }))
    .filter((entry): entry is { item: ItemSummary; days: number } => entry.days !== null && entry.days <= 30)
    .sort((a, b) => a.days - b.days)
  const preview = expiring.slice(0, 2).map(({ item, days }) => ({
    name: item.name,
    tag: days < 0 ? '已过期' : days === 0 ? '今天到期' : `剩${days}天`
  }))
  return { count: expiring.length, preview }
}

async function refresh(): Promise<void> {
  restockStore.syncTabBarBadge()
  if (refreshing) {
    return
  }
  refreshing = true
  if (itemTotal.value === 0) {
    loading.value = true
  }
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
      alertPreview.value = []
      expiringPreview.value = []
      unreadCount.value = 0
      activities.value = []
      flatLocations.value = []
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
      listItems({ sort: 'low', page: 1, size: 3 }),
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
      flatLocations.value = locationResult.value
      locationCount.value = locationResult.value.length
      locationLimited.value = locationResult.value.length >= 200
    }
    const lowResult = results[3]
    const outResult = results[4]
    lowCount.value = lowResult.status === 'fulfilled' ? lowResult.value.total : 0
    outCount.value = outResult.status === 'fulfilled' ? outResult.value.total : 0
    const namesResult = results[5]
    if (namesResult.status === 'fulfilled') {
      alertPreview.value = namesResult.value.list
        .filter((it) => it.stockState === 'LOW' || it.stockState === 'OUT')
        .slice(0, 2)
        .map((it) => ({
          name: it.name,
          tag: it.stockState === 'OUT' ? '缺货' : `剩${quantityText(it.quantity, it.unit)}`
        }))
    } else {
      alertPreview.value = []
    }
    const expiringResult = results[6]
    if (expiringResult.status === 'fulfilled') {
      expiringCount.value = expiringResult.value.count
      expiringPreview.value = expiringResult.value.preview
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

function submitGlobalSearch(): void {
  const kw = searchQuery.value.trim()
  if (!kw) {
    uni.switchTab({ url: '/pages/items/index' })
    return
  }
  searchQuery.value = ''
  uni.setStorageSync('items_pending_filter', { keyword: kw })
  uni.switchTab({ url: '/pages/items/index' })
}

function clearSearch(): void {
  searchQuery.value = ''
}

function goLocationDetail(id: number): void {
  searchQuery.value = ''
  uni.navigateTo({ url: `/pkg-location/detail/index?id=${id}` })
}

function goItemsTab(): void {
  uni.switchTab({ url: '/pages/items/index' })
}

function goLocationsTab(): void {
  uni.switchTab({ url: '/pages/locations/index' })
}

function goCategories(): void {
  if (!ensureLogin()) {
    return
  }
  uni.navigateTo({ url: '/pkg-category/manage/index' })
}

function goChecklists(): void {
  if (!ensureLogin()) {
    return
  }
  uni.navigateTo({ url: '/pkg-family/checklists/index' })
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
      <view class="bg-hero-warm" />
      <view class="bg-hero-fade" />
    </view>

    <view class="nav" :style="{ paddingTop: `${statusBarHeight}px`, paddingRight: navPaddingRight }">
      <view class="nav-inner" :style="{ paddingTop: navInnerPaddingTop }">
        <view class="brand-block">
          <view class="brand-text">
            <text class="brand">{{ greeting }}</text>
            <text class="slogan">东西在哪，一搜就知道</text>
          </view>
        </view>
        <view
          v-if="user.isLoggedIn"
          class="bell"
          :class="{ capsule: hasMenuButton }"
          :style="{ marginTop: bellMarginTop }"
          @tap="goMessage"
        >
          <uni-icons type="notification-filled" size="21" color="#226042" />
          <view v-if="unreadCount > 0" class="bell-badge num-tabular">{{ unreadCount > 99 ? '99+' : unreadCount }}</view>
        </view>
      </view>
      <view v-if="user.isLoggedIn" class="family-chip" @tap="goFamily">
        <uni-icons :type="familyIcon(user.family?.iconKey || 'house')" size="15" color="#226042" />
        <text class="family-name">{{ user.family?.name || '我的家' }}</text>
        <uni-icons type="right" size="12" color="#9c9488" />
      </view>
    </view>

    <view class="page home-body">
      <view v-if="loading" class="card skeleton-card">
        <view class="skeleton-line wide" />
        <view class="skeleton-line" />
        <view class="skeleton-line short" />
      </view>
      <error-state v-else-if="pageError" :message="pageError" @retry="refresh" />
      <template v-else>
        <guest-home v-if="!user.isLoggedIn" @login="goLogin" />
        <template v-else>
          <!-- 全局胶囊搜索框 -->
          <view class="global-search-wrap">
            <view class="global-search">
              <uni-icons type="search" size="18" color="#9c9488" />
              <input
                v-model="searchQuery"
                class="global-search-input"
                confirm-type="search"
                placeholder="搜物品或位置，如「保鲜膜」「吊柜」"
                placeholder-class="form-placeholder"
                @confirm="submitGlobalSearch"
              />
              <view v-if="searchQuery" class="search-clear" @tap="clearSearch">
                <uni-icons type="clear" size="16" color="#9c9488" />
              </view>
              <view class="search-go" @tap="submitGlobalSearch">找物</view>
            </view>

            <!-- 实时位置与物品检索建议面板 -->
            <view v-if="searchQuery.trim()" class="search-suggest card">
              <view class="suggest-item primary" @tap="submitGlobalSearch">
                <uni-icons type="search" size="16" color="#2f7d57" />
                <text class="suggest-main">在全部物品中搜索「{{ searchQuery.trim() }}」</text>
                <uni-icons type="right" size="13" color="#9c9488" />
              </view>
              <template v-if="matchedLocations.length > 0">
                <text class="suggest-group-label">匹配的收纳位置</text>
                <view
                  v-for="loc in matchedLocations"
                  :key="loc.id"
                  class="suggest-item"
                  @tap="goLocationDetail(loc.id)"
                >
                  <location-icon :type="loc.type" size="sm" />
                  <view class="suggest-loc-copy">
                    <text class="suggest-loc-path">{{ loc.fullPath }}</text>
                    <text class="suggest-loc-sub num-tabular">{{ loc.itemCount }} 件物品</text>
                  </view>
                  <uni-icons type="right" size="13" color="#9c9488" />
                </view>
              </template>
            </view>
          </view>

          <!-- 家庭资产概览 -->
          <view class="overview card">
            <view class="stat" @tap="goItemsTab">
              <text class="stat-num num-tabular">{{ itemTotal }}</text>
              <text class="stat-label">物品种类</text>
            </view>
            <view class="stat" @tap="goCategories">
              <text class="stat-num num-tabular">{{ categoryCount }}</text>
              <text class="stat-label">分类</text>
            </view>
            <view class="stat" @tap="goLocationsTab">
              <text class="stat-num num-tabular">{{ locationLimited ? `${locationCount}+` : locationCount }}</text>
              <text class="stat-label">收纳空间</text>
            </view>
          </view>

          <!-- 治愈态横幅（全部充足且无临期时提示） -->
          <view v-if="allCalm" class="calm-banner card">
            <view class="calm-dot" />
            <text class="calm-text">家里井井有条 · 库存充足，30 天内没有临期物品</text>
          </view>

          <!-- Bento 双列预警卡 -->
          <view class="alert-grid">
            <view
              class="alert-card card"
              :class="{ clickable: alertTotal > 0, 'tone-warn': alertTotal > 0 }"
              @tap="alertTotal > 0 && goItemsWithStatus(outCount > 0 ? 'OUT' : 'LOW')"
            >
              <view class="alert-head">
                <view class="alert-icon warn">
                  <uni-icons type="sound" size="17" color="#d9822b" />
                </view>
                <text class="alert-title">库存预警</text>
                <uni-icons v-if="alertTotal > 0" type="right" size="13" color="#9c9488" />
              </view>
              <view class="alert-body">
                <text class="alert-count num-tabular" :class="{ zero: alertTotal === 0 }">{{ alertTotal }}</text>
                <text class="alert-unit">项</text>
              </view>
              <view v-if="alertPreview.length > 0" class="alert-pills">
                <view v-for="(entry, idx) in alertPreview" :key="idx" class="alert-pill warn">
                  <text class="pill-name">{{ entry.name }}</text>
                  <text class="pill-tag">{{ entry.tag }}</text>
                </view>
              </view>
              <text v-else class="alert-empty">库存都在安全线以上</text>
            </view>

            <view
              class="alert-card card"
              :class="{ clickable: expiringCount > 0, 'tone-terra': expiringCount > 0 }"
              @tap="expiringCount > 0 && goExpiringItems()"
            >
              <view class="alert-head">
                <view class="alert-icon terra">
                  <uni-icons type="calendar" size="17" color="#c8663e" />
                </view>
                <text class="alert-title">临期提醒</text>
                <uni-icons v-if="expiringCount > 0" type="right" size="13" color="#9c9488" />
              </view>
              <view class="alert-body">
                <text class="alert-count terra num-tabular" :class="{ zero: expiringCount === 0 }">{{ expiringCount }}</text>
                <text class="alert-unit">项</text>
              </view>
              <view v-if="expiringPreview.length > 0" class="alert-pills">
                <view v-for="(entry, idx) in expiringPreview" :key="idx" class="alert-pill terra">
                  <text class="pill-name">{{ entry.name }}</text>
                  <text class="pill-tag">{{ entry.tag }}</text>
                </view>
              </view>
              <text v-else class="alert-empty">近期无到期或开封超期</text>
            </view>
          </view>

          <!-- 快捷操作 -->
          <text class="section-title">随手记一笔</text>
          <view class="quick-grid card">
            <view class="quick-item" @tap="goCreateItem">
              <view class="quick-icon add"><uni-icons type="plus-filled" size="22" color="#2f7d57" /></view>
              <text class="quick-text">添加物品</text>
            </view>
            <view class="quick-item" @tap="openUse">
              <view class="quick-icon use"><uni-icons type="minus-filled" size="22" color="#d9822b" /></view>
              <text class="quick-text">记录使用</text>
            </view>
            <view class="quick-item" @tap="openInbound">
              <view class="quick-icon inbound"><uni-icons type="download" size="22" color="#4a78a8" /></view>
              <text class="quick-text">买回入库</text>
            </view>
            <view class="quick-item" @tap="openRestock">
              <view class="quick-icon restock"><uni-icons type="cart-filled" size="22" color="#c8663e" /></view>
              <text class="quick-text">加待买</text>
            </view>
          </view>

          <!-- 新手引导卡 -->
          <view v-if="itemTotal === 0" class="onboard card">
            <view class="onboard-head">
              <view class="onboard-icon">
                <uni-icons type="home-filled" size="22" color="#226042" />
              </view>
              <text class="onboard-title">开始安顿你的小家</text>
            </view>
            <text class="onboard-desc">可以先按户型模板一键建好房间与柜子，也可以直接添加手边的第一件物品。</text>
            <view class="onboard-actions">
              <view class="btn btn-primary onboard-btn" @tap="goCreateItem">添加第一件物品</view>
              <view class="btn btn-secondary onboard-btn" @tap="goLocationsTab">套用空间模板</view>
            </view>
          </view>

          <!-- 家庭常备清单自检卡片 -->
          <view class="checklist-entry card" @tap="goChecklists">
            <view class="checklist-badge">实用工具</view>
            <view class="checklist-main">
              <text class="checklist-title">家庭常备清单自检</text>
              <text class="checklist-sub">小药箱 · 应急防灾 · 开荒清洁，缺什么一键加待买</text>
            </view>
            <uni-icons type="right" size="15" color="#9c9488" />
          </view>

          <!-- 最近动态 -->
          <view v-if="features.homeActivity" class="card activity">
            <view class="activity-head">
              <text class="section-title-inner">家庭动态</text>
              <text class="activity-all" @tap="goHistory">全部记录</text>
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
  height: 560rpx;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}

.bg-hero-img {
  display: block;
  width: 100%;
  opacity: 0.72;
}

.bg-hero-warm {
  position: absolute;
  inset: 0;
  background: rgba(250, 247, 242, 0.36);
}

.bg-hero-fade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 240rpx;
  background: linear-gradient(180deg, rgba(250, 247, 242, 0) 0%, $bg 90%);
}

.nav {
  position: relative;
  z-index: 2;
  padding-left: 32rpx;
  padding-right: 32rpx;
  padding-bottom: 12rpx;
}

.home-body {
  position: relative;
  z-index: 2;
  padding-top: 20rpx;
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
  font-size: 36rpx;
  font-weight: 700;
  color: $ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.slogan {
  margin-top: 4rpx;
  font-size: 23rpx;
  color: $ink2;
}

.family-chip {
  display: inline-flex;
  align-items: center;
  height: 60rpx;
  margin-top: 18rpx;
  padding: 0 20rpx;
  background: $card;
  border: $border-card;
  border-radius: $radius-pill;
  box-shadow: $shadow-card;
  max-width: 340rpx;
}

.family-name {
  margin: 0 8rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: $green-d;
  max-width: 230rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.bell {
  position: relative;
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: $card;
  border: $border-card;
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
  background: $terra;
  color: $card;
  font-size: 18rpx;
  line-height: 30rpx;
  text-align: center;
}

.global-search-wrap {
  position: relative;
  margin-top: 8rpx;
}

.global-search {
  display: flex;
  align-items: center;
  height: 86rpx;
  padding: 0 12rpx 0 28rpx;
  background: $card;
  border: $border-card;
  border-radius: $radius-pill;
  box-shadow: $shadow-card;
}

.global-search-input {
  flex: 1;
  margin-left: 14rpx;
  font-size: 26rpx;
  color: $ink;
}

.search-clear {
  padding: 12rpx;
}

.search-go {
  height: 62rpx;
  line-height: 62rpx;
  padding: 0 26rpx;
  border-radius: $radius-pill;
  background: $green;
  color: $card;
  font-size: 24rpx;
  font-weight: 600;
  margin-left: 8rpx;
}

.search-suggest {
  margin-top: 12rpx;
  padding: 16rpx 22rpx;
}

.suggest-group-label {
  display: block;
  font-size: 21rpx;
  color: $ink3;
  margin: 14rpx 0 6rpx;
}

.suggest-item {
  display: flex;
  align-items: center;
  padding: 14rpx 0;
  border-bottom: 1px solid $line;
}

.suggest-item:last-child {
  border-bottom: none;
}

.suggest-item.primary .suggest-main {
  flex: 1;
  margin-left: 12rpx;
  font-size: 25rpx;
  color: $green-d;
  font-weight: 600;
}

.suggest-loc-copy {
  flex: 1;
  min-width: 0;
  margin-left: 16rpx;
}

.suggest-loc-path {
  display: block;
  font-size: 26rpx;
  color: $ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.suggest-loc-sub {
  display: block;
  font-size: 21rpx;
  color: $ink3;
  margin-top: 2rpx;
}

.skeleton-card {
  padding: 36rpx;
  margin-top: 20rpx;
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
  padding: 28rpx 20rpx;
  margin-top: 20rpx;
}

.stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat:active {
  opacity: 0.72;
}

.stat + .stat {
  border-left: 1px solid $line;
}

.stat-num {
  font-size: 42rpx;
  font-weight: 700;
  color: $ink;
}

.stat-label {
  margin-top: 6rpx;
  font-size: 22rpx;
  color: $ink2;
}

.calm-banner {
  display: flex;
  align-items: center;
  margin-top: 20rpx;
  padding: 20rpx 26rpx;
  background: $green-l;
}

.calm-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: $green;
  margin-right: 14rpx;
  flex-shrink: 0;
}

.calm-text {
  font-size: 24rpx;
  color: $green-d;
  font-weight: 500;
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

.alert-card.tone-warn {
  background: linear-gradient(180deg, $amber-l 0%, $card 62%);
}

.alert-card.tone-terra {
  background: linear-gradient(180deg, $terra-l 0%, $card 62%);
}

.alert-card.clickable:active {
  opacity: 0.86;
}

.alert-head {
  display: flex;
  align-items: center;
}

.alert-icon {
  width: 48rpx;
  height: 48rpx;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.alert-icon.warn {
  background: $amber-l;
}

.alert-icon.terra {
  background: $terra-l;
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

.alert-count.terra {
  color: $terra;
}

.alert-count.zero {
  color: $ink3;
}

.alert-unit {
  margin-left: 6rpx;
  font-size: 22rpx;
  color: $ink3;
}

.alert-pills {
  margin-top: 14rpx;
  display: flex;
  flex-direction: column;
}

.alert-pill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6rpx 12rpx;
  border-radius: 12rpx;
  background: $surface-subtle;
  font-size: 21rpx;
}

.alert-pill + .alert-pill {
  margin-top: 8rpx;
}

.pill-name {
  flex: 1;
  min-width: 0;
  color: $ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.pill-tag {
  margin-left: 8rpx;
  flex-shrink: 0;
  font-weight: 600;
}

.alert-pill.warn .pill-tag {
  color: $amber;
}

.alert-pill.terra .pill-tag {
  color: $terra;
}

.alert-empty {
  margin-top: 14rpx;
  font-size: 22rpx;
  color: $ink3;
  line-height: 1.5;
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
  padding: 6rpx 0;
}

.quick-icon {
  width: 88rpx;
  height: 88rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.15s ease;
}

.quick-icon.add {
  background: $green-l;
}

.quick-icon.use {
  background: $amber-l;
}

.quick-icon.inbound {
  background: $blue-l;
}

.quick-icon.restock {
  background: $terra-l;
}

.quick-item:active .quick-icon {
  transform: scale(0.93);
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
  border-radius: 20rpx;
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

.checklist-entry {
  margin-top: 20rpx;
  display: flex;
  align-items: center;
  background: linear-gradient(135deg, $surface-subtle 0%, $card 70%);
}

.checklist-entry:active {
  opacity: 0.86;
}

.checklist-badge {
  font-size: 20rpx;
  font-weight: 700;
  color: $terra;
  background: $terra-l;
  padding: 6rpx 14rpx;
  border-radius: 12rpx;
  flex-shrink: 0;
}

.checklist-main {
  flex: 1;
  min-width: 0;
  margin: 0 16rpx;
}

.checklist-title {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
}

.checklist-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink2;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.activity {
  margin-top: 20rpx;
}

.activity-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12rpx;
}

.section-title-inner {
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
}

.activity-all {
  font-size: 24rpx;
  color: $green-d;
}

.activity-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 0;
  border-bottom: 1px solid $line;
}

.activity-row:last-child {
  border-bottom: none;
}

.activity-title {
  flex: 1;
  min-width: 0;
  font-size: 26rpx;
  color: $ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.activity-time {
  margin-left: 16rpx;
  font-size: 22rpx;
  color: $ink3;
  flex-shrink: 0;
}

.activity-empty {
  display: block;
  padding: 16rpx 0 8rpx;
  font-size: 24rpx;
  color: $ink3;
}
</style>
