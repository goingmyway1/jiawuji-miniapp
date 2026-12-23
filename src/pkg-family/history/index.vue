<script setup lang="ts">
import ListSkeleton from '@/components/ListSkeleton.vue'
import { computed, ref } from 'vue'
import { onLoad, onReachBottom } from '@dcloudio/uni-app'
import dayjs from 'dayjs'
import { listActivities } from '@/api/activity'
import { getMembers } from '@/api/family'
import { listItems } from '@/api/item'
import type { ActivityGroup, ActivityItem } from '@/types/activity'
import {
  ACTIVITY_ACTION_TEXT,
  ACTIVITY_GROUP_OPTIONS,
  ACTIVITY_GROUP_TEXT
} from '@/utils/constants'
import { trimNumber } from '@/utils/format'
import { usePagination } from '@/composables/usePagination'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'

interface Option {
  label: string
  value: number | null
}

const TIME_OPTIONS = [
  { label: '近7天', days: 7 },
  { label: '近30天', days: 30 },
  { label: '全部时间', days: 0 }
]

const timeIndex = ref(0)
const memberIndex = ref(0)
const groupIndex = ref(0)
const itemIndex = ref(0)

const members = ref<Option[]>([{ label: '全部成员', value: null }])
const items = ref<Option[]>([{ label: '全部物品', value: null }])

const pager = usePagination<ActivityItem>((page, size) => {
  const group = ACTIVITY_GROUP_OPTIONS[groupIndex.value]?.value as ActivityGroup | '' | undefined
  return listActivities({
    days: TIME_OPTIONS[timeIndex.value].days || undefined,
    memberId: members.value[memberIndex.value]?.value ?? undefined,
    group: group || undefined,
    itemId: items.value[itemIndex.value]?.value ?? undefined,
    page,
    size
  })
}, 20)

const groups = computed(() => {
  const map = new Map<string, ActivityItem[]>()
  pager.list.value.forEach((row) => {
    const key = dayjs(row.createdAt).format('YYYY-MM-DD')
    const list = map.get(key)
    if (list) {
      list.push(row)
    } else {
      map.set(key, [row])
    }
  })
  return Array.from(map.entries()).map(([key, list]) => ({
    key,
    label: dayLabel(key),
    list
  }))
})

function dayLabel(key: string): string {
  const day = dayjs(key)
  if (day.isSame(dayjs(), 'day')) {
    return '今天'
  }
  if (day.isSame(dayjs().subtract(1, 'day'), 'day')) {
    return '昨天'
  }
  return day.format('MM月DD日')
}

function actionTone(row: ActivityItem): string {
  if (row.group === 'STOCK') {
    if (row.action === 'USE' || row.action === 'DISCARD' || row.action === 'EXPIRED') {
      return 'warn'
    }
    return 'normal'
  }
  return 'plain'
}

function deltaText(row: ActivityItem): string {
  if (row.action === 'MOVE') {
    return '位置变更'
  }
  if (row.beforeQuantity === null || row.afterQuantity === null) {
    return ''
  }
  return `${trimNumber(row.beforeQuantity)} → ${trimNumber(row.afterQuantity)}${row.unit || ''}`
}

function targetText(row: ActivityItem): string {
  return row.targetName || ACTIVITY_GROUP_TEXT[row.group] || '家庭'
}

function onTimeChange(event: { detail: { value: string | number } }): void {
  timeIndex.value = Number(event.detail.value)
  pager.refresh()
}

function onMemberChange(event: { detail: { value: string | number } }): void {
  memberIndex.value = Number(event.detail.value)
  pager.refresh()
}

function onGroupChange(event: { detail: { value: string | number } }): void {
  groupIndex.value = Number(event.detail.value)
  pager.refresh()
}

function onItemChange(event: { detail: { value: string | number } }): void {
  itemIndex.value = Number(event.detail.value)
  pager.refresh()
}

function openItem(row: ActivityItem): void {
  if (!row.itemId) {
    return
  }
  uni.navigateTo({ url: `/pkg-item/detail/index?id=${row.itemId}` })
}

async function loadFilters(): Promise<void> {
  const tasks: Promise<void>[] = []
  tasks.push(
    getMembers()
      .then((list) => {
        members.value = [
          { label: '全部成员', value: null },
          ...list.map((member) => ({ label: member.nickname || `成员 #${member.userId}`, value: member.userId }))
        ]
      })
      .catch(() => undefined)
  )
  tasks.push(
    listItems({ sort: 'name', page: 1, size: 100 })
      .then((result) => {
        items.value = [
          { label: '全部物品', value: null },
          ...result.list.map((item) => ({ label: item.name, value: item.id }))
        ]
      })
      .catch(() => undefined)
  )
  await Promise.all(tasks)
}

onLoad(async () => {
  await loadFilters()
  pager.refresh()
})

onReachBottom(() => {
  pager.loadMore()
})
</script>

<template>
  <view class="page history-page">
    <view class="filter-bar">
      <picker
        class="filter-chip"
        mode="selector"
        :range="TIME_OPTIONS"
        range-key="label"
        :value="timeIndex"
        @change="onTimeChange"
      >
        <text>{{ TIME_OPTIONS[timeIndex].label }}</text>
        <uni-icons type="down" size="12" color="#218357" />
      </picker>
      <picker
        class="filter-chip"
        mode="selector"
        :range="members"
        range-key="label"
        :value="memberIndex"
        @change="onMemberChange"
      >
        <text>{{ members[memberIndex]?.label }}</text>
        <uni-icons type="down" size="12" color="#218357" />
      </picker>
      <picker
        class="filter-chip"
        mode="selector"
        :range="ACTIVITY_GROUP_OPTIONS"
        range-key="label"
        :value="groupIndex"
        @change="onGroupChange"
      >
        <text>{{ ACTIVITY_GROUP_OPTIONS[groupIndex].label }}</text>
        <uni-icons type="down" size="12" color="#218357" />
      </picker>
      <picker
        class="filter-chip"
        mode="selector"
        :range="items"
        range-key="label"
        :value="itemIndex"
        @change="onItemChange"
      >
        <text>{{ items[itemIndex]?.label }}</text>
        <uni-icons type="down" size="12" color="#218357" />
      </picker>
    </view>

    <list-skeleton v-if="pager.loading.value && pager.list.value.length === 0" />
    <error-state
      v-else-if="pager.error.value && pager.list.value.length === 0"
      :message="pager.error.value"
      @retry="pager.refresh()"
    />
    <empty-state
      v-else-if="pager.inited.value && pager.list.value.length === 0"
      text="所选条件下暂无操作记录"
    />
    <template v-else>
      <view v-for="group in groups" :key="group.key" class="day-group">
        <text class="day-label">{{ group.label }}</text>
        <view class="day-card card">
          <view
            v-for="row in group.list"
            :key="`${row.source}-${row.id}`"
            class="activity-row"
            :class="{ clickable: !!row.itemId }"
            @tap="openItem(row)"
          >
            <image v-if="row.userAvatar" class="avatar" :src="row.userAvatar" mode="aspectFill" />
            <view v-else class="avatar fallback">
              <uni-icons type="person-filled" size="16" color="#218357" />
            </view>
            <view class="row-main">
              <view class="row-head">
                <text class="action-tag" :class="actionTone(row)">
                  {{ ACTIVITY_ACTION_TEXT[row.action] || row.action }}
                </text>
                <text class="target-name">{{ targetText(row) }}</text>
                <text v-if="deltaText(row)" class="delta">{{ deltaText(row) }}</text>
              </view>
              <view class="row-sub">
                <text class="user-name">{{ row.userName || '家庭成员' }}</text>
                <text class="row-time">{{ dayjs(row.createdAt).format('HH:mm') }}</text>
              </view>
              <text v-if="row.note" class="row-note">{{ row.note }}</text>
            </view>
          </view>
        </view>
      </view>
      <view v-if="pager.loading.value" class="loading-tip">加载中…</view>
      <view v-else-if="!pager.hasMore.value && pager.list.value.length > 0" class="loading-tip">没有更多了</view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.history-page {
  padding-top: 20rpx;
  padding-bottom: 40rpx;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  margin-bottom: 12rpx;
}

.filter-chip {
  display: inline-flex;
  align-items: center;
  height: 60rpx;
  padding: 0 18rpx;
  margin-right: 12rpx;
  margin-bottom: 12rpx;
  background: $card;
  border-radius: $radius-pill;
  box-shadow: $shadow-card;
  font-size: 23rpx;
  color: $green-d;
}

.filter-chip text {
  margin-right: 6rpx;
  max-width: 180rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 40rpx 0;
}

.day-group {
  margin-top: 26rpx;
  padding-left: 24rpx;
  border-left: 2rpx solid #c3d8c9;
}

.day-label::before {
  content: '';
  position: absolute;
  left: -41rpx;
  top: 50%;
  margin-top: -8rpx;
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: $green;
  box-shadow: 0 0 0 7rpx $green-l;
}
.day-label {
  position: relative;
  font-weight: 600;
  display: block;
  font-size: 24rpx;
  color: $ink2;
  margin: 12rpx 0 12rpx 8rpx;
}

.day-card {
  padding-top: 4rpx;
  padding-bottom: 4rpx;
}

.activity-row {
  display: flex;
  align-items: flex-start;
  padding: 18rpx 0;
  border-bottom: 1px solid $line;
}

.activity-row:last-child {
  border-bottom: none;
}

.activity-row.clickable:active {
  opacity: 0.82;
}

.avatar {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  flex-shrink: 0;
  margin-top: 4rpx;
}

.avatar.fallback {
  background: $green-l;
  display: flex;
  align-items: center;
  justify-content: center;
}

.row-main {
  flex: 1;
  min-width: 0;
  margin-left: 16rpx;
}

.row-head {
  display: flex;
  align-items: center;
}

.action-tag {
  flex-shrink: 0;
  font-size: 21rpx;
  font-weight: 600;
  padding: 3rpx 12rpx;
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

.target-name {
  flex: 1;
  min-width: 0;
  margin-left: 12rpx;
  font-size: 26rpx;
  color: $ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.delta {
  margin-left: 12rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: $ink2;
  flex-shrink: 0;
}

.row-sub {
  display: flex;
  align-items: center;
  margin-top: 8rpx;
}

.user-name {
  font-size: 22rpx;
  color: $ink3;
}

.row-time {
  margin-left: 12rpx;
  font-size: 22rpx;
  color: $ink3;
}

.row-note {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: $ink3;
  line-height: 1.6;
}
</style>
