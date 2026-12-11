<script setup lang="ts">
const emit = defineEmits<{ (e: 'login'): void }>()

const features = [
  {
    icon: 'sound',
    color: '#c9762a',
    bg: '#fdf1e5',
    title: '库存预警',
    desc: '数量触及最低库存时提醒你补货'
  },
  {
    icon: 'calendar',
    color: '#8b6cef',
    bg: '#f2eefc',
    title: '临期提醒',
    desc: '到期前 30 天提醒，不再放过期品'
  },
  {
    icon: 'staff',
    color: '#5b8ff9',
    bg: '#eef3fb',
    title: '家庭共享',
    desc: '家人共同记录，物品信息实时同步'
  }
]
</script>

<template>
  <view class="guest-home">
    <view class="hero card">
      <text class="hero-title">让家里每一样东西，都有迹可循</text>
      <text class="hero-desc">登录后即可记录物品，库存不足、临近到期都会及时提醒你</text>
      <view class="btn btn-primary hero-btn" @tap="emit('login')">微信一键登录</view>
      <text class="hero-note">登录后创建你的家庭，或通过邀请加入家人的家庭</text>
    </view>

    <text class="section-title">登录后你将获得</text>
    <view class="card feature-list">
      <view v-for="item in features" :key="item.icon" class="feature">
        <view class="feature-icon" :style="{ backgroundColor: item.bg }">
          <uni-icons :type="item.icon" size="20" :color="item.color" />
        </view>
        <view class="feature-copy">
          <text class="feature-title">{{ item.title }}</text>
          <text class="feature-desc">{{ item.desc }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48rpx 36rpx;
  text-align: center;
  background: linear-gradient(180deg, #f6fcf9 0%, #ffffff 100%);
}

.hero-title {
  font-size: 36rpx;
  font-weight: 700;
  color: $ink;
  line-height: 1.4;
}

.hero-desc {
  margin-top: 16rpx;
  font-size: 24rpx;
  color: $ink2;
  line-height: 1.7;
}

.hero-btn {
  width: 100%;
  margin-top: 36rpx;
  box-shadow: 0 10rpx 24rpx rgba(33, 131, 87, 0.26);
}

.hero-note {
  margin-top: 18rpx;
  font-size: 22rpx;
  color: $ink3;
}

.feature-list {
  padding: 8rpx 26rpx;
}

.feature {
  display: flex;
  align-items: center;
  padding: 22rpx 0;
}

.feature + .feature {
  border-top: 1rpx solid $line;
}

.feature-icon {
  width: 76rpx;
  height: 76rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.feature-copy {
  flex: 1;
  min-width: 0;
  margin-left: 22rpx;
  display: flex;
  flex-direction: column;
}

.feature-title {
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
}

.feature-desc {
  margin-top: 4rpx;
  font-size: 23rpx;
  color: $ink2;
  line-height: 1.5;
}
</style>
