<script setup lang="ts">
import ListSkeleton from '@/components/ListSkeleton.vue'
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { listItems } from '@/api/item'
import { batchCreateRestock } from '@/api/restock'
import type { ItemSummary } from '@/types/item'
import { ESSENTIAL_PACKS, type EssentialChecklistItem } from '@/utils/essentialPacks'
import { formatLocationPath } from '@/utils/locationTree'
import { expiryInfo, quantityText } from '@/utils/format'
import { errorMessage, toast, toastError } from '@/utils/ui'
import { useRestockStore } from '@/stores/restock'
import CategoryIcon from '@/components/CategoryIcon.vue'
import ErrorState from '@/components/ErrorState.vue'

interface MatchedRow {
  entry: EssentialChecklistItem
  matchedItem: ItemSummary | null
  state: 'READY' | 'LOW' | 'EXPIRED' | 'MISSING'
}

const restockStore = useRestockStore()
const activePackKey = ref<'medicine' | 'emergency' | 'cleaning' | 'baby_pet'>('medicine')
const familyItems = ref<ItemSummary[]>([])
const selectedKeys = ref<string[]>([])
const loading = ref(true)
const error = ref('')
const submitting = ref(false)

const currentPack = computed(
  () => ESSENTIAL_PACKS.find((p) => p.key === activePackKey.value) || ESSENTIAL_PACKS[0]
)

function findMatchingItem(entry: EssentialChecklistItem): ItemSummary | null {
  const candidates = [entry.name, ...entry.keywords].map((k) => k.toLowerCase())
  for (const item of familyItems.value) {
    const target = `${item.name} ${item.brand || ''}`.toLowerCase()
    if (candidates.some((kw) => target.includes(kw))) {
      return item
    }
  }
  return null
}

const rows = computed<MatchedRow[]>(() =>
  currentPack.value.items.map((entry) => {
    const matched = findMatchingItem(entry)
    if (!matched) {
      return { entry, matchedItem: null, state: 'MISSING' }
    }
    const exp = expiryInfo(matched.expiryDate, matched.openedDate, matched.openedShelfDays)
    if (exp.state === 'expired') {
      return { entry, matchedItem: matched, state: 'EXPIRED' }
    }
    if (matched.stockState === 'OUT' || matched.stockState === 'LOW') {
      return { entry, matchedItem: matched, state: 'LOW' }
    }
    return { entry, matchedItem: matched, state: 'READY' }
  })
)

const readyCount = computed(() => rows.value.filter((r) => r.state === 'READY').length)
const missingRows = computed(() => rows.value.filter((r) => r.state !== 'READY'))
const progressPercent = computed(() =>
  rows.value.length > 0 ? Math.round((readyCount.value / rows.value.length) * 100) : 0
)

async function loadAllItems(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const all: ItemSummary[] = []
    let page = 1
    let total = 0
    do {
      const res = await listItems({ page, size: 100 })
      total = res.total
      all.push(...res.list)
      page += 1
    } while (all.length < total && page <= 4)
    familyItems.value = all
    autoSelectMissing()
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}

function autoSelectMissing(): void {
  selectedKeys.value = rows.value
    .filter((r) => r.state !== 'READY')
    .map((r) => r.entry.key)
}

function switchPack(key: 'medicine' | 'emergency' | 'cleaning' | 'baby_pet'): void {
  if (activePackKey.value === key) return
  activePackKey.value = key
  autoSelectMissing()
}

function toggleKey(key: string): void {
  if (selectedKeys.value.includes(key)) {
    selectedKeys.value = selectedKeys.value.filter((k) => k !== key)
  } else {
    selectedKeys.value = [...selectedKeys.value, key]
  }
}

function toggleSelectAllMissing(): void {
  if (selectedKeys.value.length === missingRows.value.length) {
    selectedKeys.value = []
  } else {
    selectedKeys.value = missingRows.value.map((r) => r.entry.key)
  }
}

function goItemDetail(id: number): void {
  uni.navigateTo({ url: `/pkg-item/detail/index?id=${id}` })
}

async function addSelectedToRestock(): Promise<void> {
  if (submitting.value || selectedKeys.value.length === 0) {
    return
  }
  const chosen = rows.value.filter((r) => selectedKeys.value.includes(r.entry.key))
  if (!chosen.length) {
    return
  }
  submitting.value = true
  try {
    const payloads = chosen.map((r) =>
      r.matchedItem
        ? {
            itemId: r.matchedItem.id,
            quantity: r.entry.defaultQty,
            note: `常备清单补齐 · ${currentPack.value.title}`
          }
        : {
            name: r.entry.name,
            quantity: r.entry.defaultQty,
            unit: r.entry.unit,
            note: `常备清单补齐 · ${currentPack.value.title}`
          }
    )
    const res = await batchCreateRestock(payloads)
    await restockStore.refreshPendingCount()
    if (res.createdCount > 0) {
      toast(
        res.skippedCount > 0
          ? `已加入待买 ${res.createdCount} 项（${res.skippedCount} 项已在清单中）`
          : `已将 ${res.createdCount} 项加入待买清单`,
        'success'
      )
    } else {
      toast('所选物品均已在待买清单中')
    }
    selectedKeys.value = []
  } catch (err) {
    toastError(err, '加入补货清单失败')
  } finally {
    submitting.value = false
  }
}

onShow(loadAllItems)
</script>

<template>
  <view class="page checklist-page">
    <!-- 顶部 4 套清单切换卡片 -->
    <scroll-view scroll-x class="pack-tabs" :show-scrollbar="false">
      <view class="pack-tabs-inner">
        <view
          v-for="pack in ESSENTIAL_PACKS"
          :key="pack.key"
          class="pack-tab"
          :class="{ active: activePackKey === pack.key }"
          @tap="switchPack(pack.key)"
        >
          <category-icon :icon-key="pack.iconKey" size="xs" />
          <text class="pack-tab-title">{{ pack.title }}</text>
        </view>
      </view>
    </scroll-view>

    <list-skeleton v-if="loading" />
    <error-state v-else-if="error" :message="error" @retry="loadAllItems" />
    <template v-else>
      <!-- 备齐进度主卡 -->
      <view class="hero card">
        <view class="hero-top">
          <view class="hero-copy">
            <text class="hero-title">{{ currentPack.title }}</text>
            <text class="hero-sub">{{ currentPack.subtitle }}</text>
          </view>
          <view class="hero-score num-tabular">
            <text class="score-ready">{{ readyCount }}</text>
            <text class="score-total">/{{ rows.length }}</text>
          </view>
        </view>
        <view class="progress-track">
          <view class="progress-fill" :style="{ width: `${progressPercent}%` }" />
        </view>
        <view class="hero-foot">
          <text class="hero-hint">
            {{ missingRows.length === 0 ? '太棒了！本清单常备品家里已全部备齐' : `还有 ${missingRows.length} 项未备齐或库存不足` }}
          </text>
          <text v-if="missingRows.length > 0" class="select-link" @tap="toggleSelectAllMissing">
            {{ selectedKeys.length === missingRows.length ? '取消全选' : '全选缺项' }}
          </text>
        </view>
      </view>

      <!-- 清单明细列表 -->
      <view class="card list-card">
        <view
          v-for="row in rows"
          :key="row.entry.key"
          class="check-row"
          @tap="row.state === 'READY' && row.matchedItem ? goItemDetail(row.matchedItem.id) : toggleKey(row.entry.key)"
        >
          <!-- 左侧状态圈 / 勾选框 -->
          <view v-if="row.state === 'READY'" class="ready-badge">
            <uni-icons type="checkmarkempty" size="14" color="#226042" />
          </view>
          <view
            v-else
            class="missing-check"
            :class="{ checked: selectedKeys.includes(row.entry.key) }"
          >
            <uni-icons
              v-if="selectedKeys.includes(row.entry.key)"
              type="checkmarkempty"
              size="14"
              color="#ffffff"
            />
          </view>

          <view class="row-main">
            <view class="row-head">
              <text class="row-name">{{ row.entry.name }}</text>
              <text v-if="row.state === 'READY'" class="tag ready">已备齐</text>
              <text v-else-if="row.state === 'EXPIRED'" class="tag expired">已过期需换</text>
              <text v-else-if="row.state === 'LOW'" class="tag low">
                {{ row.matchedItem?.stockState === 'OUT' ? '家里缺货' : '库存偏低' }}
              </text>
              <text v-else class="tag missing">未登记</text>
            </view>

            <text v-if="row.matchedItem" class="row-loc num-tabular" @tap.stop="goItemDetail(row.matchedItem.id)">
              📍 {{ formatLocationPath(row.matchedItem.locationPath, row.matchedItem.locationName) }}
              · 现有 {{ quantityText(row.matchedItem.quantity, row.matchedItem.unit) }}
            </text>
            <text v-else class="row-tip">{{ row.entry.tip }}</text>
          </view>

          <text v-if="row.state !== 'READY'" class="suggest-qty num-tabular">
            +{{ row.entry.defaultQty }}{{ row.entry.unit }}
          </text>
          <uni-icons v-else type="right" size="14" color="#9c9488" />
        </view>
      </view>

      <!-- 吸底一键加待买栏 -->
      <view v-if="selectedKeys.length > 0" class="bottom-bar">
        <text class="bottom-count num-tabular">已选 {{ selectedKeys.length }} 项缺失常备品</text>
        <view
          class="btn btn-primary bottom-btn num-tabular"
          :class="{ disabled: submitting }"
          @tap="addSelectedToRestock"
        >
          {{ submitting ? '添加中…' : `一键加入待买 (${selectedKeys.length})` }}
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.checklist-page {
  padding-top: 20rpx;
  padding-bottom: 180rpx;
}

.pack-tabs {
  width: 100%;
  white-space: nowrap;
  margin-bottom: 20rpx;
}

.pack-tabs-inner {
  display: inline-flex;
  gap: 14rpx;
}

.pack-tab {
  display: inline-flex;
  align-items: center;
  height: 68rpx;
  padding: 0 24rpx;
  border-radius: $radius-pill;
  background: $card;
  border: $border-card;
  flex-shrink: 0;
}

.pack-tab.active {
  background: $green-l;
  border-color: $green;
}

.pack-tab-title {
  margin-left: 10rpx;
  font-size: 25rpx;
  color: $ink2;
}

.pack-tab.active .pack-tab-title {
  color: $green-d;
  font-weight: 600;
}

.loading-tip {
  text-align: center;
  padding: 80rpx 0;
  font-size: 24rpx;
  color: $ink3;
}

.hero {
  padding: 28rpx;
  background: linear-gradient(180deg, $surface-subtle 0%, $card 68%);
}

.hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.hero-copy {
  flex: 1;
  min-width: 0;
  margin-right: 16rpx;
}

.hero-title {
  display: block;
  font-size: 34rpx;
  font-weight: 700;
  color: $ink;
}

.hero-sub {
  display: block;
  margin-top: 6rpx;
  font-size: 23rpx;
  color: $ink2;
}

.hero-score {
  display: flex;
  align-items: baseline;
}

.score-ready {
  font-size: 46rpx;
  font-weight: 700;
  color: $green-d;
}

.score-total {
  font-size: 24rpx;
  color: $ink3;
  margin-left: 2rpx;
}

.progress-track {
  height: 14rpx;
  border-radius: $radius-pill;
  background: $line;
  overflow: hidden;
  margin-top: 22rpx;
}

.progress-fill {
  height: 100%;
  border-radius: $radius-pill;
  background: $green;
  transition: width 0.25s ease;
}

.hero-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14rpx;
}

.hero-hint {
  font-size: 22rpx;
  color: $ink2;
}

.select-link {
  font-size: 23rpx;
  font-weight: 600;
  color: $green-d;
}

.list-card {
  margin-top: 20rpx;
  padding: 8rpx 26rpx;
}

.check-row {
  display: flex;
  align-items: center;
  padding: 22rpx 0;
  border-bottom: 1px solid $line;
}

.check-row:last-child {
  border-bottom: none;
}

.ready-badge {
  width: 44rpx;
  height: 44rpx;
  border-radius: 50%;
  background: $green-l;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.missing-check {
  width: 44rpx;
  height: 44rpx;
  border-radius: 50%;
  border: 2rpx solid $ink3;
  background: $card;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.missing-check.checked {
  background: $green;
  border-color: $green;
}

.row-main {
  flex: 1;
  min-width: 0;
  margin: 0 18rpx;
}

.row-head {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.row-name {
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
}

.tag {
  font-size: 19rpx;
  font-weight: 600;
  padding: 2rpx 12rpx;
  border-radius: $radius-pill;
}

.tag.ready {
  background: $green-l;
  color: $green-d;
}

.tag.low {
  background: $amber-l;
  color: $amber;
}

.tag.expired {
  background: $red-l;
  color: $red;
}

.tag.missing {
  background: $surface-subtle;
  color: $ink3;
}

.row-loc {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: $green-d;
}

.row-tip {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: $ink3;
}

.suggest-qty {
  font-size: 23rpx;
  font-weight: 600;
  color: $terra;
  flex-shrink: 0;
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  background: $card;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 -4rpx 20rpx rgba(51, 43, 32, 0.07);
  z-index: 30;
}

.bottom-count {
  font-size: 25rpx;
  color: $ink2;
}

.bottom-btn {
  width: 340rpx;
  height: 86rpx;
  font-size: 27rpx;
}
</style>
