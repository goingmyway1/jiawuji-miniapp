<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { archiveItem, deleteItem, getItem, restoreItem } from '@/api/item'
import type { CommandResult, ItemDetail } from '@/types/item'
import { CATEGORY_ICON_MAP, LOG_ACTION_TEXT } from '@/utils/constants'
import { expiryInfo, formatDate, formatMoney, formatRelative, quantityText } from '@/utils/format'
import { ensureLogin } from '@/utils/authGuard'
import { ApiError } from '@/utils/request'
import { confirm, errorMessage, toast, toastError } from '@/utils/ui'
import { useCatalogStore } from '@/stores/catalog'
import { useRestockStore } from '@/stores/restock'
import { useUserStore } from '@/stores/user'
import { useUndo } from '@/composables/useUndo'
import CategoryIcon from '@/components/CategoryIcon.vue'
import StatusPill from '@/components/StatusPill.vue'
import ErrorState from '@/components/ErrorState.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import UndoBar from '@/components/UndoBar.vue'
import UseSheet from '@/components/sheets/UseSheet.vue'
import InboundSheet from '@/components/sheets/InboundSheet.vue'
import AdjustSheet from '@/components/sheets/AdjustSheet.vue'
import DiscardSheet from '@/components/sheets/DiscardSheet.vue'
import ExpireSheet from '@/components/sheets/ExpireSheet.vue'
import MoveSheet from '@/components/sheets/MoveSheet.vue'
import RestockAddSheet from '@/components/sheets/RestockAddSheet.vue'

const catalog = useCatalogStore()
const restockStore = useRestockStore()
const user = useUserStore()
const itemId = ref(0)
const detail = ref<ItemDetail | null>(null)
const loading = ref(true)
const error = ref('')
const moreVisible = ref(false)
const useVisible = ref(false)
const inboundVisible = ref(false)
const adjustVisible = ref(false)
const discardVisible = ref(false)
const expireVisible = ref(false)
const moveVisible = ref(false)
const restockVisible = ref(false)
const { state: undoState, show: showUndo, undo } = useUndo(reload)

const iconName = computed(() => {
  if (!detail.value) {
    return 'more-filled'
  }
  const category = catalog.categories.find((item) => item.id === detail.value!.categoryId)
  return (category && CATEGORY_ICON_MAP[category.iconKey]) || 'more-filled'
})

const expiry = computed(() => expiryInfo(detail.value?.expiryDate))
const locationSegments = computed<string[]>(() => {
  const item = detail.value
  if (!item) {
    return []
  }
  if (Array.isArray(item.locationPath) && item.locationPath.length > 0) {
    return item.locationPath.filter(Boolean)
  }
  return item.locationName ? [item.locationName] : []
})
const canDelete = computed(() => {
  if (!detail.value) {
    return false
  }
  return user.canManage || (!!user.user?.id && detail.value.createdBy === user.user.id)
})
const hasPurchaseInfo = computed(() => {
  const item = detail.value
  return !!item && (!!item.purchaseDate || item.purchasePrice !== null || !!item.expiryDate || !!item.openedDate)
})

async function reload(): Promise<void> {
  if (!itemId.value) {
    loading.value = false
    error.value = '物品不存在或链接已失效，请返回列表重试'
    return
  }
  if (!detail.value) {
    loading.value = true
  }
  error.value = ''
  try {
    detail.value = await getItem(itemId.value)
    if (!catalog.categories.length) {
      catalog.loadCategories().catch(() => undefined)
    }
  } catch (err) {
    error.value = errorMessage(err)
    if (err instanceof ApiError && err.code === 10004) {
      setTimeout(() => uni.navigateBack(), 800)
    }
  } finally {
    loading.value = false
  }
}

function afterWrite(): void {
  catalog.markItemsDirty()
  catalog.markLocationsDirty()
  reload()
}

function onUsageDone(result: CommandResult): void {
  catalog.markItemsDirty()
  restockStore.refreshPendingCount()
  reload()
  showUndo({
    itemId: result.itemId,
    logId: result.logId,
    message: `已记录使用 · 剩 ${quantityText(result.quantity, result.unit)}`
  })
}

function onInboundDone(): void {
  catalog.markItemsDirty()
  restockStore.refreshPendingCount()
  reload()
}

function onRestockDone(): void {
  restockStore.refreshPendingCount()
}

function openSheet(target: 'use' | 'inbound' | 'adjust' | 'discard' | 'expire' | 'move' | 'restock'): void {
  moreVisible.value = false
  if (!ensureLogin()) {
    return
  }
  if (target === 'use') {
    useVisible.value = true
  } else if (target === 'inbound') {
    inboundVisible.value = true
  } else if (target === 'adjust') {
    adjustVisible.value = true
  } else if (target === 'discard') {
    discardVisible.value = true
  } else if (target === 'expire') {
    expireVisible.value = true
  } else if (target === 'move') {
    moveVisible.value = true
  } else {
    restockVisible.value = true
  }
}

function goEdit(): void {
  if (!detail.value) {
    return
  }
  moreVisible.value = false
  uni.navigateTo({ url: `/pkg-item/edit/index?mode=edit&id=${detail.value.id}` })
}

function goLogs(): void {
  if (!detail.value) {
    return
  }
  uni.navigateTo({ url: `/pkg-item/logs/index?id=${detail.value.id}` })
}

async function onArchive(): Promise<void> {
  if (!detail.value) {
    return
  }
  moreVisible.value = false
  const ok = await confirm('归档后物品不可使用或入库，可在已归档列表中恢复。确定归档吗？', '归档物品')
  if (!ok) {
    return
  }
  try {
    await archiveItem(detail.value.id)
    toast('已归档', 'success')
    restockStore.refreshPendingCount()
    afterWrite()
  } catch (err) {
    toastError(err, '归档失败')
  }
}

async function onRestore(): Promise<void> {
  if (!detail.value) {
    return
  }
  try {
    await restoreItem(detail.value.id)
    toast('已恢复', 'success')
    afterWrite()
  } catch (err) {
    toastError(err, '恢复失败')
  }
}

async function onDelete(): Promise<void> {
  if (!detail.value) {
    return
  }
  moreVisible.value = false
  const ok = await confirm('删除后不可恢复，相关补货项也会取消。确定删除吗？', '删除物品', '删除')
  if (!ok) {
    return
  }
  try {
    await deleteItem(detail.value.id)
    catalog.markItemsDirty()
    catalog.markLocationsDirty()
    restockStore.refreshPendingCount()
    toast('已删除', 'success')
    setTimeout(() => uni.navigateBack(), 400)
  } catch (err) {
    toastError(err, '删除失败')
  }
}

onLoad((query) => {
  itemId.value = Number(query?.id || 0)
})

onShow(reload)
</script>

<template>
  <view class="page detail-page">
    <view v-if="loading" class="loading-tip">加载中…</view>
    <error-state v-else-if="error && !detail" :message="error" @retry="reload" />
    <template v-else-if="detail">
      <view class="hero card">
        <view class="hero-head">
          <category-icon :icon="iconName" size="lg" />
          <view class="hero-title">
            <view class="hero-name-row">
              <text class="hero-name">{{ detail.name }}</text>
              <status-pill :state="detail.stockState" />
            </view>
            <text class="hero-sub">{{ detail.categoryName }}<text v-if="detail.brand"> · {{ detail.brand }}</text></text>
          </view>
        </view>
        <view class="quantity-row">
          <text class="quantity">{{ quantityText(detail.quantity, '') }}</text>
          <text class="unit">{{ detail.unit }}</text>
        </view>
        <view class="hero-tags">
          <text v-if="expiry.state !== 'none'" class="tag" :class="expiry.state">{{ expiry.text }}</text>
          <text v-if="detail.status === 'ARCHIVED'" class="tag archived">已归档</text>
        </view>
      </view>

      <view class="card">
        <view class="form-item" @tap="detail.status === 'ACTIVE' ? openSheet('move') : undefined">
          <text class="form-label">存放位置</text>
          <view class="form-value loc-crumb-wrap">
            <template v-if="locationSegments.length > 0">
              <uni-icons type="home-filled" size="15" color="#2fa36b" />
              <template v-for="(seg, idx) in locationSegments" :key="idx">
                <text class="loc-sep">›</text>
                <text class="loc-seg" :class="{ leaf: idx === locationSegments.length - 1 }">{{ seg }}</text>
              </template>
            </template>
            <text v-else class="loc-empty">未指定位置</text>
          </view>
          <uni-icons v-if="detail.status === 'ACTIVE'" type="right" size="14" color="#9aa9a1" />
        </view>
        <view v-if="detail.minQuantity > 0" class="form-item">
          <text class="form-label">最低库存</text>
          <text class="form-value">{{ quantityText(detail.minQuantity, detail.unit) }}</text>
        </view>
        <view v-if="detail.targetQuantity > 0" class="form-item">
          <text class="form-label">目标库存</text>
          <text class="form-value">{{ quantityText(detail.targetQuantity, detail.unit) }}</text>
        </view>
        <view class="form-item">
          <text class="form-label">默认使用量</text>
          <text class="form-value">{{ quantityText(detail.defaultUsageAmount, detail.unit) }}</text>
        </view>
        <view v-if="detail.note" class="note-row">
          <text class="form-label">备注</text>
          <text class="note-text">{{ detail.note }}</text>
        </view>
      </view>

      <view v-if="hasPurchaseInfo" class="card">
        <text class="card-title">购买与保质期</text>
        <view v-if="detail.purchaseDate" class="form-item">
          <text class="form-label">购买日期</text>
          <text class="form-value">{{ formatDate(detail.purchaseDate) }}</text>
        </view>
        <view v-if="detail.purchasePrice !== null" class="form-item">
          <text class="form-label">购买价格</text>
          <text class="form-value">¥{{ formatMoney(detail.purchasePrice) }}</text>
        </view>
        <view v-if="detail.productionDate" class="form-item">
          <text class="form-label">生产日期</text>
          <text class="form-value">{{ formatDate(detail.productionDate) }}</text>
        </view>
        <view v-if="detail.expiryDate" class="form-item">
          <text class="form-label">到期日期</text>
          <text class="form-value">{{ formatDate(detail.expiryDate) }}</text>
        </view>
        <view v-if="detail.openedDate" class="form-item">
          <text class="form-label">开封日期</text>
          <text class="form-value">{{ formatDate(detail.openedDate) }}</text>
        </view>
      </view>

      <view class="card">
        <view class="card-title-row">
          <text class="card-title">最近库存流水</text>
          <text v-if="detail.recentLogs.length" class="card-link" @tap="goLogs">更多</text>
        </view>
        <view v-if="detail.recentLogs.length === 0" class="muted log-empty">暂无库存记录</view>
        <view v-for="log in detail.recentLogs" :key="log.id" class="log-row">
          <view class="log-main">
            <text class="log-action">{{ LOG_ACTION_TEXT[log.action] || log.action }}</text>
            <text class="log-time">{{ formatRelative(log.createdAt) }}</text>
          </view>
          <text class="log-delta" :class="{ minus: log.afterQuantity < log.beforeQuantity }">
            {{ log.beforeQuantity }} → {{ log.afterQuantity }}
          </text>
        </view>
      </view>

      <view v-if="detail.status === 'ACTIVE'" class="bottom-bar">
        <view class="btn btn-secondary bottom-btn" @tap="useVisible = true">使用</view>
        <view class="btn btn-primary bottom-btn main" @tap="inboundVisible = true">入库</view>
        <view class="more-btn" @tap="moreVisible = true">
          <uni-icons type="more-filled" size="22" color="#16241c" />
        </view>
      </view>
      <view v-else class="bottom-bar">
        <view class="btn btn-primary bottom-btn" @tap="onRestore">恢复物品</view>
      </view>

      <bottom-sheet v-model:visible="moreVisible" title="更多操作">
        <view class="menu-sheet">
          <view class="menu-row" @tap="openSheet('adjust')">
            <text class="menu-label">调整库存</text>
          </view>
          <view class="menu-row" @tap="openSheet('discard')">
            <text class="menu-label">丢弃物品</text>
          </view>
          <view v-if="detail.expiryDate" class="menu-row" @tap="openSheet('expire')">
            <text class="menu-label">过期处理</text>
          </view>
          <view class="menu-row" @tap="openSheet('restock')">
            <text class="menu-label">加入补货</text>
          </view>
          <view class="menu-row" @tap="goEdit">
            <text class="menu-label">编辑物品</text>
          </view>
          <view class="menu-row" @tap="onArchive">
            <text class="menu-label">归档物品</text>
          </view>
          <view v-if="canDelete" class="menu-row" @tap="onDelete">
            <text class="menu-label danger">删除物品</text>
          </view>
        </view>
      </bottom-sheet>

      <use-sheet
        v-model:visible="useVisible"
        :item="detail"
        :default-amount="detail.defaultUsageAmount"
        @done="onUsageDone"
      />
      <inbound-sheet v-model:visible="inboundVisible" :item="detail" @done="onInboundDone" />
      <adjust-sheet v-model:visible="adjustVisible" :item="detail" @done="afterWrite" />
      <discard-sheet v-model:visible="discardVisible" :item="detail" @done="afterWrite" />
      <expire-sheet v-model:visible="expireVisible" :item="detail" @done="afterWrite" />
      <move-sheet
        v-model:visible="moveVisible"
        :item-id="detail.id"
        :item-name="detail.name"
        :current-location-id="detail.locationId"
        @done="afterWrite"
      />
      <restock-add-sheet v-model:visible="restockVisible" :item="detail" @done="onRestockDone" />
      <undo-bar :visible="undoState.visible" :message="undoState.message" @undo="undo" />
    </template>
  </view>
</template>

<style scoped lang="scss">
.detail-page {
  padding-top: 24rpx;
  padding-bottom: 200rpx;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 80rpx 0;
}

.hero {
  padding: 32rpx 28rpx;
}

.hero-head {
  display: flex;
  align-items: flex-start;
}

.hero-title {
  flex: 1;
  min-width: 0;
  margin-left: 24rpx;
}

.hero-name-row {
  display: flex;
  align-items: center;
}

.hero-name {
  font-size: 38rpx;
  font-weight: 700;
  color: $ink;
  max-width: 320rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.hero-sub {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: $ink2;
}

.quantity-row {
  display: flex;
  align-items: baseline;
  margin-top: 28rpx;
}

.quantity {
  font-size: 64rpx;
  font-weight: 700;
  color: $ink;
  line-height: 1.1;
}

.unit {
  font-size: 26rpx;
  color: $ink2;
  margin-left: 8rpx;
}

.hero-tags {
  display: flex;
  margin-top: 12rpx;
}

.tag {
  font-size: 22rpx;
  padding: 4rpx 14rpx;
  border-radius: $radius-pill;
  margin-right: 12rpx;
}

.tag.soon {
  background: $amber-l;
  color: #c9762a;
}

.tag.expired {
  background: $red-l;
  color: #d04b4b;
}

.tag.archived {
  background: $line;
  color: $ink2;
}

.note-row {
  padding: 20rpx 0;
}

.loc-crumb-wrap {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  margin-right: 8rpx;
}

.loc-sep {
  margin: 0 6rpx;
  font-size: 24rpx;
  color: $ink3;
}

.loc-seg {
  font-size: 26rpx;
  color: $ink2;
}

.loc-seg.leaf {
  color: $green-d;
  font-weight: 600;
}

.loc-empty {
  font-size: 26rpx;
  color: $ink3;
}

.note-text {
  display: block;
  margin-top: 8rpx;
  font-size: 26rpx;
  color: $ink2;
  line-height: 1.6;
}

.card-title {
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
}

.card-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.card-link {
  font-size: 24rpx;
  color: $green-d;
  padding: 8rpx 0;
}

.log-empty {
  padding: 24rpx 0 8rpx;
}

.log-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 0;
  border-bottom: 1px solid $line;
}

.log-row:last-child {
  border-bottom: none;
}

.log-main {
  display: flex;
  align-items: center;
}

.log-action {
  font-size: 26rpx;
  color: $ink;
}

.log-time {
  margin-left: 16rpx;
  font-size: 22rpx;
  color: $ink3;
}

.log-delta {
  font-size: 26rpx;
  color: $green-d;
}

.log-delta.minus {
  color: $amber;
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  background: $card;
  box-shadow: 0 -4rpx 20rpx rgba(28, 74, 54, 0.06);
  z-index: 40;
}

.bottom-btn {
  flex: 1;
  height: 88rpx;
}

.bottom-btn.main {
  margin-left: 16rpx;
  flex: 1.4;
}

.more-btn {
  width: 88rpx;
  height: 88rpx;
  margin-left: 16rpx;
  border-radius: 50%;
  background: $bg;
  display: flex;
  align-items: center;
  justify-content: center;
}

.menu-sheet {
  padding-bottom: 12rpx;
}

.menu-row {
  min-height: 96rpx;
  display: flex;
  align-items: center;
  border-bottom: 1px solid $line;
}

.menu-row:last-child {
  border-bottom: none;
}

.menu-label {
  font-size: 28rpx;
  color: $ink;
}

.menu-label.danger {
  color: $red;
}
</style>
