<script setup lang="ts">
import { computed, ref } from 'vue'
import { onShareAppMessage, onShow } from '@dcloudio/uni-app'
import { refreshInviteCode } from '@/api/family'
import { useUserStore } from '@/stores/user'
import { formatDate } from '@/utils/format'
import { confirm, errorMessage, toast, toastError } from '@/utils/ui'
import ErrorState from '@/components/ErrorState.vue'

const user = useUserStore()
const loading = ref(true)
const error = ref('')

const family = computed(() => user.family)

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    if (!user.family) {
      const result = await user.loadFamily()
      if (!result) {
        uni.reLaunch({ url: '/pages/family-setup/index' })
      }
    }
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}

function copyCode(): void {
  if (!family.value) {
    return
  }
  uni.setClipboardData({
    data: family.value.inviteCode,
    success: () => toast('邀请码已复制')
  })
}

async function onRefresh(): Promise<void> {
  const ok = await confirm('刷新后旧邀请码立即失效，确定继续吗？', '刷新邀请码')
  if (!ok) {
    return
  }
  try {
    const result = await refreshInviteCode()
    user.setFamily(result)
    toast('邀请码已刷新', 'success')
  } catch (err) {
    toastError(err, '刷新失败')
  }
}

onShareAppMessage(() => ({
  title: `${family.value?.name || '我的家'} 邀请你加入物有所家`,
  path: `/pages/family-setup/index?inviteCode=${family.value?.inviteCode || ''}`
}))

onShow(load)
</script>

<template>
  <view class="page invite-page">
    <view v-if="loading" class="loading-tip">加载中…</view>
    <error-state v-else-if="error" :message="error" @retry="load" />
    <template v-else-if="family">
      <view class="card code-card">
        <text class="code-label">家庭邀请码</text>
        <text class="code-value">{{ family.inviteCode }}</text>
        <text class="code-expire">有效期至 {{ formatDate(family.inviteCodeExpireAt) }}</text>
        <view class="code-actions">
          <view class="btn btn-secondary code-btn" @tap="copyCode">复制邀请码</view>
          <button class="share-btn" open-type="share">分享给微信好友</button>
        </view>
      </view>

      <view class="card tips-card">
        <text class="tips-title">如何邀请家人</text>
        <text class="tips-line">1. 复制邀请码发送给家人，或直接分享给微信好友</text>
        <text class="tips-line">2. 对方打开小程序后选择「加入家庭」并输入邀请码</text>
        <text class="tips-line">3. 邀请码过期后，管理员可刷新生成新的邀请码</text>
      </view>

      <view v-if="user.canManage" class="refresh-wrap">
        <text class="refresh-link" @tap="onRefresh">刷新邀请码</text>
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.invite-page {
  padding-top: 24rpx;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 80rpx 0;
}

.code-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48rpx 32rpx;
}

.code-label {
  font-size: 24rpx;
  color: $ink2;
}

.code-value {
  margin-top: 20rpx;
  font-size: 64rpx;
  font-weight: 700;
  letter-spacing: 10rpx;
  color: $green-d;
}

.code-expire {
  margin-top: 12rpx;
  font-size: 22rpx;
  color: $ink3;
}

.code-actions {
  display: flex;
  align-items: center;
  width: 100%;
  margin-top: 32rpx;
}

.code-btn {
  flex: 1;
  height: 88rpx;
}

.share-btn {
  flex: 1;
  height: 88rpx;
  margin-left: 16rpx;
  line-height: 88rpx;
  background: $green;
  color: #ffffff;
  border-radius: $radius-pill;
  font-size: 30rpx;
  font-weight: 600;
  padding: 0;
}

.share-btn::after {
  border: none;
}

.tips-card {
  margin-top: 20rpx;
}

.tips-title {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
  margin-bottom: 12rpx;
}

.tips-line {
  display: block;
  font-size: 24rpx;
  color: $ink2;
  line-height: 1.8;
}

.refresh-wrap {
  margin-top: 32rpx;
  text-align: center;
}

.refresh-link {
  font-size: 24rpx;
  color: $green-d;
  padding: 16rpx;
}
</style>
