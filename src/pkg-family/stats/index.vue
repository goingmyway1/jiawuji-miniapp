<script setup lang="ts">
import { usageRing } from '@/utils/usageRing'
import ListSkeleton from '@/components/ListSkeleton.vue'
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getStatsOverview } from './api'
import type { StatsOverview, StatsRange } from '@/types/stats'
import { formatMoney } from '@/utils/format'
import { errorMessage } from '@/utils/ui'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'

const RANGE_OPTIONS: { value: StatsRange; label: string }[] = [
  { value: 'MONTH', label: '近一月' },
  { value: 'QUARTER', label: '近三月' },
  { value: 'YEAR', label: '近一年' }
]

const range = ref<StatsRange>('MONTH')
const overview = ref<StatsOverview | null>(null)
const loading = ref(true)
const error = ref('')
let requestId = 0

const ring = computed(() => overview.value && usageRing(overview.value.topItems, overview.value.selectedItemId))
const maxTrend = computed(() => {
  const values = overview.value?.trend.map((point) => Number(point.amount || 0)) || []
  return Math.max(1, ...values)
})

const maxRank = computed(() => {
  const counts = overview.value?.topItems.map((item) => item.count) || []
  return Math.max(1, ...counts)
})

const selectedIndex = computed(() => {
  const list = overview.value?.topItems || []
  const index = list.findIndex((item) => item.itemId === overview.value?.selectedItemId)
  return index < 0 ? 0 : index
})

async function load(itemId?: number): Promise<void> {
  const current = ++requestId
  loading.value = true
  error.value = ''
  try {
    const result = await getStatsOverview(range.value, itemId)
    if (current === requestId) {
      overview.value = result
    }
  } catch (err) {
    if (current === requestId) {
      error.value = errorMessage(err)
    }
  } finally {
    if (current === requestId) {
      loading.value = false
    }
  }
}

function switchRange(value: StatsRange): void {
  if (range.value === value) {
    return
  }
  range.value = value
  load()
}

function onItemChange(event: { detail: { value: string | number } }): void {
  const item = overview.value?.topItems[Number(event.detail.value)]
  if (item) {
    load(item.itemId)
  }
}

function barHeight(amount: number): string {
  const ratio = Number(amount || 0) / maxTrend.value
  return `${ratio > 0 ? Math.max(4, Math.round(ratio * 168)) : 0}rpx`
}

function rankWidth(count: number): string {
  return `${Math.max(6, Math.round((count / maxRank.value) * 100))}%`
}

onShow(() => {
  if (!overview.value) {
    load()
  }
})
</script>

<template>
  <view class="page stats-page">
    <view class="segmented">
      <view
        v-for="option in RANGE_OPTIONS"
        :key="option.value"
        class="segment"
        :class="{ active: range === option.value }"
        @tap="switchRange(option.value)"
      >
        {{ option.label }}
      </view>
    </view>

    <list-skeleton v-if="loading" />
    <error-state v-else-if="error" :message="error" @retry="load()" />
    <template v-else-if="overview">
      <view class="summary-grid">
        <view class="summary-card card">
          <text class="summary-label">家庭支出</text>
          <view class="summary-value-row">
            <text class="summary-symbol">¥</text>
            <text class="summary-value">{{ formatMoney(overview.spend) || '0.00' }}</text>
          </view>
          <text class="summary-tip">{{ overview.spendIncomplete ? '部分采购未记录金额' : '按已记录采购金额统计' }}</text>
        </view>
        <view class="summary-card card">
          <text class="summary-label">物品种类</text>
          <view class="summary-value-row">
            <text class="summary-value">{{ overview.itemCount }}</text>
            <text class="summary-unit">种</text>
          </view>
          <text class="summary-tip">当前在用的物品种类</text>
        </view>
      </view>

      <view class="card trend-card">
        <view class="card-head">
          <text class="card-title">消耗趋势</text>
          <picker
            v-if="overview.topItems.length"
            mode="selector"
            :range="overview.topItems"
            range-key="name"
            :value="selectedIndex"
            @change="onItemChange"
          >
            <view class="pick-item">
              <text>{{ overview.selectedItemName || '选择物品' }}</text>
              <uni-icons type="down" size="12" color="#226042" />
            </view>
          </picker>
        </view>
        <view v-if="ring" class="usage-summary">
          <view class="ring">
            <image class="ring-art" :src="ring.uri" mode="aspectFit" />
            <text class="ring-number">{{ ring.percent }}%</text>
          </view>
          <view class="ring-copy">
            <text class="ring-title">使用 {{ ring.count }} 次</text>
            <text class="ring-note">排行内物品共使用 {{ ring.total }} 次</text>
          </view>
        </view>
        <text v-if="overview.trend.length" class="trend-unit">消耗量（{{ overview.trendUnit || '单位未设置' }}）</text>
        <scroll-view v-if="overview.trend.length" class="chart" scroll-x>
          <view class="chart-inner">
            <view v-for="point in overview.trend" :key="point.bucket" class="bar-col">
              <view class="bar-area">
                <view class="bar" :style="{ height: barHeight(point.amount) }">
                  <text v-if="Number(point.amount) > 0" class="bar-value">{{ point.amount }}</text>
                </view>
              </view>
              <text class="bar-label">{{ point.label }}</text>
            </view>
          </view>
        </scroll-view>
        <empty-state v-else text="所选周期内暂无使用记录" />
      </view>

      <view v-if="overview.topItems.length" class="card rank-card">
        <text class="card-title">使用排行</text>
        <text class="rank-help">点选物品查看消耗趋势</text>
        <view class="rank-list">
          <view v-for="(item, index) in overview.topItems" :key="item.itemId" class="rank-row" :class="{ chosen: overview.selectedItemId === item.itemId }" @tap="load(item.itemId)">
            <text class="rank-index" :class="{ top: index < 3 }">{{ index + 1 }}</text>
            <view class="rank-main">
              <view class="rank-head">
                <text class="rank-name">{{ item.name }}</text>
                <text class="rank-count">{{ item.count }} 次</text>
              </view>
              <view class="rank-track">
                <view class="rank-fill" :style="{ width: rankWidth(item.count) }" />
              </view>
            </view>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.stats-page {
  padding-top: 20rpx;
  padding-bottom: 40rpx;
}

.segmented {
  display: flex;
  padding: 6rpx;
  background: $card;
  border-radius: $radius-pill;
  box-shadow: $shadow-card;
}

.segment {
  flex: 1;
  height: 64rpx;
  line-height: 64rpx;
  text-align: center;
  font-size: 26rpx;
  color: $ink2;
  border-radius: $radius-pill;
}

.segment.active {
  background: $green;
  color: $card;
  font-weight: 600;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 80rpx 0;
}

.summary-grid {
  display: flex;
  margin-top: 20rpx;
}

.summary-card {
  flex: 1;
  min-width: 0;
}

.summary-card:first-child { background: $green-l; }
.summary-card:first-child .summary-value { color: $green-d; }
.summary-card + .summary-card {
  margin-top: 0;
  background: $amber-l;
  margin-left: 20rpx;
}

.summary-label {
  font-size: 24rpx;
  color: $ink2;
}

.summary-value-row {
  display: flex;
  align-items: baseline;
  margin-top: 12rpx;
}

.summary-symbol {
  font-size: 26rpx;
  color: $ink;
  margin-right: 4rpx;
}

.summary-value {
  font-size: 40rpx;
  min-width: 0;
  overflow-wrap: anywhere;
  font-weight: 700;
  color: $ink;
  line-height: 1.1;
}

.summary-unit {
  margin-left: 6rpx;
  font-size: 22rpx;
  color: $ink3;
}

.summary-tip {
  display: block;
  margin-top: 10rpx;
  font-size: 20rpx;
  color: $ink3;
  line-height: 1.5;
}

.trend-card,
.rank-card {
  margin-top: 20rpx;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.card-title {
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
}

.pick-item {
  display: inline-flex;
  align-items: center;
  height: 56rpx;
  padding: 0 16rpx;
  background: $green-l;
  border-radius: $radius-pill;
  font-size: 23rpx;
  color: $green-d;
}

.pick-item text {
  margin-right: 6rpx;
  max-width: 200rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.trend-unit {
  display: block;
  margin-top: 8rpx;
  font-size: 21rpx;
  color: $ink3;
}

.chart {
  margin-top: 16rpx;
  width: 100%;
}

.chart-inner {
  display: flex;
  align-items: flex-end;
  padding-bottom: 8rpx;
}

.bar-col {
  min-width: 74rpx;
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.bar-area {
  height: 208rpx;
  display: flex;
  align-items: flex-end;
}

.bar {
  width: 28rpx;
  border-radius: 8rpx 8rpx 0 0;
  background: linear-gradient(180deg, $green, $green-d);
  position: relative;
}

.bar-value {
  position: absolute;
  top: -26rpx;
  left: 50%;
  transform: translateX(-50%);
  font-size: 21rpx;
  color: $ink3;
  white-space: nowrap;
}

.bar-label {
  margin-top: 8rpx;
  font-size: 18rpx;
  color: $ink3;
  white-space: nowrap;
}

.rank-list {
  margin-top: 12rpx;
}

.rank-row {
  display: flex;
  align-items: center;
  padding: 14rpx 0;
}

.rank-index {
  width: 40rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: $ink3;
  text-align: center;
}

.rank-index.top {
  color: $green-d;
}

.rank-main {
  flex: 1;
  min-width: 0;
  margin-left: 12rpx;
}

.rank-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.rank-name {
  font-size: 26rpx;
  color: $ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rank-count {
  margin-left: 12rpx;
  font-size: 22rpx;
  color: $ink3;
  flex-shrink: 0;
}

.rank-track {
  height: 12rpx;
  margin-top: 8rpx;
  background: $line;
  border-radius: 6rpx;
  overflow: hidden;
}

.rank-fill {
  height: 100%;
  border-radius: 6rpx;
  background: linear-gradient(90deg, $green, $green-d);
}
.usage-summary { display: flex; align-items: center; gap: 24rpx; margin-top: 18rpx; }
.ring { width: 142rpx; height: 142rpx; position: relative; flex: none; }
.ring-art { width: 100%; height: 100%; }
.ring-number {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  text-align: center;
  line-height: 142rpx;
  font-size: 28rpx;
  font-weight: bold;
  color: $green-d;
}
.ring-title { display: block; font-size: 32rpx; font-weight: 600; }
.ring-note, .rank-help { display: block; font-size: 23rpx; color: $ink2; margin-top: 6rpx; }
.rank-row.chosen .rank-name { color: $green-d; font-weight: 700; }
.rank-row:active { opacity: .65; }
</style>
