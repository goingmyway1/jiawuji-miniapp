<script setup lang="ts">
import { computed } from 'vue'
import type { ItemSummary } from '@/types/item'
import { CATEGORY_ICON_MAP } from '@/utils/constants'
import { expiryInfo, quantityText } from '@/utils/format'
import { useCatalogStore } from '@/stores/catalog'
import StatusPill from './StatusPill.vue'
import CategoryIcon from './CategoryIcon.vue'

const props = withDefaults(defineProps<{ item: ItemSummary; showExpiry?: boolean }>(), {
  showExpiry: true
})

const emit = defineEmits<{ (e: 'select', id: number): void }>()
const catalog = useCatalogStore()

const iconName = computed(() => {
  const category = catalog.categories.find((entry) => entry.id === props.item.categoryId)
  return (category && CATEGORY_ICON_MAP[category.iconKey]) || 'more-filled'
})

const locationSegments = computed<string[]>(() => {
  const raw = props.item.locationPath
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.filter(Boolean)
  }
  if (props.item.locationName && props.item.locationName.trim()) {
    return [props.item.locationName.trim()]
  }
  return []
})

const expiry = computed(() => {
  if (!props.showExpiry || !props.item.expiryDate) {
    return { state: 'none' as const, text: '' }
  }
  return expiryInfo(props.item.expiryDate)
})
</script>

<template>
  <view class="item-card" @tap="emit('select', item.id)">
    <category-icon :icon="iconName" />
    <view class="item-main">
      <view class="item-title-row">
        <text class="item-name">{{ item.name }}</text>
        <text v-if="item.status === 'ARCHIVED'" class="archived-tag">已归档</text>
      </view>

      <view class="item-meta-row">
        <text class="item-qty">{{ quantityText(item.quantity, item.unit) }}</text>
        <text v-if="item.brand" class="item-brand">· {{ item.brand }}</text>
        <text v-if="expiry.state !== 'none'" class="item-expiry" :class="expiry.state">
          {{ expiry.text }}
        </text>
      </view>

      <view class="item-loc-row" :class="{ empty: locationSegments.length === 0 }">
        <uni-icons
          type="home-filled"
          size="13"
          :color="locationSegments.length > 0 ? '#2fa36b' : '#9aa9a1'"
        />
        <template v-if="locationSegments.length > 0">
          <template v-for="(seg, idx) in locationSegments" :key="idx">
            <text class="loc-sep">›</text>
            <text
              class="loc-node"
              :class="{ leaf: idx === locationSegments.length - 1 }"
            >{{ seg }}</text>
          </template>
        </template>
        <template v-else>
          <text class="loc-sep">›</text>
          <text class="loc-empty">未指定位置</text>
        </template>
      </view>
    </view>
    <status-pill :state="item.stockState" />
  </view>
</template>

<style scoped lang="scss">
.item-card {
  display: flex;
  align-items: flex-start;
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
  min-height: 42rpx;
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
  flex-shrink: 0;
}

.item-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 8rpx;
}

.item-qty {
  font-size: 25rpx;
  font-weight: 600;
  color: $ink;
}

.item-brand {
  margin-left: 8rpx;
  font-size: 23rpx;
  color: $ink2;
  max-width: 200rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.item-expiry {
  margin-left: 12rpx;
  font-size: 20rpx;
  padding: 2rpx 12rpx;
  border-radius: $radius-pill;
  background: $amber-l;
  color: #c9762a;
}

.item-expiry.expired {
  background: $red-l;
  color: #d04b4b;
}

.item-loc-row {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 10rpx;
  padding: 6rpx 14rpx;
  background: #f4fbf7;
  border-radius: 14rpx;
  max-width: 100%;
  box-sizing: border-box;
  line-height: 1.45;
}

.item-loc-row.empty {
  background: #f6f8f7;
}

.loc-sep {
  margin: 0 6rpx;
  font-size: 22rpx;
  color: $ink3;
  line-height: 1;
}

.loc-node {
  font-size: 22rpx;
  color: $ink2;
}

.loc-node.leaf {
  color: $green-d;
  font-weight: 600;
}

.loc-empty {
  font-size: 22rpx;
  color: $ink3;
}
</style>
