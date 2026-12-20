<script setup lang="ts">
import { ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { deleteLocation, getLocation } from '@/api/location'
import type { LocationDetail } from '@/types/location'
import { LOCATION_TYPE_ICON, LOCATION_TYPE_TEXT } from '@/utils/constants'
import { quantityText } from '@/utils/format'
import { ApiError } from '@/utils/request'
import { confirm, errorMessage, toast, toastError } from '@/utils/ui'
import { useCatalogStore } from '@/stores/catalog'
import StatusPill from '@/components/StatusPill.vue'
import ErrorState from '@/components/ErrorState.vue'
import LocationBreadcrumb from '@/components/LocationBreadcrumb.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import LocationPickerInline from '@/components/LocationPickerInline.vue'

const catalog = useCatalogStore()
const locationId = ref(0)
const detail = ref<LocationDetail | null>(null)
const loading = ref(true)
const error = ref('')
const strategyVisible = ref(false)
const targetLocationId = ref<number | null>(null)
const deleting = ref(false)

async function reload(): Promise<void> {
  if (!locationId.value) {
    return
  }
  if (!detail.value) {
    loading.value = true
  }
  error.value = ''
  try {
    detail.value = await getLocation(locationId.value)
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}

function onCrumb(index: number): void {
  if (!detail.value) {
    return
  }
  if (index >= detail.value.pathNames.length - 1) {
    return
  }
  const ids = detail.value.path.split('/').filter(Boolean).map((value) => Number(value))
  const target = ids[index]
  if (target && target !== detail.value.id) {
    uni.redirectTo({ url: `/pkg-location/detail/index?id=${target}` })
  }
}

function goChild(id: number): void {
  uni.navigateTo({ url: `/pkg-location/detail/index?id=${id}` })
}

function goItem(id: number): void {
  uni.navigateTo({ url: `/pkg-item/detail/index?id=${id}` })
}

function goCreateChild(): void {
  if (!detail.value) {
    return
  }
  uni.navigateTo({ url: `/pkg-location/edit/index?mode=create&parentId=${detail.value.id}` })
}

function goEdit(): void {
  if (!detail.value) {
    return
  }
  uni.navigateTo({ url: `/pkg-location/edit/index?mode=edit&id=${detail.value.id}` })
}

async function performDelete(strategy?: 'MOVE' | 'UNASSIGN', target?: number): Promise<void> {
  if (!detail.value || deleting.value) {
    return
  }
  deleting.value = true
  try {
    await deleteLocation(detail.value.id, strategy, target)
    catalog.markLocationsDirty()
    catalog.markItemsDirty()
    toast('位置已删除', 'success')
    setTimeout(() => uni.navigateBack(), 400)
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.code === 15003) {
        strategyVisible.value = true
        return
      }
      if (err.code === 15002) {
        toast('请先处理该位置下的子位置')
        return
      }
    }
    toastError(err, '删除失败')
  } finally {
    deleting.value = false
  }
}

async function onDelete(): Promise<void> {
  const ok = await confirm('删除后不可恢复，确定删除该位置吗？', '删除位置', '删除')
  if (!ok) {
    return
  }
  await performDelete()
}

async function onMoveDelete(): Promise<void> {
  if (!targetLocationId.value) {
    toast('请选择迁移目标位置')
    return
  }
  strategyVisible.value = false
  await performDelete('MOVE', targetLocationId.value)
}

async function onUnassignDelete(): Promise<void> {
  strategyVisible.value = false
  await performDelete('UNASSIGN')
}

onLoad((query) => {
  locationId.value = Number(query?.id || 0)
})

onShow(reload)
</script>

<template>
  <view class="page location-detail">
    <view v-if="loading" class="loading-tip">加载中…</view>
    <error-state v-else-if="error && !detail" :message="error" @retry="reload" />
    <template v-else-if="detail">
      <location-breadcrumb :names="detail.pathNames" @select="onCrumb" />

      <view class="hero card">
        <view class="hero-head">
          <view class="loc-icon">
            <uni-icons :type="LOCATION_TYPE_ICON[detail.type]" size="28" color="#218357" />
          </view>
          <view class="hero-main">
            <view class="hero-title-row">
              <text class="hero-name">{{ detail.name }}</text>
              <text class="type-tag">{{ LOCATION_TYPE_TEXT[detail.type] }}</text>
            </view>
            <text v-if="detail.description" class="hero-desc">{{ detail.description }}</text>
          </view>
        </view>
        <view class="stat-row">
          <view class="stat">
            <text class="stat-num">{{ detail.itemCount }}</text>
            <text class="stat-label">物品</text>
          </view>
          <view class="stat">
            <text class="stat-num warn">{{ detail.lowCount }}</text>
            <text class="stat-label">偏低</text>
          </view>
          <view class="stat">
            <text class="stat-num danger">{{ detail.outCount }}</text>
            <text class="stat-label">缺货</text>
          </view>
          <view class="stat">
            <text class="stat-num">{{ detail.childCount }}</text>
            <text class="stat-label">子位置</text>
          </view>
        </view>
      </view>

      <view class="card" v-if="detail.children.length">
        <view class="card-title-row">
          <text class="card-title">子位置</text>
          <text class="card-link" @tap="goCreateChild">+ 添加</text>
        </view>
        <view v-for="child in detail.children" :key="child.id" class="child-row" @tap="goChild(child.id)">
          <view class="child-icon">
            <uni-icons :type="LOCATION_TYPE_ICON[child.type]" size="16" color="#218357" />
          </view>
          <view class="child-main">
            <text class="child-name">{{ child.name }}</text>
            <text class="child-sub">{{ child.childCount }} 个子位置 · {{ child.itemCount }} 件物品</text>
          </view>
          <uni-icons type="right" size="14" color="#9aa9a1" />
        </view>
      </view>

      <view class="card">
        <view class="card-title-row">
          <text class="card-title">位置内物品</text>
        </view>
        <view v-if="detail.items.length === 0" class="muted empty-line">该位置暂无物品</view>
        <view v-for="entry in detail.items" :key="entry.itemId" class="item-row" @tap="goItem(entry.itemId)">
          <view class="item-main">
            <text class="item-name">{{ entry.name }}</text>
            <text class="item-sub">{{ quantityText(entry.quantity, entry.unit) }}</text>
          </view>
          <status-pill :state="entry.status" />
        </view>
      </view>

      <view class="actions">
        <view class="btn btn-secondary action-btn" @tap="goEdit">编辑位置</view>
        <view class="btn btn-danger action-btn" @tap="onDelete">删除位置</view>
      </view>
    </template>

    <bottom-sheet v-if="detail" v-model:visible="strategyVisible" title="位置内还有物品">
      <view v-if="strategyVisible" class="strategy-block">
        <text class="strategy-tip">删除前请选择这些物品的处理方式：</text>
        <view class="form-item">
          <text class="form-label">迁移到</text>
          <location-picker-inline
            v-model="targetLocationId"
            :allow-null="false"
            :exclude-ids="[detail.id]"
            placeholder="选择目标位置"
          />
        </view>
        <view class="btn btn-primary" :class="{ disabled: deleting }" @tap="onMoveDelete">移动到该位置并删除</view>
        <view class="btn btn-secondary strategy-second" :class="{ disabled: deleting }" @tap="onUnassignDelete">
          设为未指定位置并删除
        </view>
      </view>
    </bottom-sheet>
  </view>
</template>

<style scoped lang="scss">
.location-detail {
  padding-top: 24rpx;
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 80rpx 0;
}

.hero {
  margin-top: 16rpx;
}

.hero-head {
  display: flex;
  align-items: center;
}

.loc-icon {
  width: 96rpx;
  height: 96rpx;
  border-radius: 28rpx;
  background: $green-l;
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero-main {
  margin-left: 24rpx;
  flex: 1;
  min-width: 0;
}

.hero-title-row {
  display: flex;
  align-items: center;
}

.hero-name {
  font-size: 36rpx;
  font-weight: 700;
  color: $ink;
  max-width: 320rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.type-tag {
  margin-left: 12rpx;
  font-size: 20rpx;
  color: $blue;
  background: #eef3fb;
  border-radius: 8rpx;
  padding: 2rpx 10rpx;
}

.hero-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: $ink2;
}

.stat-row {
  display: flex;
  margin-top: 28rpx;
}

.stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat + .stat {
  border-left: 1px solid $line;
}

.stat-num {
  font-size: 36rpx;
  font-weight: 700;
  color: $ink;
}

.stat-num.warn {
  color: $amber;
}

.stat-num.danger {
  color: $red;
}

.stat-label {
  margin-top: 6rpx;
  font-size: 22rpx;
  color: $ink2;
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

.child-row {
  display: flex;
  align-items: center;
  padding: 20rpx 0;
  border-bottom: 1px solid $line;
}

.child-row:last-child {
  border-bottom: none;
}

.child-icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: 20rpx;
  background: $green-l;
  display: flex;
  align-items: center;
  justify-content: center;
}

.child-main {
  flex: 1;
  min-width: 0;
  margin: 0 20rpx;
}

.child-name {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
}

.child-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink2;
}

.empty-line {
  padding: 20rpx 0 8rpx;
}

.item-row {
  display: flex;
  align-items: center;
  padding: 20rpx 0;
  border-bottom: 1px solid $line;
}

.item-row:last-child {
  border-bottom: none;
}

.item-main {
  flex: 1;
  min-width: 0;
}

.item-name {
  display: block;
  font-size: 28rpx;
  color: $ink;
}

.item-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink2;
}

.actions {
  display: flex;
  margin-top: 32rpx;
}

.action-btn {
  flex: 1;
  height: 88rpx;
}

.action-btn + .action-btn {
  margin-left: 20rpx;
}

.strategy-block {
  padding-bottom: 12rpx;
}

.strategy-tip {
  display: block;
  font-size: 26rpx;
  color: $ink2;
  padding: 12rpx 0;
}

.strategy-second {
  margin-top: 16rpx;
}
</style>
