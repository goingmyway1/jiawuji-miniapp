<template>
  <view aria-label="正在加载">
    <view v-for="n in 3" :key="n" class="card placeholder-row">
      <view class="shape" />
      <view class="copy">
        <view class="line" />
        <view class="line short" />
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.placeholder-row { display: flex; align-items: center; gap: 24rpx; }
.copy { flex: 1; }
.shape, .line {
  background: $surface-subtle;
  animation: pulse 1.4s ease-in-out infinite alternate;
}
.shape { width: 92rpx; height: 92rpx; border-radius: 24rpx; }
.line { width: 70%; height: 24rpx; border-radius: $radius-pill; }
.short { margin-top: 18rpx; width: 36%; height: 18rpx; }
@keyframes pulse { to { opacity: .45; } }
@media (prefers-reduced-motion: reduce) { .shape, .line { animation: none; } }
</style>
