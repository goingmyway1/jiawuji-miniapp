<script setup lang="ts">
const emit = defineEmits<{ (e: 'login'): void }>()

const features = [
  {
    icon: 'location-filled',
    tone: 'green',
    title: '一搜就知道在哪',
    desc: '按房间、柜子、收纳盒分层登记，全家不再翻箱倒柜'
  },
  {
    icon: 'sound',
    tone: 'amber',
    title: '安全线自动补货',
    desc: '库存跌破安全线自动进待买清单，超市采购一键入库'
  },
  {
    icon: 'calendar',
    tone: 'terra',
    title: '临期与开封提醒',
    desc: '支持到期日与开封后有效天数提醒，告别过期浪费'
  }
]
</script>

<template>
  <view class="guest-home">
    <view class="hero card">
      <text class="hero-kicker">物有所家 · 家庭收纳账本</text>
      <text class="hero-title">让家里每一样东西，都有自己的「家」</text>
      <text class="hero-desc">登录后与家人共用一份居家清单，找得到、记得清、不缺货</text>
      <view class="btn btn-primary hero-btn" @tap="emit('login')">微信一键登录</view>
      <text class="hero-note">登录后可一键套用户型模板，或输入邀请码加入家庭</text>
    </view>

    <text class="section-title">登录后你将获得</text>
    <view class="card feature-list">
      <view v-for="item in features" :key="item.icon" class="feature">
        <view class="feature-icon" :class="item.tone">
          <uni-icons
            :type="item.icon"
            size="20"
            :color="item.tone === 'green' ? '#2f7d57' : item.tone === 'amber' ? '#d9822b' : '#c8663e'"
          />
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
  background: linear-gradient(180deg, $surface-subtle 0%, $card 70%);
}

.hero-kicker {
  font-size: 22rpx;
  font-weight: 600;
  letter-spacing: 2rpx;
  color: $terra;
  background: $terra-l;
  padding: 6rpx 20rpx;
  border-radius: $radius-pill;
  margin-bottom: 18rpx;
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
  box-shadow: $shadow-float;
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
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.feature-icon.green {
  background: $green-l;
}

.feature-icon.amber {
  background: $amber-l;
}

.feature-icon.terra {
  background: $terra-l;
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
