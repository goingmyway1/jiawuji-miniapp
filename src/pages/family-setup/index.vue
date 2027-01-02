<script setup lang="ts">
import { useFamilySharing } from '@/composables/useFamilySharing'
const sharing = useFamilySharing()
import GuiguiMascot from '@/components/GuiguiMascot.vue'
import { computed, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { createFamily, joinFamily } from '@/api/family'
import { applyLocationTemplate } from '@/api/location'
import { useCatalogStore } from '@/stores/catalog'
import { useUserStore } from '@/stores/user'
import { FAMILY_ICON_OPTIONS, SPACE_TEMPLATE_OPTIONS } from '@/utils/constants'
import { toast, toastError } from '@/utils/ui'
import { ensureLogin } from '@/utils/authGuard'
import type { FamilyInfo } from '@/types/family'

const user = useUserStore()
const catalog = useCatalogStore()
const tab = ref<'create' | 'join'>('create')
const step = ref<'family' | 'template'>('family')
const name = ref('')
const iconKey = ref('house')
const inviteCode = ref('')
const templateKey = ref('couple_nest')
const loading = ref(false)

const canCreate = computed(() => name.value.trim().length > 0 && name.value.trim().length <= 32)
const canJoin = computed(() => inviteCode.value.trim().length === 6)

onLoad((query) => {
  const pending = uni.getStorageSync('pending_invite_code') as string
  const code = query?.inviteCode || pending
  if (pending) {
    uni.removeStorageSync('pending_invite_code')
  }
  // #ifdef FAMILY_SHARING
  if (code) inviteCode.value = String(code).toUpperCase()
  // #endif
})

watch(sharing, enabled => {
  if (!enabled) tab.value = 'create'
  else if (inviteCode.value) tab.value = 'join'
})

function goHome(): void {
  uni.switchTab({ url: '/pages/home/index' })
}

function afterJoinSuccess(family: FamilyInfo): void {
  user.setFamily(family)
  goHome()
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
    user.setFamily(family)
    step.value = 'template'
  } catch (error) {
    toastError(error, '创建失败')
  } finally {
    loading.value = false
  }
}

async function onApplyTemplate(): Promise<void> {
  if (loading.value) {
    return
  }
  loading.value = true
  try {
    const res = await applyLocationTemplate(templateKey.value, true)
    catalog.markLocationsDirty()
    toast(`已初始化 ${res.createdCount} 个收纳空间`, 'success')
    setTimeout(goHome, 300)
  } catch (error) {
    toastError(error, '初始化模板失败')
  } finally {
    loading.value = false
  }
}

// #ifdef FAMILY_SHARING
async function onJoin(): Promise<void> {
  if (!sharing.value) return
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
    afterJoinSuccess(family)
  } catch (error) {
    toastError(error, '加入失败')
  } finally {
    loading.value = false
  }
}
// #endif
</script>

<template>
  <view class="page setup-page">
    <template v-if="step === 'template'">
      <view class="card panel">
        <text class="step-kicker">家庭已创建 · 第 2 步</text>
        <text class="panel-title">选一个户型，一键建好房间</text>
        <text class="tpl-intro">不用从零手动建位置，选一个最接近的模板，10 秒生成房间、冰箱与常用柜子：</text>

        <view
          v-for="tpl in SPACE_TEMPLATE_OPTIONS"
          :key="tpl.key"
          class="tpl-card"
          :class="{ active: templateKey === tpl.key }"
          @tap="templateKey = tpl.key"
        >
          <view class="tpl-head">
            <text class="tpl-name">{{ tpl.title }}</text>
            <text class="tpl-badge">{{ tpl.badge }}</text>
          </view>
          <text class="tpl-desc">{{ tpl.desc }}</text>
          <view class="tpl-rooms">
            <text v-for="room in tpl.roomsPreview" :key="room" class="tpl-room">{{ room }}</text>
          </view>
        </view>

        <view class="btn btn-primary submit" :class="{ disabled: loading }" @tap="onApplyTemplate">
          {{ loading ? '正在生成空间…' : '一键生成并进入首页' }}
        </view>
        <view class="btn btn-ghost skip-btn" @tap="goHome">跳过，稍后自己建</view>
      </view>
    </template>

    <template v-else>
      <view class="family-welcome">
        <guigui-mascot :size="112" lively />
        <view class="family-copy">
          <text class="family-greeting">欢迎来到物有所家</text>
          <text class="family-caption">设置收纳空间，开始管理物品和库存</text>
        </view>
      </view>
<!-- #ifdef FAMILY_SHARING -->
      <view v-if="sharing" class="tabs">
        <view class="tab" :class="{ active: tab === 'create' }" @tap="tab = 'create'">创建家庭</view>
        <view class="tab" :class="{ active: tab === 'join' }" @tap="tab = 'join'">加入家庭</view>
      </view>

<!-- #endif -->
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
        <text class="field-hint num-tabular">{{ name.length }}/32</text>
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
              <uni-icons :type="option.icon" size="24" color="#226042" />
            </view>
            <text class="icon-label">{{ option.label }}</text>
          </view>
        </view>
        <view class="btn btn-primary submit" :class="{ disabled: !canCreate || loading }" @tap="onCreate">
          {{ loading ? '创建中…' : '下一步：选择空间模板' }}
        </view>
        <text class="panel-tip">创建后你将成为家庭创建者，并自动初始化常用分类</text>
      </view>

<!-- #ifdef FAMILY_SHARING -->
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
<!-- #endif -->
    </template>
  </view>
</template>

<style scoped lang="scss">
.setup-page {
  padding-top: 32rpx;
}

.tabs {
  display: flex;
  background: $card;
  border: $border-card;
  border-radius: $radius-pill;
  padding: 8rpx;
  margin-bottom: 32rpx;
}

.tab {
  flex: 1;
  height: 76rpx;
  line-height: 76rpx;
  text-align: center;
  font-size: 28rpx;
  color: $ink2;
  border-radius: $radius-pill;
}

.tab.active {
  background: $green;
  color: $card;
  font-weight: 600;
}

.panel {
  padding: 36rpx 32rpx;
}

.step-kicker {
  display: inline-block;
  font-size: 21rpx;
  font-weight: 600;
  color: $terra;
  background: $terra-l;
  padding: 4rpx 16rpx;
  border-radius: $radius-pill;
  margin-bottom: 14rpx;
}

.panel-title {
  display: block;
  font-size: 34rpx;
  font-weight: 700;
  color: $ink;
  margin-bottom: 16rpx;
}

.tpl-intro {
  display: block;
  font-size: 24rpx;
  color: $ink2;
  line-height: 1.6;
  margin-bottom: 24rpx;
}

.tpl-card {
  padding: 22rpx 24rpx;
  border-radius: 24rpx;
  background: $surface-subtle;
  border: 1.5px solid transparent;
  margin-bottom: 16rpx;
}

.tpl-card.active {
  background: $green-l;
  border-color: $green;
}

.tpl-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tpl-name {
  font-size: 28rpx;
  font-weight: 700;
  color: $ink;
}

.tpl-card.active .tpl-name {
  color: $green-d;
}

.tpl-badge {
  font-size: 20rpx;
  font-weight: 600;
  color: $terra;
  background: $terra-l;
  padding: 4rpx 14rpx;
  border-radius: $radius-pill;
}

.tpl-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: $ink2;
  line-height: 1.5;
}

.tpl-rooms {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 12rpx;
}

.tpl-room {
  font-size: 21rpx;
  padding: 4rpx 14rpx;
  border-radius: 10rpx;
  background: $card;
  color: $ink2;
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
  border-radius: 28rpx;
  background: $surface-subtle;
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
  margin-top: 32rpx;
}

.skip-btn {
  margin-top: 8rpx;
  height: 76rpx;
  font-size: 25rpx;
}
.family-welcome { display: flex; align-items: center; gap: 20rpx; margin: 0 0 28rpx; }
.family-greeting { font-size: 34rpx; font-weight: 700; }
.family-caption { display: block; font-size: 24rpx; margin-top: 6rpx; color: $ink2; }
</style>
