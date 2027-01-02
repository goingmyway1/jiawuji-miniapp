<script setup lang="ts">
import GuiguiMascot from '@/components/GuiguiMascot.vue'
import { computed, ref, watch } from 'vue'
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import { homeLight, skies } from '@/utils/homeScene'
import { quickIcons } from '@/utils/quickIcons'
import { useHome } from '@/composables/useHome'
import { useUserStore } from '@/stores/user'
import { useCatalogStore } from '@/stores/catalog'
import { loadFlatLocations } from '@/utils/locationTree'
import { daysUntil, formatRelative, quantityText } from '@/utils/format'
import { ACTIVITY_ACTION_TEXT, ACTIVITY_GROUP_TEXT, familyIcon } from '@/utils/constants'
import { features } from '@/utils/features'
import { getWindowMetrics } from '@/utils/ui'
import { ensureLogin } from '@/utils/authGuard'
import { useUndo } from '@/composables/useUndo'
import type { CommandResult } from '@/types/item'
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
const { overview, counts, pageError, loading, activities, activityStatus, refresh, onVisible } = useHome()
const { state: undoState, show: showUndo, undo } = useUndo(refresh)

const systemInfo = getWindowMetrics()
const statusBarHeight = systemInfo.statusBarHeight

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

const searchQuery = ref('')
const flatLocations = ref<FlatLocation[]>([])
const itemTotal = computed(() => counts.value?.itemTotal ?? 0)
const categoryCount = computed(() => counts.value?.categoryCount ?? 0)
const locationCount = computed(() => counts.value?.locationCount ?? 0)
const lowCount = computed(() => counts.value?.lowCount ?? 0)
const outCount = computed(() => counts.value?.outCount ?? 0)
const expiringCount = computed(() => counts.value?.expiringCount ?? 0)
const unreadCount = computed(() => overview.value?.unreadCount ?? 0)
const reminders = computed(() => {
  const stock = overview.value?.stock || []
  const expiry = overview.value?.expiring?.[0]
  const days = expiry && daysUntil(expiry.effectiveExpiryDate)
  const expiryText = days == null ? '' : days < 0 ? '已过期' : days === 0 ? '今天到期' : `还剩 ${days} 天`
  const out = stock.filter(item => item.quantity <= 0)
  const low = stock.filter(item => item.quantity > 0)
  return [
    { key: 'expiry', title: '临期提醒', count: expiringCount.value, icon: 'calendar',
      preview: expiry ? [expiry.name, expiryText].filter(Boolean).join(' · ') : '按到期日查看' },
    { key: 'OUT', title: '已用完', count: outCount.value, icon: 'cart',
      preview: out.map(item => item.name).join('、') || '查看缺货物品' },
    { key: 'LOW', title: '库存不足', count: lowCount.value, icon: 'sound',
      preview: low.map(item => `${item.name} · 剩 ${quantityText(item.quantity, item.unit)}`).join('、') || '查看低库存物品' }
  ].filter(row => row.count > 0)
})
const useVisible = ref(false)
const inboundVisible = ref(false)
const restockVisible = ref(false)

const alertTotal = computed(() => lowCount.value + outCount.value)
const allCalm = computed(() => itemTotal.value > 0 && alertTotal.value === 0 && expiringCount.value === 0)
const hour = ref(new Date().getHours())
const light = computed(() => homeLight(hour.value))
const tips = [
  '把快到期的食品放在冰箱前排',
  '常用物品放在伸手就能拿到的地方',
  '给收纳箱贴上二维码，找东西更快',
  '开封后记下日期，方便查看保质期'
]
let tipIndex = Math.floor(Math.random() * tips.length)
function showTip() {
  uni.showToast({ title: tips[tipIndex], icon: 'none', duration: 2300 })
  tipIndex = (tipIndex + 1) % tips.length
}
const greeting = computed(() => {
  if (!user.isLoggedIn) return '物有所家'
  const hello = hour.value < 6 ? '夜深了' : hour.value < 12 ? '早上好' : hour.value < 18 ? '下午好' : '晚上好'
  return `${hello}，${user.user?.nickname || '朋友'}`
})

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

// 搜索时才取位置树，连续输入期间只触发一次加载。
watch(() => Boolean(searchQuery.value.trim()), async active => {
  if (!active || !user.family) return
  const familyId = user.family.id
  try {
    const locations = await loadFlatLocations()
    if (familyId === user.family?.id) flatLocations.value = locations
  } catch {
    flatLocations.value = []
  }
})
watch(() => user.family?.id, () => {
  searchQuery.value = ''
  flatLocations.value = []
})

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
  showUndo({
    itemId: result.itemId,
    logId: result.logId,
    undoRemainingMs: result.undoRemainingMs,
    message: `已记录使用 · 剩 ${quantityText(result.quantity, result.unit)}`
  })
  refresh()
}

function onInboundDone(): void {
  catalog.markItemsDirty()
  refresh()
}

function onRestockDone(): void {
  refresh()
}

onShow(() => {
  hour.value = new Date().getHours()
  return onVisible()
})

onPullDownRefresh(async () => {
  try {
    await refresh()
  } finally {
    uni.stopPullDownRefresh()
  }
})
</script>

<template>
  <view class="home">
    <view class="bg-hero" :class="light">
      <image class="bg-hero-img" src="/static/bg/home-bg.jpg" mode="widthFix" />
      <view class="bg-hero-warm" />
      <image v-if="skies[light]" class="sky" :src="skies[light]" mode="scaleToFill" />
      <view class="bg-hero-fade" />
    </view>

    <view class="nav" :style="{ paddingTop: `${statusBarHeight}px`, paddingRight: navPaddingRight }">
      <view class="nav-inner" :style="{ paddingTop: navInnerPaddingTop }">
        <view class="brand-block">
          <view class="brand-text">
            <text class="brand">{{ greeting }}</text>
            <text v-if="!user.isLoggedIn" class="slogan">东西在哪，一搜就知道</text>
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
      <guest-home v-if="!user.isLoggedIn" @login="goLogin" />
      <template v-else>
        <view class="garden-cat">
          <guigui-mascot :size="126" lively :reminder="expiringCount > 0" :scene="light === 'morning' ? 'stretch' : light === 'night' ? 'nap' : light === 'dusk' ? 'bag' : 'box'" @greet="showTip" />
        </view>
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

        <view v-if="overview?.notice" class="platform-notice">
          <uni-icons type="notification" size="17" color="#226042" />
          <text>{{ overview.notice }}</text>
        </view>

        <!-- 家庭资产概览 -->
        <view v-if="counts" class="overview" :class="{ stacked: itemTotal >= 100000 || locationCount >= 100000 || categoryCount >= 100000 }">
          <view class="stat" @tap="goItemsTab">
            <text class="stat-num num-tabular">{{ itemTotal }}</text>
            <text class="stat-label">物品种类</text>
          </view>
          <view class="stat" @tap="goCategories">
            <text class="stat-num num-tabular">{{ categoryCount }}</text>
            <text class="stat-label">分类</text>
          </view>
          <view class="stat" @tap="goLocationsTab">
            <text class="stat-num num-tabular">{{ locationCount }}</text>
            <text class="stat-label">收纳空间</text>
          </view>
        </view>

        <view class="quick-grid card">
          <view class="quick-item" @tap="goCreateItem">
            <view class="quick-icon add"><image class="quick-art" :src="quickIcons.add" mode="aspectFit" /></view>
            <text class="quick-text">添加物品</text>
          </view>
          <view class="quick-item" @tap="openUse">
            <view class="quick-icon use"><image class="quick-art" :src="quickIcons.use" mode="aspectFit" /></view>
            <text class="quick-text">记录使用</text>
          </view>
          <view class="quick-item" @tap="openInbound">
            <view class="quick-icon inbound"><image class="quick-art" :src="quickIcons.inbound" mode="aspectFit" /></view>
            <text class="quick-text">买回入库</text>
          </view>
          <view class="quick-item" @tap="openRestock">
            <view class="quick-icon restock"><image class="quick-art" :src="quickIcons.restock" mode="aspectFit" /></view>
            <text class="quick-text">加待买</text>
          </view>
        </view>

        <view v-if="loading" class="card skeleton-card">
          <text v-if="counts" class="activity-empty">上次统计 · 正在更新</text>
          <view class="skeleton-line wide" />
          <view class="skeleton-line" />
          <view class="skeleton-line short" />
        </view>
        <error-state v-else-if="pageError" :message="pageError" @retry="refresh" />
        <template v-else>
          <!-- 治愈态横幅（全部充足且无临期时提示） -->
          <view v-if="allCalm" class="calm-banner card">
            <view class="calm-icon"><uni-icons type="checkmarkempty" color="#ffffff" size="19" /></view>
            <view>
              <text class="calm-title">家里井井有条</text>
              <text class="calm-text">库存充足，30 天内没有临期物品</text>
            </view>
          </view>

          <template v-if="reminders.length">
            <text class="section-title">今天要留意</text>
            <view class="reminders card">
              <view v-for="row in reminders" :key="row.key" class="reminder"
                @tap="row.key === 'expiry' ? goExpiringItems() : goItemsWithStatus(row.key === 'OUT' ? 'OUT' : 'LOW')">
                <view class="reminder-icon" :class="row.key">
                  <uni-icons :type="row.icon" size="20" :color="row.key === 'OUT' ? '#b84133' : '#a45b23'" />
                </view>
                <view class="reminder-copy">
                  <text class="reminder-title">{{ row.title }}</text>
                  <text class="reminder-detail">{{ row.preview }}</text>
                </view>
                <text class="reminder-count num-tabular" :class="{ urgent: row.key === 'OUT' }">{{ row.count }} 项</text>
                <uni-icons type="right" size="14" color="#877c70" />
              </view>
            </view>
          </template>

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
          <view v-if="features.homeActivity && overview?.showActivity !== false" class="card activity">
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
              <view class="activity-icon" :class="row.group">
                <image v-if="row.userAvatar" class="activity-avatar" mode="aspectFill" :src="row.userAvatar" />
                <uni-icons v-else :type="row.group === 'LOCATION' ? 'location-filled' : row.group === 'MEMBER' ? 'staff-filled' : row.group === 'STOCK' ? 'cart-filled' : 'compose'" size="16" color="#226042" />
              </view>
              <view class="activity-copy">
                <text class="activity-title">{{ activityTitle(row) }}</text>
                <text v-if="row.userName" class="activity-user">{{ row.userName }}</text>
              </view>
              <text class="activity-time">{{ formatRelative(row.createdAt) }}</text>
            </view>
            <text v-if="activities.length === 0" class="activity-empty">{{ activityStatus || '还没有操作记录' }}</text>
          </view>
        </template>
      </template>
    </view>

    <use-sheet v-if="useVisible" v-model:visible="useVisible" :default-amount="1" @done="onUseDone" />
    <inbound-sheet v-if="inboundVisible" v-model:visible="inboundVisible" @done="onInboundDone" />
    <restock-add-sheet v-if="restockVisible" v-model:visible="restockVisible" @done="onRestockDone" />
    <undo-bar :log-id="undoState.logId" :duration-ms="undoState.durationMs" :visible="undoState.visible" :message="undoState.message" @undo="undo" />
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
  opacity: 1;
}

.bg-hero-warm {
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, rgba(255,255,255,.38), transparent 65%);
}

.sky { position: absolute; inset: 0; width: 100%; height: 100%; }
.morning .bg-hero-warm {
  background: linear-gradient(155deg, #fff7d9, rgba(253,245,172,.18) 60%, transparent);
}
.dusk .bg-hero-warm {
  background: linear-gradient(173deg, #ffb59b, rgba(255,193,111,.55) 46%, transparent 80%);
}
.night .bg-hero-warm {
  background: linear-gradient(110deg, #dae3f7 12%, rgba(47,62,125,.77) 63%, rgba(38,49,106,.48));
}
.bg-hero-fade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 212rpx;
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
  font-size: 42rpx;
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

.garden-cat {
  height: 120rpx;
  margin: 0 0 -6rpx 29%;
  width: 126rpx;
}
.global-search-wrap {
  position: relative;
}

.global-search {
  display: flex;
  align-items: center;
  height: 94rpx;
  padding: 0 12rpx 0 28rpx;
  background: $card;
  border: $border-card;
  border-radius: $radius-pill;
  box-shadow: $shadow-card;
}

.global-search-input {
  flex: 1;
  min-width: 0;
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
  padding: 12rpx 0 18rpx;
}

.stat {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  min-height: 60rpx;
}

.stacked .stat { flex-direction: column; gap: 2rpx; }
.stat-label { white-space: nowrap; }
.stat:active, .reminder:active { opacity: .65; }
.stat-num { font-size: 30rpx; font-weight: 700; color: $green-d; }
.stat-label { font-size: 23rpx; color: $ink2; }

.calm-banner {
  display: flex;
  align-items: center;
  margin-top: 20rpx;
  padding: 20rpx 26rpx;
  background: $green-l;
}

.calm-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 58rpx;
  height: 58rpx;
  border-radius: 50%;
  background: $green;
  margin-right: 20rpx;
}
.calm-title, .calm-text { display: block; color: $green-d; }
.calm-title { font-size: 28rpx; font-weight: 600; }
.calm-text { font-size: 24rpx; margin-top: 4rpx; }

.reminders { padding: 0 24rpx; }
.reminder {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 22rpx 0;
}
.reminder + .reminder { border-top: 1px solid $line; }
.reminder-icon {
  width: 78rpx;
  height: 78rpx;
  border-radius: 26rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: $amber-l;
}
.reminder-icon.OUT { background: $red-l; }
.reminder-icon.expiry { background: $terra-l; }
.reminder-copy { flex: 1; min-width: 0; }
.reminder-title { font-weight: 600; font-size: 28rpx; }
.reminder-detail {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: $ink2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.reminder-count { font-weight: 600; font-size: 26rpx; color: #a45b23; }
.reminder-count.urgent { color: #b84133; }
.quick-art { width: 50rpx; height: 50rpx; }

.quick-grid {
  margin-top: 12rpx;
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
  font-weight: 600;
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

.activity-icon {
  flex: none;
  width: 62rpx;
  height: 62rpx;
  border-radius: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: $green-l;
  overflow: hidden;
  margin-right: 18rpx;
}
.activity-icon.MEMBER { background: $terra-l; }
.activity-icon.LOCATION { background: $blue-l; }
.activity-avatar { width: 100%; height: 100%; }
.activity-copy { flex: 1; min-width: 0; }
.activity-user { display: block; font-size: 22rpx; color: $ink2; margin-top: 4rpx; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }

.activity-row:last-child {
  border-bottom: none;
}

.activity-title {
  display: block;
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
.platform-notice {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  padding: 20rpx 24rpx;
  margin: 18rpx 0;
  background: #e7f2ec;
  border-radius: 20rpx;
  color: #226042;
  line-height: 1.55;
  font-size: 26rpx;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
</style>
