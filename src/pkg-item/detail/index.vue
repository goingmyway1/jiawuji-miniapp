<script setup lang="ts">
import { itemArt } from '@/utils/itemArt'
import ListSkeleton from '@/components/ListSkeleton.vue'
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import {
  archiveItem,
  deleteItem,
  getItem,
  markItemOpened,
  replaceItem,
  restoreItem
} from '@/api/item'
import type { CommandResult, ItemDetail } from '@/types/item'
import { LOG_ACTION_TEXT, PAO_SHELF_PRESETS } from '@/utils/constants'
import {
  computeEffectiveExpiryDate,
  expiryInfo,
  formatDate,
  formatMoney,
  formatRelative,
  quantityText,
  replaceCycleInfo,
  todayString
} from '@/utils/format'
import { ensureLogin } from '@/utils/authGuard'
import { useIdempotentSubmit } from '@/composables/useIdempotentSubmit'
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

// PAO 开封快捷弹窗
const paoVisible = ref(false)
const paoDays = ref<number | null>(30)
const paoSaving = ref(false)

// 周期换新快捷弹窗
const replaceVisible = ref(false)
const deductSpare = ref(false)
const replaceDate = ref('')
const retryReplace = ref(false)
const { submitting: replaceSaving, submit: submitReplace, reset: resetReplace } = useIdempotentSubmit(
  () => [detail.value?.id, replaceDate.value, deductSpare.value]
)

const { state: undoState, show: showUndo, undo } = useUndo(() => {
  catalog.markItemsDirty()
  restockStore.refreshPendingCount()
  reload()
})

const artwork = computed(() => itemArt(detail.value?.name || ''))
const categoryKey = computed(() => {
  if (!detail.value) {
    return 'other'
  }
  const category = catalog.categories.find((item) => item.id === detail.value!.categoryId)
  return category?.iconKey || 'other'
})

const expiry = computed(() =>
  expiryInfo(
    detail.value?.expiryDate,
    detail.value?.openedDate,
    detail.value?.openedShelfDays
  )
)

const effectiveExpiry = computed(() =>
  computeEffectiveExpiryDate(
    detail.value?.expiryDate,
    detail.value?.openedDate,
    detail.value?.openedShelfDays
  )
)

const replaceCycle = computed(() =>
  replaceCycleInfo(
    detail.value?.enableReplaceAlert,
    detail.value?.lastReplacedDate,
    detail.value?.replaceCycleDays
  )
)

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

const waterPercent = computed(() => {
  if (!detail.value) return 0
  const qty = Math.max(0, Number(detail.value.quantity || 0))
  const min = Math.max(0, Number(detail.value.minQuantity || 0))
  const target = Math.max(0, Number(detail.value.targetQuantity || 0))
  if (min <= 0 && target <= 0) return 0
  const denom = Math.max(target, min * 2, qty, 1)
  return Math.min(100, Math.round((qty / denom) * 100))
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

function openPaoSheet(): void {
  if (!ensureLogin() || !detail.value) {
    return
  }
  paoDays.value = detail.value.openedShelfDays || 30
  paoVisible.value = true
}

async function confirmMarkOpened(): Promise<void> {
  if (!detail.value || paoSaving.value) {
    return
  }
  paoSaving.value = true
  try {
    detail.value = await markItemOpened(detail.value.id, {
      openedDate: todayString(),
      openedShelfDays: paoDays.value
    })
    catalog.markItemsDirty()
    paoVisible.value = false
    toast('已记录今日开封', 'success')
  } catch (err) {
    toastError(err, '标记开封失败')
  } finally {
    paoSaving.value = false
  }
}

function openReplaceSheet(): void {
  if (!ensureLogin() || !detail.value) {
    return
  }
  if (!retryReplace.value) {
    replaceDate.value = todayString()
    deductSpare.value = Number(detail.value.quantity || 0) >= 1
  }
  replaceVisible.value = true
}

async function confirmReplace(): Promise<void> {
  if (!detail.value || replaceSaving.value) {
    return
  }
  const id = detail.value.id
  try {
    detail.value = await submitReplace(key => replaceItem(id, {
      replacedDate: replaceDate.value,
      deductStock: deductSpare.value
    }, key))
    retryReplace.value = false
    catalog.markItemsDirty()
    restockStore.refreshPendingCount()
    replaceVisible.value = false
    toast('已完成换新并重置周期', 'success')
  } catch (err) {
    retryReplace.value = err instanceof ApiError && err.code < 0
    if (!retryReplace.value) resetReplace()
    toastError(err, '记录换新失败')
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
    undoRemainingMs: result.undoRemainingMs,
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
    <list-skeleton v-if="loading" />
    <error-state v-else-if="error && !detail" :message="error" @retry="reload" />
    <template v-else-if="detail">
      <!-- 顶部主卡 -->
      <view class="hero card" :style="artwork ? { background: 'linear-gradient(135deg,' + artwork.bg + ',#fff 75%)' } : {}">
        <view class="hero-head">
          <image v-if="artwork" class="product-art" :src="artwork.uri" mode="aspectFit" />
          <category-icon v-else :icon-key="categoryKey" size="lg" />

          <view class="hero-title">
            <view class="hero-name-row">
              <text class="hero-name">{{ detail.name }}</text>
              <status-pill :state="detail.stockState" />
            </view>
            <text class="hero-sub">
              {{ detail.categoryName }}
              <text v-if="detail.brand"> · {{ detail.brand }}</text>
              <text v-if="detail.specification"> · {{ detail.specification }}</text>
            </text>
          </view>
        </view>

        <view class="quantity-row">
          <text class="stock-caption">当前库存</text>
          <text class="quantity num-tabular">{{ quantityText(detail.quantity, '') }}</text>
          <text class="unit">{{ detail.unit }}</text>
        </view>

        <view v-if="detail.minQuantity > 0 || detail.targetQuantity > 0" class="hero-water">
          <view class="hero-water-track">
            <view
              class="hero-water-fill"
              :class="detail.stockState.toLowerCase()"
              :style="{ width: `${waterPercent}%` }"
            />
          </view>
          <text class="hero-water-label num-tabular">
            安全线 {{ quantityText(detail.minQuantity, detail.unit) }}
            <text v-if="detail.targetQuantity > 0"> · 目标 {{ quantityText(detail.targetQuantity, detail.unit) }}</text>
          </text>
        </view>

        <view class="hero-tags">
          <text v-if="expiry.state !== 'none'" class="tag num-tabular" :class="expiry.state">{{ expiry.text }}</text>
          <text v-if="detail.status === 'ARCHIVED'" class="tag archived">已归档</text>
          <view
            v-if="detail.status === 'ACTIVE' && !detail.openedDate"
            class="open-quick-pill"
            @tap="openPaoSheet"
          >
            + 标记今日开封
          </view>
        </view>
      </view>

      <!-- 耗材定期换新进度卡 -->
      <view v-if="replaceCycle.active" class="card replace-card">
        <view class="replace-head">
          <view>
            <text class="card-title">耗材换新周期</text>
            <text class="replace-sub num-tabular">
              建议每 {{ detail.replaceCycleDays }} 天更换 · 上次 {{ formatDate(detail.lastReplacedDate) }}
            </text>
          </view>
          <view
            v-if="detail.status === 'ACTIVE'"
            class="btn btn-secondary btn-sm"
            @tap="openReplaceSheet"
          >
            今日已换新
          </view>
        </view>
        <view class="replace-track">
          <view
            class="replace-fill"
            :class="{ overdue: replaceCycle.overdue, warn: replaceCycle.dueSoon }"
            :style="{ width: `${replaceCycle.ratio}%` }"
          />
        </view>
        <view class="replace-foot">
          <text class="replace-status num-tabular" :class="{ overdue: replaceCycle.overdue }">
            {{ replaceCycle.text }}
          </text>
          <text class="replace-next num-tabular">下次：{{ replaceCycle.nextDate }}</text>
        </view>
      </view>

      <!-- 存放位置与库存参数 -->
      <view class="card">
        <view class="form-item" @tap="detail.status === 'ACTIVE' ? openSheet('move') : undefined">
          <text class="form-label">存放位置</text>
          <view class="form-value loc-crumb-wrap">
            <template v-if="locationSegments.length > 0">
              <uni-icons type="location-filled" size="15" color="#2f7d57" />
              <template v-for="(seg, idx) in locationSegments" :key="idx">
                <text v-if="idx > 0" class="loc-sep">›</text>
                <text class="loc-seg" :class="{ first: idx === 0, leaf: idx === locationSegments.length - 1 }">{{ seg }}</text>
              </template>
            </template>
            <text v-else class="loc-empty">未指定位置</text>
          </view>
          <uni-icons v-if="detail.status === 'ACTIVE'" type="right" size="14" color="#9c9488" />
        </view>
        <view class="form-item">
          <text class="form-label">默认使用量</text>
          <text class="form-value num-tabular">{{ quantityText(detail.defaultUsageAmount, detail.unit) }}</text>
        </view>
        <view v-if="detail.note" class="note-row">
          <text class="form-label">备注</text>
          <text class="note-text">{{ detail.note }}</text>
        </view>
      </view>

      <!-- 购买与保质期（含开封 PAO） -->
      <view class="card">
        <view class="card-title-row">
          <text class="card-title">保质期与购买信息</text>
          <text v-if="detail.status === 'ACTIVE'" class="card-link" @tap="openPaoSheet">
            {{ detail.openedDate ? '修改开封期' : '标记开封' }}
          </text>
        </view>
        <view class="date-track">
          <view v-if="detail.productionDate" class="milestone">
            <text>生产</text><text>{{ formatDate(detail.productionDate) }}</text>
          </view>
          <view v-if="detail.purchaseDate" class="milestone">
            <text>购买</text><text>{{ formatDate(detail.purchaseDate) }}</text>
          </view>
          <view v-if="detail.openedDate" class="milestone">
            <text>开封<text v-if="detail.openedShelfDays"> · {{ detail.openedShelfDays }} 天内用完</text></text>
            <text>{{ formatDate(detail.openedDate) }}</text>
          </view>
          <view v-if="effectiveExpiry.effectiveDate" class="milestone deadline">
            <text>{{ effectiveExpiry.byPao ? '开封后到期' : '包装到期' }}</text>
            <text>{{ formatDate(effectiveExpiry.effectiveDate) }}</text>
          </view>
        </view>
        <view v-if="detail.purchasePrice !== null" class="form-item">
          <text class="form-label">购买价格</text>
          <text class="form-value num-tabular">¥{{ formatMoney(detail.purchasePrice) }}</text>
        </view>
        <view
          v-if="!effectiveExpiry.effectiveDate && !detail.openedDate && !detail.productionDate && !detail.purchaseDate && detail.purchasePrice === null"
          class="muted log-empty"
        >
          暂未设置保质期或购买信息，可点击右上角「标记开封」或编辑补充
        </view>
      </view>

      <!-- 最近库存流水 -->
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
          <text class="log-delta num-tabular" :class="{ minus: log.afterQuantity < log.beforeQuantity }">
            {{ log.beforeQuantity }} → {{ log.afterQuantity }}
          </text>
        </view>
      </view>

      <!-- 吸底操作栏 -->
      <view v-if="detail.status === 'ACTIVE'" class="bottom-bar">
        <view class="btn btn-secondary bottom-btn" @tap="useVisible = true">使用</view>
        <view class="btn btn-primary bottom-btn main" @tap="inboundVisible = true">入库</view>
        <view class="more-btn" @tap="moreVisible = true">
          <uni-icons type="more-filled" size="22" color="#27241f" />
        </view>
      </view>
      <view v-else class="bottom-bar">
        <view class="btn btn-primary bottom-btn" @tap="onRestore">恢复物品</view>
      </view>

      <!-- 更多操作抽屉 -->
      <bottom-sheet v-if="moreVisible" v-model:visible="moreVisible" title="更多操作">
        <view class="menu-sheet">
          <view class="menu-row" @tap="goEdit">
            <text class="menu-label">编辑物品信息</text>
          </view>
          <view class="menu-row" @tap="openSheet('adjust')">
            <text class="menu-label">盘点调整库存</text>
          </view>
          <view class="menu-row" @tap="openSheet('restock')">
            <text class="menu-label">加入待买清单</text>
          </view>
          <view class="menu-row" @tap="openSheet('discard')">
            <text class="menu-label">丢弃物品</text>
          </view>
          <view v-if="effectiveExpiry.effectiveDate" class="menu-row" @tap="openSheet('expire')">
            <text class="menu-label">过期处理</text>
          </view>
          <view class="menu-row" @tap="onArchive">
            <text class="menu-label">归档物品</text>
          </view>
          <view v-if="canDelete" class="menu-row" @tap="onDelete">
            <text class="menu-label danger">删除物品</text>
          </view>
        </view>
      </bottom-sheet>

      <!-- 标记今日开封 PAO 弹窗 -->
      <bottom-sheet v-if="paoVisible" v-model:visible="paoVisible" title="标记今日开封">
        <view class="pao-sheet">
          <text class="pao-desc">牛奶、酱料、护肤品等开封后容易变质，选择开封后需要在多少天内用完：</text>
          <view class="pao-grid">
            <view
              v-for="p in PAO_SHELF_PRESETS"
              :key="p.days"
              class="pao-option"
              :class="{ active: paoDays === p.days }"
              @tap="paoDays = p.days"
            >
              <text class="pao-option-title">{{ p.label }}内</text>
              <text class="pao-option-sub num-tabular">{{ p.days }} 天</text>
            </view>
            <view
              class="pao-option"
              :class="{ active: paoDays === null }"
              @tap="paoDays = null"
            >
              <text class="pao-option-title">仅记开封日</text>
              <text class="pao-option-sub">不限天数</text>
            </view>
          </view>
        </view>
        <template #footer>
          <view class="btn btn-primary" :class="{ disabled: paoSaving }" @tap="confirmMarkOpened">
            {{ paoSaving ? '保存中…' : '确认今日开封' }}
          </view>
        </template>
      </bottom-sheet>

      <!-- 今日换新确认弹窗 -->
      <bottom-sheet v-if="replaceVisible" v-model:visible="replaceVisible" :closable="!replaceSaving" title="耗材换新打卡">
        <view class="replace-sheet">
          <text class="pao-desc">
            {{ retryReplace ? '上次提交结果未知，重试会核对原记录，不会重复扣减。' : '将上次换新日更新为 ' + replaceDate + '，并重新开始 ' + detail.replaceCycleDays + ' 天倒计时。' }}
          </text>
          <view v-if="detail.quantity >= 1" class="deduct-row">
            <view class="deduct-copy">
              <text class="deduct-title">同时扣减 1 {{ detail.unit }}备用库存</text>
              <text class="deduct-sub num-tabular">当前库存 {{ quantityText(detail.quantity, detail.unit) }}</text>
            </view>
            <switch :disabled="replaceSaving || retryReplace" :checked="deductSpare" color="#2f7d57" @change="deductSpare = $event.detail.value" />
          </view>
        </view>
        <template #footer>
          <view class="btn btn-primary" :class="{ disabled: replaceSaving }" @tap="confirmReplace">
            {{ replaceSaving ? '处理中…' : retryReplace ? '重试上次换新' : '确认已完成换新' }}
          </view>
        </template>
      </bottom-sheet>

      <use-sheet
        v-if="useVisible" v-model:visible="useVisible"
        :item="detail"
        :default-amount="detail.defaultUsageAmount"
        @done="onUsageDone"
      />
      <inbound-sheet v-if="inboundVisible" v-model:visible="inboundVisible" :item="detail" @done="onInboundDone" />
      <adjust-sheet v-if="adjustVisible" v-model:visible="adjustVisible" :item="detail" @done="afterWrite" />
      <discard-sheet v-if="discardVisible" v-model:visible="discardVisible" :item="detail" @done="afterWrite" />
      <expire-sheet v-if="expireVisible" v-model:visible="expireVisible" :item="detail" @done="afterWrite" />
      <move-sheet
        v-if="moveVisible" v-model:visible="moveVisible"
        :item-id="detail.id"
        :item-name="detail.name"
        :current-location-id="detail.locationId"
        @done="afterWrite"
      />
      <restock-add-sheet v-if="restockVisible" v-model:visible="restockVisible" :item="detail" @done="onRestockDone" />
      <undo-bar above-actions :log-id="undoState.logId" :duration-ms="undoState.durationMs" :visible="undoState.visible" :message="undoState.message" @undo="undo" />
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
  align-items: center;
}

.hero-title {
  flex: 1;
  min-width: 0;
  margin-left: 24rpx;
}

.hero-name-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.hero-name {
  font-size: 38rpx;
  font-weight: 700;
  color: $ink;
  min-width: 0;
  word-break: break-all;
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
  margin-left: 10rpx;
}

.hero-water {
  margin-top: 16rpx;
}

.hero-water-track {
  width: 100%;
  height: 16rpx;
  border-radius: $radius-pill;
  background: #e6e4da;
  overflow: hidden;
}

.hero-water-fill {
  height: 100%;
  border-radius: $radius-pill;
  background: $green;
}

.hero-water-fill.low {
  background: $amber;
}

.hero-water-fill.out {
  background: $red;
}

.hero-water-label {
  display: block;
  margin-top: 8rpx;
  font-size: 21rpx;
  color: $ink3;
}

.hero-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 18rpx;
}

.tag {
  font-size: 22rpx;
  font-weight: 600;
  padding: 6rpx 18rpx;
  border-radius: $radius-pill;
}

.tag.soon {
  background: $amber-l;
  color: $amber;
}

.tag.opened {
  background: $terra-l;
  color: $terra;
}

.tag.expired {
  background: $red-l;
  color: $red;
}

.tag.archived {
  background: $line;
  color: $ink2;
}

.open-quick-pill {
  font-size: 22rpx;
  font-weight: 600;
  padding: 6rpx 20rpx;
  border-radius: $radius-pill;
  background: $surface-subtle;
  color: $terra;
  border: 1px solid $line;
}

.replace-card {
  background: linear-gradient(180deg, $surface-subtle 0%, $card 60%);
}

.replace-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.replace-sub {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: $ink2;
}

.replace-track {
  height: 12rpx;
  border-radius: $radius-pill;
  background: $line;
  overflow: hidden;
  margin-top: 20rpx;
}

.replace-fill {
  height: 100%;
  border-radius: $radius-pill;
  background: $green;
}

.replace-fill.warn {
  background: $amber;
}

.replace-fill.overdue {
  background: $red;
}

.replace-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12rpx;
}

.replace-status {
  font-size: 23rpx;
  font-weight: 600;
  color: $green-d;
}

.replace-status.overdue {
  color: $red;
}

.replace-next {
  font-size: 22rpx;
  color: $ink3;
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

.loc-seg.first {
  margin-left: 6rpx;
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
  font-weight: 600;
  color: $green-d;
  padding: 8rpx 0;
}

.highlight-date {
  font-weight: 600;
  color: $ink;
}

.pao-hint {
  font-size: 22rpx;
  color: $terra;
  font-weight: 500;
}

.log-empty {
  padding: 20rpx 0 8rpx;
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
  font-weight: 600;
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
  box-shadow: 0 -4rpx 20rpx rgba(51, 43, 32, 0.06);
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
  background: $surface-subtle;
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

.pao-sheet,
.replace-sheet {
  padding: 8rpx 0 20rpx;
}

.pao-desc {
  display: block;
  font-size: 25rpx;
  color: $ink2;
  line-height: 1.6;
  margin-bottom: 24rpx;
}

.pao-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.pao-option {
  width: calc(33.333% - 12rpx);
  padding: 20rpx 12rpx;
  border-radius: 22rpx;
  background: $surface-subtle;
  border: 1.5px solid transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-sizing: border-box;
}

.pao-option.active {
  background: $terra-l;
  border-color: $terra;
}

.pao-option-title {
  font-size: 26rpx;
  font-weight: 600;
  color: $ink;
}

.pao-option.active .pao-option-title {
  color: $terra;
}

.pao-option-sub {
  margin-top: 4rpx;
  font-size: 21rpx;
  color: $ink3;
}

.deduct-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22rpx 24rpx;
  background: $surface-subtle;
  border-radius: $radius-md;
}

.deduct-copy {
  flex: 1;
  min-width: 0;
  margin-right: 16rpx;
}

.deduct-title {
  display: block;
  font-size: 27rpx;
  font-weight: 600;
  color: $ink;
}

.deduct-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink3;
}
.product-art { width: 154rpx; height: 154rpx; flex: none; }
.stock-caption { color: $ink2; font-size: 25rpx; margin-right: 20rpx; }
.quantity-row, .hero-name-row { flex-wrap: wrap; }
.quantity { overflow-wrap: anywhere; }
.milestone {
  position: relative;
  display: flex;
  justify-content: space-between;
  gap: 16rpx;
  padding: 17rpx 0 17rpx 40rpx;
  font-size: 26rpx;
  color: $ink2;
}
.milestone::before {
  content: '';
  position: absolute;
  left: 8rpx;
  top: 50%;
  width: 14rpx;
  height: 14rpx;
  transform: translateY(-50%);
  border-radius: 50%;
  background: $green;
}
.milestone:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 14rpx;
  top: calc(50% + 10rpx);
  height: calc(100% - 20rpx);
  border-left: 2rpx solid #c9dfcf;
}
.milestone.deadline { color: $green-d; font-weight: 600; }
.milestone > text:last-child { flex-shrink: 0; }
</style>
