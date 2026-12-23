<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ItemSummary } from '@/types/item'
import { expiryInfo, quantityText, replaceCycleInfo, trimNumber } from '@/utils/format'
import { useCatalogStore } from '@/stores/catalog'
import { quickUseAmount } from '@/composables/quickUse'
import { itemArt } from '@/utils/itemArt'
import StatusPill from './StatusPill.vue'
import CategoryIcon from './CategoryIcon.vue'

const props = withDefaults(
  defineProps<{ item: ItemSummary; showExpiry?: boolean; quickUse?: boolean; grid?: boolean }>(),
  {
    showExpiry: true,
    quickUse: false,
    grid: false
  }
)

const emit = defineEmits<{
  (e: 'select', id: number): void
  (e: 'quick-use', item: ItemSummary): void
}>()

const previousQty = ref<string>()
watch(() => props.item.quantity, (next, old, cleanup) => {
  if (next == null || old == null) return
  previousQty.value = quantityText(old, props.item.unit)
  const timer = setTimeout(() => { previousQty.value = undefined }, 300)
  cleanup(() => clearTimeout(timer))
})

const catalog = useCatalogStore()
const art = computed(() => itemArt(props.item.name))

const categoryKey = computed(() => {
  const category = catalog.categories.find((entry) => entry.id === props.item.categoryId)
  return category?.iconKey || 'other'
})

const locationSegments = computed<string[]>(() => {
  const raw = props.item.locationPath
  if (Array.isArray(raw) && raw.length > 0) {
    const path = raw.filter(Boolean)
    // 图鉴窄卡优先展示容器，列表同时保留房间。
    if (props.grid && path.join('').length > 7) return path.slice(-1)
    return path.length > 2 ? [path[0], path[path.length - 1]] : path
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

const stepAmount = computed(() => quickUseAmount(props.item))

const canQuickUse = computed(
  () => props.quickUse && props.item.status === 'ACTIVE' && stepAmount.value > 0
)
</script>

<template>
  <view class="item-card" :class="{ grid, low: item.stockState === 'LOW', out: item.stockState === 'OUT' }" @tap="emit('select', item.id)">
    <view v-if="art" class="product" :style="{ backgroundColor: art.bg }">
      <image class="product-image" mode="aspectFit" :src="art.uri" />
    </view>
    <view v-else-if="grid" class="product"><category-icon :icon-key="categoryKey" size="lg" /></view>
    <category-icon v-else :icon-key="categoryKey" size="md" />

    <view class="item-main">
      <view class="item-title-row">
        <text class="item-name">{{ item.name }}</text>
        <status-pill v-if="item.stockState !== 'NORMAL'" :state="item.stockState" />
        <text v-if="item.status === 'ARCHIVED'" class="archived-tag">已归档</text>
      </view>

      <view class="item-meta-row">
        <view class="item-qty num-tabular" :class="{ changing: previousQty }">
          <text v-if="previousQty" aria-hidden="true" class="old-qty">{{ previousQty }}</text>
          <text class="new-qty">{{ quantityText(item.quantity, item.unit) }}</text>
        </view>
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
            <text v-if="idx > 0" class="loc-sep">{{ item.locationPath && item.locationPath.length > 2 ? "…›" : "›" }}</text>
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
      aria-role="button"
      :aria-label="'使用' + quantityText(stepAmount, item.unit) + item.name"
      @tap.stop="emit('quick-use', item)"
    >
      {{ grid ? "使用 " : "−" }}{{ trimNumber(stepAmount) }}{{ grid ? item.unit : "" }}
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

.item-card.low { background: linear-gradient(105deg, #fff7e9, $card 54%); }
.item-card.out { background: linear-gradient(105deg, #fff0ed, $card 54%); }
.item-card:active { opacity: .85; }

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

.old-qty { position: absolute; white-space: nowrap; animation: qty-out .22s ease both; }
.new-qty { display: block; }
.changing .new-qty { animation: qty-in .27s ease both; }
@keyframes qty-out { to { transform: translateY(-65%); opacity: 0; } }
@keyframes qty-in { from { transform: translateY(65%); opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .old-qty { display: none; }
  .changing .new-qty { animation: none; }
}
.item-qty {
  max-width: 100%;
  word-break: break-all;
  position: relative;
  overflow: hidden;
  font-size: 30rpx;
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
  transition: width .27s ease, background-color .27s ease;
}

.water-fill.low {
  background: $amber;
}

.water-fill.out {
  background: $red;
}

.item-loc-row {
  display: inline-flex;
  flex-wrap: nowrap;
  align-items: center;
  margin-top: 10rpx;
  padding: 6rpx 14rpx;
  background: $green-l;
  border-radius: 14rpx;
  max-width: 100%;
  box-sizing: border-box;
  line-height: 1.4;
}

.item-loc-row.empty { background: $surface-subtle; }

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
  color: $ink2;
}

.quick-use-btn {
  min-height: 76rpx;
  max-width: 154rpx;
  word-break: break-all;
  min-width: 56rpx;
  padding: 0 18rpx;
  border-radius: $radius-pill;
  background: $green-l;
  border: 1px solid #d6e9de;
  color: $green-d;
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

.product {
  flex: none;
  width: 104rpx;
  height: 104rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 30rpx;
}
.product-image { width: 84%; height: 84%; }
.item-qty { color: $green-d; }
.item-card.low .item-qty { color: #98531d; }
.item-card.out .item-qty { color: #b34039; }
.grid.item-card {
  flex-direction: column;
  align-items: stretch;
  height: 100%;
  box-sizing: border-box;
  padding: 16rpx;
  margin: 0;
}
.grid .product { width: 100%; height: 166rpx; border-radius: 24rpx; }
.grid .item-main { margin: 16rpx 4rpx 0; }
.grid .item-name { flex: 1; min-width: 0; }
.grid .item-brand { margin: 0 0 0 6rpx; max-width: 122rpx; }
.grid .item-meta-row { row-gap: 6rpx; }
.loc-node, .loc-empty {
  min-width: 0;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}
.loc-node.leaf { flex-shrink: 0; max-width: 82%; }
.loc-node.leaf:not(.first) { max-width: 54%; }
.loc-sep { flex: none; }
.grid .item-loc-row { display: flex; }
.grid .quick-use-btn {
  max-width: none;
  min-height: 68rpx;
  height: auto;
  padding: 0 8rpx;
  margin-top: 16rpx;
  word-break: break-all;
}
</style>
