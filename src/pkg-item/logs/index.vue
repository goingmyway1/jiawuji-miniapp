<script setup lang="ts">
import ListSkeleton from '@/components/ListSkeleton.vue'
import { ref } from 'vue'
import { onLoad, onReachBottom } from '@dcloudio/uni-app'
import { listItemLogs } from '@/api/item'
import type { ItemLog } from '@/types/item'
import { LOG_ACTION_TEXT } from '@/utils/constants'
import { formatRelative, quantityText } from '@/utils/format'
import { loadFlatLocations, locationNameMap } from '@/utils/locationTree'
import { usePagination } from '@/composables/usePagination'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'

const itemId = ref(0)
const names = ref<Record<number, string>>({})
let loaded = false

const pager = usePagination<ItemLog>((page, size) => listItemLogs(itemId.value, page, size), 20)

function locationLabel(id: number | null): string {
  if (!id) {
    return '未指定位置'
  }
  return names.value[id] || `位置 #${id}`
}

function deltaText(log: ItemLog): string {
  if (log.action === 'MOVE') {
    return `${locationLabel(log.fromLocationId)} → ${locationLabel(log.toLocationId)}`
  }
  const delta = Number((log.afterQuantity - log.beforeQuantity).toFixed(3))
  const prefix = delta > 0 ? '+' : ''
  return `${prefix}${delta}${log.unit}`
}

function actionTone(action: string): string {
  if (action === 'USE' || action === 'DISCARD' || action === 'EXPIRED') {
    return 'warn'
  }
  if (action === 'INBOUND' || action === 'REVERSAL') {
    return 'normal'
  }
  return 'plain'
}

async function init(): Promise<void> {
  if (loaded) {
    return
  }
  loaded = true
  try {
    const locations = await loadFlatLocations()
    names.value = locationNameMap(locations)
  } catch (err) {
    names.value = {}
  }
  await pager.refresh()
}

onLoad((query) => {
  itemId.value = Number(query?.id || 0)
  init()
})

onReachBottom(() => {
  pager.loadMore()
})
</script>

<template>
  <view class="page logs-page">
    <list-skeleton v-if="pager.loading.value && pager.list.value.length === 0" />
    <error-state
      v-else-if="pager.error.value && pager.list.value.length === 0"
      :message="pager.error.value"
      @retry="pager.refresh()"
    />
    <empty-state
      v-else-if="pager.inited.value && pager.list.value.length === 0"
      text="暂无库存记录"
    />
    <template v-else>
      <view class="log-card card" v-for="log in pager.list.value" :key="log.id">
        <view class="log-head">
          <text class="action-tag" :class="actionTone(log.action)">{{ LOG_ACTION_TEXT[log.action] || log.action }}</text>
          <text class="log-time">{{ formatRelative(log.createdAt) }}</text>
          <text class="log-delta">{{ deltaText(log) }}</text>
        </view>
        <view class="log-body">
          <text v-if="log.action !== 'MOVE'" class="log-quantity">
            数量 {{ quantityText(log.beforeQuantity, log.unit) }} → {{ quantityText(log.afterQuantity, log.unit) }}
          </text>
          <text v-else class="log-quantity">位置 {{ deltaText(log) }}</text>
          <text v-if="log.note" class="log-note">{{ log.note }}</text>
        </view>
        <text class="log-user">操作人 #{{ log.userId }}</text>
      </view>
      <view v-if="pager.loading.value" class="loading-tip">加载中…</view>
      <view v-else-if="!pager.hasMore.value && pager.list.value.length > 0" class="loading-tip">没有更多了</view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.logs-page {
  padding-top: 24rpx;
  padding-bottom: 40rpx;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 40rpx 0;
}

.log-card {
  margin-bottom: 20rpx;
}

.log-head {
  gap: 10rpx;
  flex-wrap: wrap;
  display: flex;
  align-items: center;
}

.action-tag {
  font-size: 22rpx;
  font-weight: 600;
  padding: 4rpx 14rpx;
  border-radius: $radius-pill;
  background: $line;
  color: $ink2;
}

.action-tag.normal {
  background: $green-l;
  color: $green-d;
}

.action-tag.warn {
  background: $amber-l;
  color: $amber;
}

.log-time {
  flex: 1;
  margin-left: 16rpx;
  font-size: 22rpx;
  color: $ink3;
}

.log-delta {
  margin-left: auto;
  font-size: 26rpx;
  font-weight: 600;
  color: $ink;
  max-width: 360rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.log-body {
  margin-top: 14rpx;
}

.log-quantity {
  background: $bg;
  border-radius: 18rpx;
  padding: 16rpx 20rpx;
  overflow-wrap: anywhere;
  display: block;
  font-size: 26rpx;
  color: $ink2;
}

.log-note {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: $ink3;
}

.log-user {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: $ink3;
}
</style>
