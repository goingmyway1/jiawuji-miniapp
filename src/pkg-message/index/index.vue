<script setup lang="ts">
import ListSkeleton from '@/components/ListSkeleton.vue'
import { ref } from 'vue'
import { onLoad, onReachBottom, onShow } from '@dcloudio/uni-app'
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead
} from '@/api/notification'
import type { NotificationFilter, NotificationItem } from '@/types/notification'
import { NOTIFICATION_TYPE_META } from '@/utils/constants'
import { formatRelative } from '@/utils/format'
import { toast, toastError } from '@/utils/ui'
import { usePagination } from '@/composables/usePagination'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'

const TABS: { value: NotificationFilter; label: string }[] = [
  { value: 'ALL', label: '全部' },
  { value: 'STOCK', label: '库存' },
  { value: 'EXPIRY', label: '过期' },
  { value: 'FAMILY', label: '家庭动态' }
]

const filter = ref<NotificationFilter>('ALL')
const pager = usePagination<NotificationItem>(
  (page, size) => listNotifications(filter.value, page, size),
  20
)
let entered = false

function meta(type: string): { icon: string; tone: string } {
  return NOTIFICATION_TYPE_META[type] || { icon: 'notification-filled', tone: 'normal' }
}

function switchTab(value: NotificationFilter): void {
  if (filter.value === value) {
    return
  }
  filter.value = value
  pager.reset()
  pager.refresh()
}

async function markAll(): Promise<void> {
  try {
    await markAllNotificationsRead()
    pager.list.value.forEach((item) => {
      item.isRead = true
    })
    toast('已全部标为已读')
  } catch (err) {
    toastError(err, '操作失败')
  }
}

async function openMessage(id: number): Promise<void> {
  const item = pager.list.value.find((entry) => entry.id === id)
  if (!item) {
    return
  }
  if (!item.isRead) {
    try {
      await markNotificationRead(item.id)
      item.isRead = true
    } catch (err) {
      toastError(err, '操作失败')
    }
  }
  if (item.itemId) {
    uni.navigateTo({ url: `/pkg-item/detail/index?id=${item.itemId}` })
    return
  }
  uni.switchTab({ url: '/pages/family/index' })
}

onLoad(() => {
  entered = true
  pager.refresh()
})

onShow(() => {
  if (entered && pager.inited.value) {
    pager.refresh()
  }
})

onReachBottom(() => {
  pager.loadMore()
})
</script>

<template>
  <view class="page message-page">
    <view class="tab-bar">
      <view class="tabs">
        <view
          v-for="tab in TABS"
          :key="tab.value"
          class="tab"
          :class="{ active: filter === tab.value }"
          @tap="switchTab(tab.value)"
        >
          {{ tab.label }}
        </view>
      </view>
      <text class="read-all" @tap="markAll">全部已读</text>
    </view>

    <list-skeleton v-if="pager.loading.value && pager.list.value.length === 0" />
    <error-state
      v-else-if="pager.error.value && pager.list.value.length === 0"
      :message="pager.error.value"
      @retry="pager.refresh()"
    />
    <empty-state
      v-else-if="pager.inited.value && pager.list.value.length === 0"
      text="暂无消息，库存和临期提醒会出现在这里"
    />
    <template v-else>
      <view
        v-for="item in pager.list.value"
        :key="item.id"
        class="message-card card"
        :class="{ unread: !item.isRead }"
        @tap="openMessage(item.id)"
      >
        <view class="msg-icon" :class="meta(item.type).tone">
          <uni-icons :type="meta(item.type).icon" size="20" color="#226042" />
        </view>
        <view class="msg-main">
          <view class="msg-head">
            <text class="msg-title">{{ item.title }}</text>
            <text class="msg-time">{{ formatRelative(item.createdAt) }}</text>
          </view>
          <text class="msg-content">{{ item.content }}</text>
        </view>
        <view v-if="!item.isRead" class="unread-dot" />
      </view>
      <view v-if="pager.loading.value" class="loading-tip">加载中…</view>
      <view v-else-if="!pager.hasMore.value && pager.list.value.length > 0" class="loading-tip">没有更多了</view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.message-page {
  padding-top: 20rpx;
  padding-bottom: 40rpx;
}

.tab-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16rpx;
}

.tabs {
  display: flex;
  flex: 1;
  min-width: 0;
  padding: 6rpx;
  background: $card;
  border-radius: $radius-pill;
  box-shadow: $shadow-card;
}

.tab {
  flex: 1;
  height: 58rpx;
  line-height: 58rpx;
  text-align: center;
  font-size: 23rpx;
  color: $ink2;
  border-radius: $radius-pill;
  white-space: nowrap;
}

.tab.active {
  background: $green;
  color: $card;
  font-weight: 600;
}

.read-all {
  margin-left: 16rpx;
  font-size: 23rpx;
  color: $green-d;
  flex-shrink: 0;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 40rpx 0;
}

.message-card {
  display: flex;
  align-items: flex-start;
  margin-bottom: 16rpx;
  position: relative;
}

.message-card.unread {
  background: linear-gradient(105deg, #e8f4ed, #fff 65%);
  border-color: #c3decd;
}

.msg-icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 24rpx;
  background: $green-l;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.msg-icon.warn {
  background: $amber-l;
}

.msg-icon.danger {
  background: $red-l;
}

.msg-icon.info {
  background: $purple-l;
}

.msg-main {
  flex: 1;
  min-width: 0;
  margin-left: 18rpx;
}

.msg-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.msg-title {
  word-break: break-all;
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  text-overflow: ellipsis;
}

.msg-time {
  margin-left: 12rpx;
  font-size: 21rpx;
  color: $ink3;
  flex-shrink: 0;
}

.msg-content {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: $ink2;
  line-height: 1.6;
}

.unread-dot {
  position: absolute;
  top: 20rpx;
  right: 20rpx;
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: $red;
}
</style>
