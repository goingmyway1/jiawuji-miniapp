<script setup lang="ts">
import type { ItemSummary } from '@/types/item'
import { CATEGORY_ICON_MAP } from '@/utils/constants'
import { expiryInfo, quantityText } from '@/utils/format'
import { useCatalogStore } from '@/stores/catalog'
import StatusPill from './StatusPill.vue'
import CategoryIcon from './CategoryIcon.vue'

const props = withDefaults(defineProps<{ item: ItemSummary; showExpiry?: boolean }>(), {
  showExpiry: true
})

const emit = defineEmits<{ (e: 'tap', id: number): void }>()
const catalog = useCatalogStore()

function subtitle(): string {
  const location = props.item.locationName || '未指定位置'
  return `${quantityText(props.item.quantity, props.item.unit)} · ${location}`
}

function iconName(): string {
  const category = catalog.categories.find((item) => item.id === props.item.categoryId)
  return (category && CATEGORY_ICON_MAP[category.iconKey]) || 'more-filled'
}

function expiryText(): string {
  if (!props.showExpiry || !props.item.expiryDate) {
    return ''
  }
  const info = expiryInfo(props.item.expiryDate)
  return info.state === 'none' ? '' : info.text
}
</script>

<template>
  <view class="item-card" @tap="emit('tap', item.id)">
    <category-icon :icon="iconName()" />
    <view class="item-main">
      <view class="item-title-row">
        <text class="item-name">{{ item.name }}</text>
        <text v-if="item.status === 'ARCHIVED'" class="archived-tag">已归档</text>
      </view>
      <text class="item-sub">{{ subtitle() }}</text>
      <text v-if="expiryText()" class="item-expiry">{{ expiryText() }}</text>
    </view>
    <status-pill :state="item.stockState" />
  </view>
</template>

<style scoped lang="scss">
.item-card {
  display: flex;
  align-items: center;
  background: $card;
  border-radius: $radius-card;
  padding: 26rpx;
  box-shadow: $shadow-card;
  margin-bottom: 20rpx;
}

.item-main {
  flex: 1;
  min-width: 0;
  margin: 0 20rpx;
}

.item-title-row {
  display: flex;
  align-items: center;
}

.item-name {
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
  max-width: 340rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.archived-tag {
  margin-left: 12rpx;
  font-size: 20rpx;
  color: $ink3;
  border: 1px solid $line;
  border-radius: 8rpx;
  padding: 0 8rpx;
}

.item-sub {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: $ink2;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.item-expiry {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $amber;
}
</style>
