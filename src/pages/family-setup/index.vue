<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { createFamily, joinFamily } from '@/api/family'
import { useUserStore } from '@/stores/user'
import { FAMILY_ICON_OPTIONS } from '@/utils/constants'
import { toast, toastError } from '@/utils/ui'
import { ensureLogin } from '@/utils/authGuard'
import type { FamilyInfo } from '@/types/family'

const user = useUserStore()
const tab = ref<'create' | 'join'>('create')
const name = ref('')
const iconKey = ref('house')
const inviteCode = ref('')
const loading = ref(false)

const canCreate = computed(() => name.value.trim().length > 0 && name.value.trim().length <= 32)
const canJoin = computed(() => inviteCode.value.trim().length === 6)

onLoad((query) => {
  const pending = uni.getStorageSync('pending_invite_code') as string
  const code = query?.inviteCode || pending
  if (pending) {
    uni.removeStorageSync('pending_invite_code')
  }
  if (code) {
    tab.value = 'join'
    inviteCode.value = String(code).toUpperCase()
  }
})

function afterSuccess(family: FamilyInfo): void {
  user.setFamily(family)
  uni.switchTab({ url: '/pages/home/index' })
}

async function onCreate(): Promise<void> {
  if (!canCreate.value || loading.value) {
    return
  }
  if (!ensureLogin()) {
    return
  }
  loading.value = true
  try {
    const family = await createFamily({ name: name.value.trim(), iconKey: iconKey.value })
    toast('家庭创建成功', 'success')
    afterSuccess(family)
  } catch (error) {
    toastError(error, '创建失败')
  } finally {
    loading.value = false
  }
}

async function onJoin(): Promise<void> {
  if (!canJoin.value || loading.value) {
    return
  }
  if (!ensureLogin()) {
    return
  }
  loading.value = true
  try {
    const family = await joinFamily({ inviteCode: inviteCode.value.trim().toUpperCase() })
    toast('已加入家庭', 'success')
    afterSuccess(family)
  } catch (error) {
    toastError(error, '加入失败')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <view class="page setup-page">
    <view class="tabs">
      <view class="tab" :class="{ active: tab === 'create' }" @tap="tab = 'create'">创建家庭</view>
      <view class="tab" :class="{ active: tab === 'join' }" @tap="tab = 'join'">加入家庭</view>
    </view>

    <view v-if="tab === 'create'" class="card panel">
      <text class="panel-title">给你的家起个名字</text>
      <view class="form-item">
        <text class="form-label required">家庭名称</text>
        <input
          v-model="name"
          class="form-input"
          placeholder="例如：我的小家"
          placeholder-class="form-placeholder"
          maxlength="32"
        />
      </view>
      <text class="field-hint">{{ name.length }}/32</text>
      <text class="panel-sub">选择家庭图标</text>
      <view class="icon-grid">
        <view
          v-for="option in FAMILY_ICON_OPTIONS"
          :key="option.key"
          class="icon-option"
          :class="{ active: iconKey === option.key }"
          @tap="iconKey = option.key"
        >
          <view class="icon-circle">
            <uni-icons :type="option.icon" size="24" color="#218357" />
          </view>
          <text class="icon-label">{{ option.label }}</text>
        </view>
      </view>
      <view class="btn btn-primary submit" :class="{ disabled: !canCreate || loading }" @tap="onCreate">
        {{ loading ? '创建中…' : '创建家庭' }}
      </view>
      <text class="panel-tip">创建后你将成为家庭创建者，并自动初始化常用分类</text>
    </view>

    <view v-else class="card panel">
      <text class="panel-title">输入邀请码加入</text>
      <view class="form-item">
        <text class="form-label required">6 位邀请码</text>
        <input
          v-model="inviteCode"
          class="form-input code-input"
          placeholder="ABC123"
          placeholder-class="form-placeholder"
          maxlength="6"
        />
      </view>
      <text class="field-hint">邀请码不区分大小写，由家庭管理员提供</text>
      <view class="btn btn-primary submit" :class="{ disabled: !canJoin || loading }" @tap="onJoin">
        {{ loading ? '加入中…' : '加入家庭' }}
      </view>
      <text class="panel-tip">如邀请码已过期，请联系家庭管理员刷新后重新获取</text>
    </view>
  </view>
</template>

<style scoped lang="scss">
.setup-page {
  padding-top: 32rpx;
}

.tabs {
  display: flex;
  background: $card;
  border-radius: $radius-pill;
  padding: 8rpx;
  margin-bottom: 32rpx;
}

.tab {
  flex: 1;
  height: 80rpx;
  line-height: 80rpx;
  text-align: center;
  font-size: 28rpx;
  color: $ink2;
  border-radius: $radius-pill;
}

.tab.active {
  background: $green;
  color: #ffffff;
  font-weight: 600;
}

.panel {
  padding: 36rpx 32rpx;
}

.panel-title {
  display: block;
  font-size: 34rpx;
  font-weight: 700;
  color: $ink;
  margin-bottom: 16rpx;
}

.panel-sub {
  display: block;
  font-size: 26rpx;
  color: $ink2;
  margin: 28rpx 0 16rpx;
}

.panel-tip {
  display: block;
  margin-top: 20rpx;
  font-size: 22rpx;
  color: $ink3;
  text-align: center;
  line-height: 1.6;
}

.field-hint {
  display: block;
  font-size: 22rpx;
  color: $ink3;
  text-align: right;
  margin-top: 8rpx;
}

.code-input {
  letter-spacing: 6rpx;
  font-weight: 600;
}

.icon-grid {
  display: flex;
  flex-wrap: wrap;
}

.icon-option {
  width: 25%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16rpx 0;
}

.icon-circle {
  width: 88rpx;
  height: 88rpx;
  border-radius: 50%;
  background: $bg;
  border: 2rpx solid transparent;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-option.active .icon-circle {
  background: $green-l;
  border-color: $green;
}

.icon-label {
  margin-top: 10rpx;
  font-size: 22rpx;
  color: $ink2;
}

.submit {
  margin-top: 40rpx;
}
</style>
