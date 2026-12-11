<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { createLocation, getLocation, updateLocation } from '@/api/location'
import type { LocationPayload, LocationType } from '@/types/location'
import { LOCATION_TYPE_OPTIONS } from '@/utils/constants'
import { errorMessage, toast, toastError } from '@/utils/ui'
import { useCatalogStore } from '@/stores/catalog'
import { loadFlatLocations } from '@/utils/locationTree'
import ErrorState from '@/components/ErrorState.vue'
import LocationPickerInline from '@/components/LocationPickerInline.vue'

const catalog = useCatalogStore()
const mode = ref<'create' | 'edit'>('create')
const locationId = ref(0)
const name = ref('')
const type = ref<LocationType>('ROOM')
const parentId = ref<number | null>(null)
const description = ref('')
const sortOrder = ref('0')
const excludeIds = ref<number[]>([])
const loading = ref(true)
const loadError = ref('')
const submitting = ref(false)

async function init(): Promise<void> {
  loading.value = true
  loadError.value = ''
  try {
    if (mode.value === 'edit' && locationId.value) {
      const detail = await getLocation(locationId.value)
      name.value = detail.name
      type.value = detail.type
      parentId.value = detail.parentId
      description.value = detail.description || ''
      sortOrder.value = String(detail.sortOrder)
      const flat = await loadFlatLocations(true)
      excludeIds.value = flat
        .filter((item) => item.path.startsWith(detail.path))
        .map((item) => item.id)
    }
  } catch (err) {
    loadError.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}

async function onSubmit(): Promise<void> {
  if (submitting.value) {
    return
  }
  if (!name.value.trim()) {
    toast('请输入位置名称')
    return
  }
  if (name.value.trim().length > 32) {
    toast('位置名称不能超过 32 个字')
    return
  }
  submitting.value = true
  try {
    const payload: LocationPayload = {
      name: name.value.trim(),
      type: type.value,
      description: description.value,
      sortOrder: Number(sortOrder.value) || 0
    }
    if (mode.value === 'edit' && locationId.value) {
      payload.parentId = parentId.value ?? 0
      await updateLocation(locationId.value, payload)
      catalog.markLocationsDirty()
      toast('已保存', 'success')
    } else {
      if (parentId.value !== null) {
        payload.parentId = parentId.value
      }
      await createLocation(payload)
      catalog.markLocationsDirty()
      toast('位置已创建', 'success')
    }
    setTimeout(() => uni.navigateBack(), 300)
  } catch (err) {
    toastError(err, '保存失败')
  } finally {
    submitting.value = false
  }
}

onLoad((query) => {
  mode.value = query?.mode === 'edit' ? 'edit' : 'create'
  locationId.value = Number(query?.id || 0)
  parentId.value = query?.parentId ? Number(query.parentId) : null
  init()
})
</script>

<template>
  <view class="page location-edit">
    <view v-if="loading" class="loading-tip">加载中…</view>
    <error-state v-else-if="loadError" :message="loadError" @retry="init" />
    <template v-else>
      <view class="card">
        <view class="form-item">
          <text class="form-label required">名称</text>
          <input v-model="name" class="form-input" placeholder="例如：厨房" placeholder-class="form-placeholder" maxlength="32" />
        </view>
        <view class="form-item">
          <text class="form-label">上级位置</text>
          <location-picker-inline
            v-model="parentId"
            null-label="顶层位置"
            :exclude-ids="excludeIds"
          />
        </view>
        <view class="form-item">
          <text class="form-label">排序</text>
          <input v-model="sortOrder" class="form-input" type="number" placeholder="0" placeholder-class="form-placeholder" />
        </view>
        <view class="note-row">
          <text class="form-label">描述</text>
          <textarea v-model="description" class="note-input" placeholder="选填，例如：灶台下方柜子" placeholder-class="form-placeholder" maxlength="100" />
        </view>
      </view>

      <text class="section-title">位置类型</text>
      <view class="card type-card">
        <view class="type-grid">
          <view
            v-for="option in LOCATION_TYPE_OPTIONS"
            :key="option.value"
            class="type-option"
            :class="{ active: type === option.value }"
            @tap="type = option.value"
          >
            <view class="type-icon">
              <uni-icons :type="option.icon" size="20" color="#218357" />
            </view>
            <text class="type-label">{{ option.label }}</text>
          </view>
        </view>
        <text class="type-tip">位置最多 5 层，父级不能选择自身或子位置</text>
      </view>

      <view class="submit-wrap">
        <view class="btn btn-primary" :class="{ disabled: submitting }" @tap="onSubmit">
          {{ submitting ? '保存中…' : mode === 'edit' ? '保存修改' : '创建位置' }}
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.location-edit {
  padding-top: 24rpx;
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 80rpx 0;
}

.note-row {
  padding: 20rpx 0;
}

.note-input {
  width: 100%;
  height: 140rpx;
  background: $bg;
  border-radius: 20rpx;
  padding: 20rpx;
  margin-top: 12rpx;
  font-size: 26rpx;
  box-sizing: border-box;
}

.type-card {
  padding-bottom: 16rpx;
}

.type-grid {
  display: flex;
  flex-wrap: wrap;
}

.type-option {
  width: 25%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16rpx 0;
}

.type-icon {
  width: 84rpx;
  height: 84rpx;
  border-radius: 50%;
  background: $bg;
  border: 2rpx solid transparent;
  display: flex;
  align-items: center;
  justify-content: center;
}

.type-option.active .type-icon {
  background: $green-l;
  border-color: $green;
}

.type-label {
  margin-top: 10rpx;
  font-size: 22rpx;
  color: $ink2;
}

.type-tip {
  display: block;
  font-size: 22rpx;
  color: $ink3;
  padding: 8rpx 0;
}

.submit-wrap {
  margin-top: 40rpx;
}
</style>
