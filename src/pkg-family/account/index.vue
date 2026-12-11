<script setup lang="ts">
import { computed, ref } from 'vue'
import { useUserStore } from '@/stores/user'
import { deleteAccount } from '@/api/auth'
import { confirm, toast, toastError } from '@/utils/ui'

const user = useUserStore()
const text = ref('')
const submitting = ref(false)

const canSubmit = computed(() => text.value.trim() === '注销' && !submitting.value)

function goLogin(): void {
  uni.navigateTo({ url: '/pages/login/index?from=guard' })
}

function goPrivacy(): void {
  uni.navigateTo({ url: '/pkg-legal/privacy/index' })
}

async function onDelete(): Promise<void> {
  if (!canSubmit.value) {
    return
  }
  const ok = await confirm(
    '注销后账号不可恢复，你创建的个人内容将被删除或匿名化，确定继续吗？',
    '注销账号',
    '确认注销'
  )
  if (!ok) {
    return
  }
  submitting.value = true
  try {
    await deleteAccount()
    user.logout()
    toast('账号已注销')
    uni.reLaunch({ url: '/pages/home/index' })
  } catch (error) {
    toastError(error, '注销失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <view class="page account-page">
    <view v-if="!user.isLoggedIn" class="card guest-card">
      <text class="guest-title">你还没有登录</text>
      <text class="guest-sub">登录后可查看账号信息，或发起注销</text>
      <view class="btn btn-primary guest-btn" @tap="goLogin">微信登录</view>
    </view>

    <template v-else>
      <view class="card">
        <text class="section-title">账号信息</text>
        <view class="row-line">
          <text class="row-label">登录方式</text>
          <text class="row-value">微信登录</text>
        </view>
        <view class="row-line">
          <text class="row-label">用户编号</text>
          <text class="row-value">{{ user.user?.id ?? '-' }}</text>
        </view>
        <view class="row-line">
          <text class="row-label">当前家庭</text>
          <text class="row-value">{{ user.family?.name || '未加入' }}</text>
        </view>
      </view>

      <view class="card">
        <text class="section-title">我们如何保护你的信息</text>
        <text class="para">
          我们仅使用微信登录凭证识别账号，不获取昵称、头像、手机号或位置信息。你可以随时查看
          <text class="link" @tap="goPrivacy">《隐私政策》</text>
          ，了解信息的收集、使用与删除规则。
        </text>
      </view>

      <view class="card danger-card">
        <text class="section-title">注销账号</text>
        <text class="para">
          注销后将删除或匿名化你的个人信息，并退出当前家庭。若你是家庭唯一成员，该家庭及其物品数据将一并删除；若家庭还有其他成员，家庭数据会保留给其他成员。
        </text>
        <view class="row-line">
          <text class="row-label">输入“注销”确认</text>
          <input
            v-model="text"
            class="confirm-input"
            placeholder="请输入 注销"
            placeholder-class="form-placeholder"
            :disabled="submitting"
          />
        </view>
        <view class="btn btn-danger delete-btn" :class="{ disabled: !canSubmit }" @tap="onDelete">
          {{ submitting ? '处理中…' : '注销账号' }}
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.account-page {
  padding-top: 24rpx;
  padding-bottom: calc(48rpx + env(safe-area-inset-bottom));
}

.section-title {
  margin: 0 0 16rpx;
}

.row-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 88rpx;
  border-bottom: 1px solid $line;
}

.row-line:last-child {
  border-bottom: none;
}

.row-label {
  font-size: 28rpx;
  color: $ink;
}

.row-value {
  font-size: 28rpx;
  color: $ink2;
  max-width: 400rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.para {
  display: block;
  font-size: 26rpx;
  line-height: 1.8;
  color: $ink2;
}

.link {
  color: $green-d;
}

.danger-card {
  margin-top: 20rpx;
}

.confirm-input {
  flex: 1;
  margin-left: 24rpx;
  text-align: right;
  font-size: 28rpx;
  color: $ink;
}

.delete-btn {
  margin-top: 28rpx;
}

.guest-card {
  margin-top: 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 56rpx 32rpx;
}

.guest-title {
  font-size: 32rpx;
  font-weight: 600;
  color: $ink;
}

.guest-sub {
  margin-top: 14rpx;
  font-size: 24rpx;
  color: $ink2;
}

.guest-btn {
  width: 100%;
  margin-top: 32rpx;
}
</style>
