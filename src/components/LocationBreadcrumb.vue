<script setup lang="ts">
withDefaults(defineProps<{ names: string[] }>(), { names: () => [] })

const emit = defineEmits<{ (e: 'select', index: number): void }>()
</script>

<template>
  <scroll-view scroll-x class="breadcrumb" :show-scrollbar="false">
    <view class="breadcrumb-inner">
      <template v-for="(name, index) in names" :key="index">
        <text
          class="crumb"
          :class="{ current: index === names.length - 1 }"
          @tap="emit('select', index)"
        >{{ name }}</text>
        <text v-if="index < names.length - 1" class="sep">/</text>
      </template>
    </view>
  </scroll-view>
</template>

<style scoped lang="scss">
.breadcrumb {
  width: 100%;
  white-space: nowrap;
}

.breadcrumb-inner {
  display: inline-flex;
  align-items: center;
  padding: 4rpx 0;
}

.crumb {
  font-size: 24rpx;
  color: $green-d;
  padding: 8rpx 4rpx;
}

.crumb.current {
  color: $ink2;
}

.sep {
  font-size: 24rpx;
  color: $ink3;
  margin: 0 8rpx;
}
</style>
