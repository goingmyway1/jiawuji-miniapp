<script setup lang="ts">
import type { RestockView } from '@/types/restock'
import { formatMoney, formatRelative, quantityText } from '@/utils/format'
import { RESTOCK_SOURCE_TEXT } from '@/utils/constants'

withDefaults(
  defineProps<{
    record: RestockView
    selectable?: boolean
    selected?: boolean
    locationName?: string
    pending?: boolean
  }>(),
  { selectable: false, selected: false, locationName: '', pending: true }
)

const emit = defineEmits<{
  (e: 'toggle', id: number): void
  (e: 'edit', record: RestockView): void
  (e: 'cancel', record: RestockView): void
  (e: 'stock', record: RestockView): void
}>()
</script>

<template>
  <view class="restock-card">
    <view class="restock-top">
      <view
        v-if="selectable"
        class="check"
        :class="{ checked: selected }"
        @tap.stop="emit('toggle', record.id)"
      >
        <uni-icons v-if="selected" type="checkmarkempty" size="14" color="#ffffff" />
      </view>
      <view class="restock-main" @tap="selectable && emit('toggle', record.id)">
        <view class="name-row">
          <text class="restock-name">{{ record.name }}</text>
          <text class="source-tag" :class="record.source === 'AUTO' ? 'auto' : 'manual'">
            {{ RESTOCK_SOURCE_TEXT[record.source] }}
          </text>
        </view>
        <text class="restock-sub">
          {{ quantityText(record.quantity, record.unit) }}
          <text v-if="locationName"> · {{ locationName }}</text>
        </text>
        <text v-if="record.purchasePrice !== null" class="restock-sub">采购价 ¥{{ formatMoney(record.purchasePrice) }}</text>
        <text v-if="record.note" class="restock-note">{{ record.note }}</text>
        <text class="restock-time">{{ formatRelative(record.createdAt) }}</text>
      </view>
      <view class="restock-side">
        <text v-if="record.status === 'PURCHASED'" class="state-text">
          {{ record.stocked ? '已入库' : '待入库' }}
        </text>
        <text v-if="record.status === 'CANCELED'" class="state-text">已取消</text>
        <view v-if="pending" class="side-actions">
          <text class="link" @tap.stop="emit('edit', record)">修改</text>
          <text class="link danger" @tap.stop="emit('cancel', record)">取消</text>
        </view>
        <view
          v-if="record.status === 'PURCHASED' && !record.stocked"
          class="btn btn-secondary btn-sm stock-btn"
          @tap.stop="emit('stock', record)"
        >去入库</view>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.restock-card {
  background: $card;
  border-radius: $radius-card;
  padding: 26rpx;
  box-shadow: $shadow-card;
  margin-bottom: 20rpx;
}

.restock-top {
  display: flex;
  align-items: flex-start;
}

.check {
  width: 44rpx;
  height: 44rpx;
  border-radius: 50%;
  border: 2rpx solid $line;
  margin-right: 20rpx;
  margin-top: 4rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.check.checked {
  background: $green;
  border-color: $green;
}

.restock-main {
  flex: 1;
  min-width: 0;
}

.name-row {
  display: flex;
  align-items: center;
}

.restock-name {
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
  max-width: 320rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.source-tag {
  margin-left: 12rpx;
  font-size: 20rpx;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
}

.source-tag.auto {
  background: $green-l;
  color: $green-d;
}

.source-tag.manual {
  background: #eef3fb;
  color: $blue;
}

.restock-sub {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: $ink2;
}

.restock-note {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: $ink3;
}

.restock-time {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: $ink3;
}

.restock-side {
  margin-left: 16rpx;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex-shrink: 0;
}

.state-text {
  font-size: 24rpx;
  color: $ink2;
}

.side-actions {
  display: flex;
  align-items: center;
}

.link {
  font-size: 24rpx;
  color: $green-d;
  padding: 12rpx 8rpx;
}

.link.danger {
  color: $red;
}

.stock-btn {
  margin-top: 8rpx;
}
</style>
