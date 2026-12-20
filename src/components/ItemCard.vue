<script setup lang="ts">
import { computed } from 'vue'
import type { ItemSummary } from '@/types/item'
import { expiryInfo, quantityText, replaceCycleInfo, trimNumber } from '@/utils/format'
import { useCatalogStore } from '@/stores/catalog'
import StatusPill from './StatusPill.vue'
import CategoryIcon from './CategoryIcon.vue'

const props = withDefaults(
  defineProps<{ item: ItemSummary; showExpiry?: boolean; quickUse?: boolean }>(),
  {
    showExpiry: true,
    quickUse: false
  }
)

const emit = defineEmits<{
  (e: 'select', id: number): void
  (e: 'quick-use', item: ItemSummary): void
}>()

const catalog = useCatalogStore()

const categoryKey = computed(() => {
  const category = catalog.categories.find((entry) => entry.id === props.item.categoryId)
  return category?.iconKey || 'other'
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
  if (!props.showExpiry) {
    return { state: 'none' as const, text: '', days: null }
  }
  return expiryInfo(props.item.expiryDate, props.item.openedDate, props.item.openedShelfDays)
})

const replaceInfo = computed(() =>
  replaceCycleInfo(
    props.item.enableReplaceAlert,
    props.item.lastReplacedDate,
    props.item.replaceCycleDays
  )
)

const showWaterBar = computed(() => {
  const min = Number(props.item.minQuantity || 0)
  const target = Number(props.item.targetQuantity || 0)
  return min > 0 || target > 0
})

const waterPercent = computed(() => {
  const qty = Math.max(0, Number(props.item.quantity || 0))
  const min = Math.max(0, Number(props.item.minQuantity || 0))
  const target = Math.max(0, Number(props.item.targetQuantity || 0))
  const denom = Math.max(target, min * 2, qty, 1)
  return Math.min(100, Math.round((qty / denom) * 100))
})

const stepAmount = computed(() => {
  const step = Number(props.item.defaultUsageAmount || 1)
  return step > 0 ? step : 1
})

const canQuickUse = computed(
  () => props.quickUse && props.item.status === 'ACTIVE' && Number(props.item.quantity || 0) > 0
)
</script>

<template>
  <view class="item-card" @tap="emit('select', item.id)">
    <category-icon :icon-key="categoryKey" size="md" />

    <view class="item-main">
      <view class="item-title-row">
        <text class="item-name">{{ item.name }}</text>
        <status-pill v-if="item.stockState !== 'NORMAL'" :state="item.stockState" />
        <text v-if="item.status === 'ARCHIVED'" class="archived-tag">已归档</text>
      </view>

      <view class="item-meta-row">
        <text class="item-qty num-tabular">{{ quantityText(item.quantity, item.unit) }}</text>
        <text v-if="item.brand" class="item-brand">· {{ item.brand }}</text>
        <text v-if="expiry.state !== 'none'" class="item-expiry num-tabular" :class="expiry.state">
          {{ expiry.text }}
        </text>
        <text
          v-if="replaceInfo.active && (replaceInfo.dueSoon || replaceInfo.overdue)"
          class="item-replace num-tabular"
          :class="{ overdue: replaceInfo.overdue }"
        >
          {{ replaceInfo.overdue ? '待换新' : `换新剩${replaceInfo.daysLeft}天` }}
        </text>
      </view>

      <view v-if="showWaterBar" class="water-track">
        <view
          class="water-fill"
          :class="item.stockState.toLowerCase()"
          :style="{ width: `${waterPercent}%` }"
        />
      </view>

      <view class="item-loc-row" :class="{ empty: locationSegments.length === 0 }">
        <uni-icons
          type="location-filled"
          size="13"
          :color="locationSegments.length > 0 ? '#2f7d57' : '#9c9488'"
        />
        <template v-if="locationSegments.length > 0">
          <template v-for="(seg, idx) in locationSegments" :key="idx">
            <text v-if="idx > 0" class="loc-sep">›</text>
            <text
              class="loc-node"
              :class="{ first: idx === 0, leaf: idx === locationSegments.length - 1 }"
            >{{ seg }}</text>
          </template>
        </template>
        <template v-else>
          <text class="loc-empty">未指定位置</text>
        </template>
      </view>
    </view>

    <view
      v-if="canQuickUse"
      class="quick-use-btn num-tabular"
      @tap.stop="emit('quick-use', item)"
    >
      -{{ trimNumber(stepAmount) }}
    </view>
  </view>
</template>

<style scoped lang="scss">
.item-card {
  display: flex;
  align-items: center;
  background: $card;
  border: $border-card;
  border-radius: $radius-card;
  padding: 24rpx;
  box-shadow: $shadow-card;
  margin-bottom: 18rpx;
}

.item-main {
  flex: 1;
  min-width: 0;
  margin: 0 18rpx;
}

.item-title-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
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
  margin-top: 6rpx;
}

.item-qty {
  font-size: 26rpx;
  font-weight: 700;
  color: $ink;
}

.item-brand {
  margin-left: 8rpx;
  font-size: 23rpx;
  color: $ink2;
  max-width: 180rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.item-expiry {
  margin-left: 12rpx;
  font-size: 20rpx;
  font-weight: 600;
  padding: 2rpx 12rpx;
  border-radius: $radius-pill;
  background: $amber-l;
  color: $amber;
}

.item-expiry.opened {
  background: $terra-l;
  color: $terra;
}

.item-expiry.expired {
  background: $red-l;
  color: $red;
}

.item-replace {
  margin-left: 10rpx;
  font-size: 20rpx;
  font-weight: 600;
  padding: 2rpx 12rpx;
  border-radius: $radius-pill;
  background: $purple-l;
  color: $purple;
}

.item-replace.overdue {
  background: $red-l;
  color: $red;
}

.water-track {
  width: 100%;
  max-width: 280rpx;
  height: 8rpx;
  background: $surface-subtle;
  border-radius: $radius-pill;
  overflow: hidden;
  margin-top: 10rpx;
}

.water-fill {
  height: 100%;
  border-radius: $radius-pill;
  background: $green;
  transition: width 0.25s ease;
}

.water-fill.low {
  background: $amber;
}

.water-fill.out {
  background: $red;
}

.item-loc-row {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 10rpx;
  padding: 6rpx 14rpx;
  background: $surface-subtle;
  border-radius: 14rpx;
  max-width: 100%;
  box-sizing: border-box;
  line-height: 1.4;
}

.loc-sep {
  margin: 0 6rpx;
  font-size: 21rpx;
  color: $ink3;
  line-height: 1;
}

.loc-node {
  font-size: 22rpx;
  color: $ink2;
}

.loc-node.first {
  margin-left: 6rpx;
}

.loc-node.leaf {
  color: $green-d;
  font-weight: 600;
}

.loc-empty {
  margin-left: 6rpx;
  font-size: 22rpx;
  color: $ink3;
}

.quick-use-btn {
  height: 60rpx;
  min-width: 72rpx;
  padding: 0 18rpx;
  border-radius: $radius-pill;
  background: $surface-subtle;
  border: 1px solid $line;
  color: $ink;
  font-size: 24rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: transform 0.12s ease, background 0.12s ease;
}

.quick-use-btn:active {
  transform: scale(0.92);
  background: $amber-l;
  color: $amber;
}
</style>
