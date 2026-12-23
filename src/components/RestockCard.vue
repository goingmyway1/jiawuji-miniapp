<script setup lang="ts">
import type { RestockView } from '@/types/restock'
import { formatMoney, formatRelative, quantityText } from '@/utils/format'
import { RESTOCK_SOURCE_TEXT } from '@/utils/constants'

const props = withDefaults(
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
  (e: 'edit', id: number): void
  (e: 'cancel', id: number): void
  (e: 'stock', id: number): void
}>()

function onToggle(): void {
  if (!props.selectable) {
    return
  }
  emit('toggle', props.record.id)
}
</script>

<template>
  <view class="restock-card" :class="{ checked: selectable && selected }">
    <view class="restock-top">
      <view
        v-if="selectable"
        class="check-hit"
        @tap.stop="onToggle"
      >
        <view class="check" :class="{ checked: selected }">
          <uni-icons v-if="selected" type="checkmarkempty" size="15" color="#ffffff" />
        </view>
      </view>

      <view class="restock-main" @tap="onToggle">
        <view class="name-row">
          <text class="restock-name" :class="{ done: selectable && selected }">{{ record.name }}</text>
          <text class="source-tag" :class="record.source === 'AUTO' ? 'auto' : 'manual'">
            {{ RESTOCK_SOURCE_TEXT[record.source] }}
          </text>
        </view>
        <text class="restock-sub num-tabular">
          需买 {{ quantityText(record.quantity, record.unit) }}
          <text v-if="locationName"> · 入库至 {{ locationName }}</text>
        </text>
        <text v-if="record.purchasePrice !== null" class="restock-price num-tabular">
          预估 ¥{{ formatMoney(record.purchasePrice) }}
        </text>
        <text v-if="record.note" class="restock-note">{{ record.note }}</text>
        <text v-if="!pending" class="restock-time">{{ formatRelative(record.createdAt) }}</text>
      </view>

      <view class="restock-side">
        <text v-if="record.status === 'PURCHASED'" class="state-text" :class="{ stocked: record.stocked }">
          {{ record.stocked ? '已入库' : '待入库' }}
        </text>
        <text v-if="record.status === 'CANCELED'" class="state-text">已取消</text>
        <view v-if="pending" class="side-actions">
          <text class="link" @tap.stop="emit('edit', record.id)">修改</text>
          <text class="link danger" @tap.stop="emit('cancel', record.id)">移除</text>
        </view>
        <view
          v-if="record.status === 'PURCHASED' && !record.stocked"
          class="btn btn-secondary btn-sm stock-btn"
          @tap.stop="emit('stock', record.id)"
        >
          去入库
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.restock-card {
  background: $card;
  border: $border-card;
  border-radius: 30rpx;
  padding: 22rpx 24rpx;
  box-shadow: $shadow-card;
  margin-bottom: 16rpx;
  transition: opacity 0.18s ease, background 0.18s ease;
}

.restock-card.checked {
  background: #f2f8f3;
  border-color: #c4dfcc;
}

.restock-top {
  display: flex;
  align-items: center;
}

.check-hit {
  padding: 8rpx 18rpx 8rpx 0;
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.check {
  width: 46rpx;
  height: 46rpx;
  border-radius: 50%;
  border: 2rpx solid $ink3;
  background: $card;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}

.check.checked {
  transform: scale(1.08);
  background: $green;
  border-color: $green;
}

.restock-main {
  overflow-wrap: anywhere;
  word-break: break-word;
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
  max-width: 310rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  transition: color 0.18s ease;
}

.restock-name.done {
  text-decoration: line-through;
  color: $ink3;
}

.source-tag {
  margin-left: 12rpx;
  font-size: 20rpx;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  flex-shrink: 0;
}

.source-tag.auto {
  background: $green-l;
  color: $green-d;
}

.source-tag.manual {
  background: $blue-l;
  color: $blue;
}

.restock-sub {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: $ink2;
}

.restock-price {
  display: inline-block;
  margin-top: 6rpx;
  font-size: 22rpx;
  font-weight: 600;
  color: $terra;
}

.restock-note {
  word-break: break-all;
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink3;
}

.restock-time {
  display: block;
  margin-top: 6rpx;
  font-size: 21rpx;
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
  font-size: 23rpx;
  color: $ink3;
}

.state-text.stocked {
  color: $green-d;
}

.side-actions {
  display: flex;
  align-items: center;
}

.link {
  font-size: 23rpx;
  color: $green-d;
  padding: 10rpx 8rpx;
}

.link.danger {
  color: $red;
}

.stock-btn {
  margin-top: 8rpx;
}
</style>
