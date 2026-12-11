<script setup lang="ts">
withDefaults(defineProps<{ title?: string; padded?: boolean }>(), { title: '', padded: true })
</script>

<template>
  <view class="section-card" :class="{ padded }">
    <view v-if="title || $slots.extra" class="section-head">
      <text class="section-title-inner">{{ title }}</text>
      <view class="section-extra"><slot name="extra" /></view>
    </view>
    <slot />
  </view>
</template>

<style scoped lang="scss">
.section-card {
  background: $card;
  border-radius: $radius-card;
  box-shadow: $shadow-card;
  margin-top: 20rpx;
}

.section-card.padded {
  padding: 26rpx;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16rpx;
}

.section-title-inner {
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
}

.section-extra {
  font-size: 24rpx;
  color: $ink2;
}
</style>
