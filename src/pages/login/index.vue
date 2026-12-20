<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useUserStore } from '@/stores/user'
import { toast, toastError } from '@/utils/ui'

const user = useUserStore()
const loading = ref(false)
const agreed = ref(false)
const from = ref('')

onLoad((query) => {
  from.value = query?.from ? String(query.from) : ''
})

function goAgreement(): void {
  uni.navigateTo({ url: '/pkg-legal/agreement/index' })
}

function goPrivacy(): void {
  uni.navigateTo({ url: '/pkg-legal/privacy/index' })
}

function toggleAgree(): void {
  agreed.value = !agreed.value
}

function backAfterLogin(): void {
  const redirect = uni.getStorageSync('post_login_redirect') as string
  if (redirect) {
    uni.removeStorageSync('post_login_redirect')
    uni.reLaunch({ url: redirect })
    return
  }
  if (getCurrentPages().length > 1) {
    uni.navigateBack()
    return
  }
  uni.switchTab({ url: '/pages/home/index' })
}

function onSkip(): void {
  if (getCurrentPages().length > 1) {
    uni.navigateBack()
    return
  }
  uni.switchTab({ url: '/pages/home/index' })
}

async function onLogin(): Promise<void> {
  if (loading.value) {
    return
  }
  if (!agreed.value) {
    toast('请先阅读并同意用户协议和隐私政策')
    return
  }
  loading.value = true
  try {
    await user.login()
    const family = await user.loadFamily()
    const pendingInvite = uni.getStorageSync('pending_invite_code') as string
    if (family) {
      if (pendingInvite) {
        uni.removeStorageSync('pending_invite_code')
        toast(`你已在家庭「${family.name}」中，如需加入其他家庭请先退出`)
      }
      backAfterLogin()
    } else {
      uni.reLaunch({ url: '/pages/family-setup/index' })
    }
  } catch (error) {
    toastError(error, '登录失败，请重试')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <view class="login-page">
    <view class="brand">
      <image class="logo" src="/static/brand/logo.png" mode="aspectFill" />
      <text class="brand-name">物有所家</text>
      <text class="brand-slogan">让家里的每一样东西，都有迹可循</text>
    </view>

    <view class="login-action">
      <view class="btn btn-primary" :class="{ disabled: loading || !agreed }" @tap="onLogin">
        {{ loading ? '登录中…' : '微信一键登录' }}
      </view>

      <view class="agree-row" @tap="toggleAgree">
        <view class="checkbox" :class="{ checked: agreed }">
          <uni-icons v-if="agreed" type="checkmarkempty" size="14" color="#ffffff" />
        </view>
        <text class="agree-text">我已阅读并同意</text>
        <text class="agree-link" @tap.stop="goAgreement">《用户协议》</text>
        <text class="agree-text">和</text>
        <text class="agree-link" @tap.stop="goPrivacy">《隐私政策》</text>
      </view>

      <text class="privacy">仅使用微信登录凭证完成账号识别，不会获取你的昵称与头像</text>
      <view class="skip" @tap="onSkip">暂不登录，先逛逛</view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.login-page {
  min-height: 100vh;
  padding: 0 64rpx calc(64rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: linear-gradient(180deg, $surface-subtle 0%, $bg 48%, $bg 100%);
}

.brand {
  padding-top: 260rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.logo {
  width: 152rpx;
  height: 152rpx;
  border-radius: 48rpx;
  box-shadow: $shadow-float;
}

.brand-name {
  margin-top: 36rpx;
  font-size: 52rpx;
  font-weight: 700;
  color: $ink;
  letter-spacing: 4rpx;
}

.brand-slogan {
  margin-top: 16rpx;
  font-size: 26rpx;
  color: $ink2;
}

.login-action {
  padding-bottom: 40rpx;
}

.agree-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  margin-top: 24rpx;
}

.checkbox {
  width: 30rpx;
  height: 30rpx;
  border-radius: 50%;
  border: 1.5px solid $ink3;
  margin-right: 10rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  flex-shrink: 0;
}

.checkbox.checked {
  background: $green;
  border-color: $green;
}

.agree-text {
  font-size: 22rpx;
  color: $ink2;
}

.agree-link {
  font-size: 22rpx;
  color: $green-d;
}

.privacy {
  display: block;
  margin-top: 16rpx;
  font-size: 22rpx;
  color: $ink3;
  text-align: center;
  line-height: 1.6;
}

.skip {
  margin-top: 28rpx;
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 12rpx;
}
</style>
