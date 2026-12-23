<script setup lang="ts">
import ListSkeleton from '@/components/ListSkeleton.vue'
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  getNotificationPreference,
  recordSubscription,
  saveNotificationPreference
} from '@/api/notification'
import type { NotificationPreference } from '@/types/notification'
import {
  hasSubscribeTemplate,
  requestSubscribe,
  TEMPLATE_CODES,
  TEMPLATE_TEXT,
  type TemplateCode
} from './subscribe'
import { errorMessage, toast, toastError } from '@/utils/ui'
import ErrorState from '@/components/ErrorState.vue'

const WINDOW_OPTIONS = [7, 15, 30]
const HOUR_OPTIONS = Array.from({ length: 14 }, (_, index) => {
  const hour = index + 8
  return `${String(hour).padStart(2, '0')}:00`
})

const preference = ref<NotificationPreference | null>(null)
const loading = ref(true)
const saving = ref(false)
const error = ref('')
let pendingSave = false

const hourIndex = computed(() => {
  const hour = preference.value?.dailySummaryHour ?? 9
  return Math.max(0, hour - 8)
})

const quotaText = computed(() => {
  const quotas = preference.value?.quotas || {}
  return TEMPLATE_CODES.map((code) => `${TEMPLATE_TEXT[code]} ${quotas[code] || 0}`).join(' · ')
})

function update(patch: Partial<NotificationPreference>): void {
  if (!preference.value) {
    return
  }
  preference.value = { ...preference.value, ...patch }
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    preference.value = await getNotificationPreference()
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}

async function save(): Promise<void> {
  if (!preference.value) {
    return
  }
  if (saving.value) {
    pendingSave = true
    return
  }
  saving.value = true
  try {
    do {
      pendingSave = false
      const current = preference.value
      if (!current) {
        break
      }
      const saved = await saveNotificationPreference({
        stockAlert: current.stockAlert,
        expiryAlert: current.expiryAlert,
        familyAlert: current.familyAlert,
        expiryWindowDays: current.expiryWindowDays,
        subscribeEnabled: current.subscribeEnabled,
        dailySummaryHour: current.dailySummaryHour
      })
      if (!pendingSave) {
        preference.value = saved
      }
    } while (pendingSave)
  } catch (err) {
    toastError(err, '保存失败')
  } finally {
    saving.value = false
  }
}

function toggle(key: 'stockAlert' | 'expiryAlert' | 'familyAlert', event: { detail: { value: boolean } }): void {
  update({ [key]: event.detail.value })
  save()
}

function chooseWindow(days: number): void {
  if (preference.value?.expiryWindowDays === days) {
    return
  }
  update({ expiryWindowDays: days })
  save()
}

function chooseHour(event: { detail: { value: string | number } }): void {
  update({ dailySummaryHour: Number(event.detail.value) + 8 })
  save()
}

async function onSubscribeChange(event: { detail: { value: boolean } }): Promise<void> {
  const enabled = event.detail.value
  if (!enabled) {
    update({ subscribeEnabled: false })
    save()
    return
  }
  if (!hasSubscribeTemplate()) {
    update({ subscribeEnabled: false })
    toast('订阅消息模板待配置，站内提醒不受影响')
    return
  }
  try {
    const accepted = await requestSubscribe(TEMPLATE_CODES)
    if (!accepted.length) {
      update({ subscribeEnabled: false })
      toast('未授权订阅消息，站内提醒仍会正常送达')
      return
    }
    let latest = preference.value
    for (const code of accepted) {
      latest = await recordSubscription(code as TemplateCode)
    }
    preference.value = latest
    update({ subscribeEnabled: true })
    await save()
    toast('已开启微信提醒', 'success')
  } catch (err) {
    update({ subscribeEnabled: false })
    toastError(err, '授权失败，站内提醒不受影响')
  }
}

onLoad(load)
</script>

<template>
  <view class="page settings-page">
    <list-skeleton v-if="loading" />
    <error-state v-else-if="error && !preference" :message="error" @retry="load" />
    <template v-else-if="preference">
      <view class="card group">
        <text class="group-title">站内提醒</text>
        <view class="setting-row">
          <view class="setting-main">
            <text class="setting-label">库存提醒</text>
            <text class="setting-desc">库存偏低或缺货时提醒</text>
          </view>
          <switch
            :checked="preference.stockAlert"
            color="#218357"
            @change="toggle('stockAlert', $event)"
          />
        </view>
        <view class="setting-row">
          <view class="setting-main">
            <text class="setting-label">过期提醒</text>
            <text class="setting-desc">物品临期或已过期时提醒</text>
          </view>
          <switch
            :checked="preference.expiryAlert"
            color="#218357"
            @change="toggle('expiryAlert', $event)"
          />
        </view>
        <view class="setting-row">
          <view class="setting-main">
            <text class="setting-label">家庭动态</text>
            <text class="setting-desc">成员加入、退出和角色变更</text>
          </view>
          <switch
            :checked="preference.familyAlert"
            color="#218357"
            @change="toggle('familyAlert', $event)"
          />
        </view>
      </view>

      <view class="card group">
        <text class="group-title">提前几天提醒到期</text>
        <view class="chip-row">
          <view
            v-for="days in WINDOW_OPTIONS"
            :key="days"
            class="chip"
            :class="{ active: preference.expiryWindowDays === days }"
            @tap="chooseWindow(days)"
          >
            {{ days }} 天
          </view>
        </view>
        <text class="group-tip">仅影响你自己的提醒，不改变其他成员设置</text>
      </view>

      <view class="card group">
        <view class="setting-row">
          <view class="setting-main">
            <text class="setting-label">每日汇总时间</text>
            <text class="setting-desc">库存与过期提醒将合并推送</text>
          </view>
          <picker
            mode="selector"
            :range="HOUR_OPTIONS"
            :value="hourIndex"
            @change="chooseHour"
          >
            <view class="pick-value">
              <text>{{ HOUR_OPTIONS[hourIndex] }}</text>
              <uni-icons type="down" size="12" color="#218357" />
            </view>
          </picker>
        </view>
      </view>

      <view class="card group">
        <view class="setting-row">
          <view class="setting-main">
            <text class="setting-label">微信订阅消息</text>
            <text class="setting-desc">一次性授权，发送一条消耗一次额度</text>
          </view>
          <switch
            :checked="preference.subscribeEnabled"
            color="#218357"
            @change="onSubscribeChange"
          />
        </view>
        <view class="quota-row">
          <text class="quota-label">剩余可发额度</text>
          <text class="quota-value">{{ quotaText }}</text>
        </view>
        <text class="group-tip">
          微信提醒需你手动授权，未授权或额度不足时，所有提醒仍会出现在消息中心
        </text>
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.settings-page {
  padding-top: 20rpx;
  padding-bottom: 40rpx;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 80rpx 0;
}

.group {
  margin-bottom: 20rpx;
}

.group-title {
  display: flex;
  align-items: center;
  gap: 12rpx;
  font-size: 26rpx;
  font-weight: 600;
  color: $ink;
  margin-bottom: 8rpx;
}

.group-tip {
  display: block;
  margin-top: 12rpx;
  font-size: 21rpx;
  color: $ink3;
  line-height: 1.6;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 0;
  border-bottom: 1px solid $line;
}

.setting-row:last-child {
  border-bottom: none;
}

.setting-main {
  flex: 1;
  min-width: 0;
  padding-right: 16rpx;
}

.setting-label {
  display: block;
  font-size: 28rpx;
  color: $ink;
}

.setting-desc {
  display: block;
  margin-top: 6rpx;
  font-size: 21rpx;
  color: $ink3;
}

.chip-row {
  display: flex;
  margin-top: 12rpx;
}

.chip {
  height: 60rpx;
  line-height: 60rpx;
  padding: 0 28rpx;
  margin-right: 16rpx;
  border-radius: $radius-pill;
  background: $line;
  font-size: 24rpx;
  color: $ink2;
}

.chip.active {
  background: $green-l;
  color: $green-d;
  font-weight: 600;
}

.pick-value {
  display: inline-flex;
  align-items: center;
  height: 56rpx;
  padding: 0 16rpx;
  background: $green-l;
  border-radius: $radius-pill;
  font-size: 24rpx;
  color: $green-d;
}

.pick-value text {
  margin-right: 6rpx;
}

.quota-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 16rpx;
  padding: 14rpx 16rpx;
  background: $bg;
  border-radius: 16rpx;
}

.quota-label {
  font-size: 23rpx;
  color: $ink2;
}

.quota-value {
  font-size: 23rpx;
  color: $green-d;
  font-weight: 600;
}
.group-title::before {
  content: '';
  width: 8rpx;
  height: 28rpx;
  background: $green;
  border-radius: 4rpx;
}
</style>
