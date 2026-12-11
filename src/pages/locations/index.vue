<script setup lang="ts">
import { ref } from 'vue'
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import { listLocations } from '@/api/location'
import type { LocationItem, LocationType } from '@/types/location'
import { LOCATION_TYPE_ICON, LOCATION_TYPE_TEXT } from '@/utils/constants'
import { useCatalogStore } from '@/stores/catalog'
import { useUserStore } from '@/stores/user'
import { ensureLogin } from '@/utils/authGuard'
import { errorMessage } from '@/utils/ui'
import FilterChips from '@/components/FilterChips.vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'
import GuestGuide from '@/components/GuestGuide.vue'

const catalog = useCatalogStore()
const user = useUserStore()
const type = ref<'' | LocationType>('')
const list = ref<LocationItem[]>([])
const loading = ref(false)
const error = ref('')
let loadedOnce = false

const typeOptions: { label: string; value: '' | LocationType }[] = [
  { label: '全部', value: '' },
  { label: '房间', value: 'ROOM' },
  { label: '柜子', value: 'CABINET' },
  { label: '收纳箱', value: 'BOX' }
]

async function load(): Promise<void> {
  if (!user.isLoggedIn) {
    loading.value = false
    return
  }
  loading.value = true
  error.value = ''
  try {
    list.value = await listLocations({ type: type.value || undefined })
    loadedOnce = true
    catalog.consumeLocationsDirty()
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}

function onTypeChange(value: string | number): void {
  type.value = value as '' | LocationType
  load()
}

function goDetail(id: number): void {
  uni.navigateTo({ url: `/pkg-location/detail/index?id=${id}` })
}

function goCreate(): void {
  if (!ensureLogin()) {
    return
  }
  uni.navigateTo({ url: '/pkg-location/edit/index?mode=create' })
}

function goLogin(): void {
  uni.navigateTo({ url: '/pages/login/index?from=guard' })
}

onShow(() => {
  if (!user.isLoggedIn) {
    return
  }
  const dirty = catalog.consumeLocationsDirty()
  if (!loadedOnce || dirty) {
    load()
  }
})

onPullDownRefresh(async () => {
  if (user.isLoggedIn) {
    await load()
  }
  uni.stopPullDownRefresh()
})
</script>

<template>
  <view class="page locations-page">
    <guest-guide
      v-if="!user.isLoggedIn"
      icon="location-filled"
      title="登录后整理你的位置"
      desc="按房间、柜子、收纳箱分层整理，找东西更快"
      @login="goLogin"
    />
    <template v-else>
      <view class="type-row">
        <filter-chips :options="typeOptions" :model-value="type" @update:model-value="onTypeChange" />
      </view>

      <view v-if="loading && !loadedOnce" class="loading-tip">加载中…</view>
      <error-state v-else-if="error && list.length === 0" :message="error" @retry="load" />
      <empty-state
        v-else-if="!loading && list.length === 0"
        text="还没有位置，创建房间或收纳箱来整理物品吧"
        action-text="新增位置"
        @action="goCreate"
      />
      <view v-else class="list">
        <view v-for="item in list" :key="item.id" class="location-card card" @tap="goDetail(item.id)">
          <view class="loc-icon">
            <uni-icons :type="LOCATION_TYPE_ICON[item.type]" size="22" color="#218357" />
          </view>
          <view class="loc-main">
            <view class="loc-title-row">
              <text class="loc-name">{{ item.name }}</text>
              <text class="loc-type">{{ LOCATION_TYPE_TEXT[item.type] }}</text>
            </view>
            <text class="loc-sub">{{ item.childCount }} 个子位置 · {{ item.itemCount }} 件物品</text>
            <text v-if="item.description" class="loc-desc">{{ item.description }}</text>
          </view>
          <uni-icons type="right" size="16" color="#9aa9a1" />
        </view>
      </view>

      <view class="fab" @tap="goCreate">
        <uni-icons type="plusempty" size="26" color="#ffffff" />
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.locations-page {
  padding-top: 24rpx;
  padding-bottom: 160rpx;
}

.type-row {
  margin-bottom: 16rpx;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 60rpx 0;
}

.list {
  margin-top: 8rpx;
}

.location-card {
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
}

.loc-icon {
  width: 80rpx;
  height: 80rpx;
  border-radius: 24rpx;
  background: $green-l;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.loc-main {
  flex: 1;
  min-width: 0;
  margin: 0 20rpx;
}

.loc-title-row {
  display: flex;
  align-items: center;
}

.loc-name {
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
  max-width: 300rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.loc-type {
  margin-left: 12rpx;
  font-size: 20rpx;
  color: $blue;
  background: #eef3fb;
  border-radius: 8rpx;
  padding: 2rpx 10rpx;
}

.loc-sub {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: $ink2;
}

.loc-desc {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink3;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
