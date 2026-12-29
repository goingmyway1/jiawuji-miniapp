<script setup lang="ts">
import { roomArt } from '@/utils/roomArt'
import ListSkeleton from '@/components/ListSkeleton.vue'
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { createLocation, getLocation, updateLocation } from '@/api/location'
import type { LocationPayload, LocationType } from '@/types/location'
import { LOCATION_TYPE_OPTIONS } from '@/utils/constants'
import { errorMessage, toast, toastError } from '@/utils/ui'
import { useCatalogStore } from '@/stores/catalog'
import { loadFlatLocations } from '@/utils/locationTree'
import LocationIcon from '@/components/LocationIcon.vue'
import ErrorState from '@/components/ErrorState.vue'
import LocationPickerInline from '@/components/LocationPickerInline.vue'

const catalog = useCatalogStore()
const mode = ref<'create' | 'edit'>('create')
const locationId = ref(0)
const name = ref('')
const type = ref<LocationType>('ROOM')
const suggestions = ['厨房', '客厅', '卧室', '卫生间', '阳台'].map(name => ({ name, art: roomArt(name, 'ROOM') }))
const preview = computed(() => roomArt(name.value, type.value))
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
      const [detail, flat] = await Promise.all([
        getLocation(locationId.value), loadFlatLocations(true)
      ])
      name.value = detail.name
      type.value = detail.type
      parentId.value = detail.parentId
      description.value = detail.description || ''
      sortOrder.value = String(detail.sortOrder)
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

function selectType(val: LocationType): void {
  type.value = val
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
  if (parentId.value) {
    type.value = 'CABINET'
  }
  init()
})
</script>

<template>
  <view class="page location-edit">
    <list-skeleton v-if="loading" />
    <error-state v-else-if="loadError" :message="loadError" @retry="init" />
    <template v-else>
      <view class="card">
        <view class="name-col-full">
          <text class="field-caption required">位置名称</text>
          <view class="name-line">
            <image v-if="preview" class="name-preview" :src="preview.uri" mode="aspectFit" />
            <input
              v-model="name"
              class="loc-name-input"
              placeholder="例如：厨房、2号换季箱"
              placeholder-class="form-placeholder"
              maxlength="32"
            />
          </view>
          <view v-if="mode === 'create' && !name && type === 'ROOM'" class="name-ideas">
            <view v-for="idea in suggestions" :key="idea.name" class="name-idea" @tap="name = idea.name">
              <image v-if="idea.art" class="idea-art" :src="idea.art.uri" mode="aspectFit" />
              <text>{{ idea.name }}</text>
            </view>
          </view>
        </view>

        <view class="form-item">
          <text class="form-label">上级位置</text>
          <location-picker-inline
            v-model="parentId"
            null-label="顶层空间（房间）"
            :exclude-ids="excludeIds"
          />
        </view>
        <view class="form-item">
          <text class="form-label">排序权重</text>
          <input v-model="sortOrder" class="form-input num-tabular" type="number" placeholder="0" placeholder-class="form-placeholder" />
        </view>
        <view class="note-row">
          <text class="form-label">位置说明</text>
          <textarea
            v-model="description"
            class="note-input"
            placeholder="选填，例如：床底右侧透明箱、灶台下方第2格"
            placeholder-class="form-placeholder"
            maxlength="255"
          />
        </view>
      </view>

      <text class="section-title">空间类型</text>
      <view class="card type-card">
        <view class="type-grid">
          <view
            v-for="option in LOCATION_TYPE_OPTIONS"
            :key="option.value"
            class="type-option"
            :class="{ active: type === option.value }"
            @tap="selectType(option.value)"
          >
            <location-icon :type="option.value" size="md" />
            <text class="type-label">{{ option.label }}</text>
          </view>
        </view>
        <text class="type-tip">最多支持 5 层嵌套（如：主卧 › 衣柜 › 上层 › 收纳盒 A）</text>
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
  padding-bottom: calc(48rpx + env(safe-area-inset-bottom));
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 80rpx 0;
}

.name-col-full {
  padding-bottom: 24rpx;
  border-bottom: 1px solid $line;
}

.field-caption {
  font-size: 24rpx;
  font-weight: 600;
  color: $ink2;
}

.field-caption.required::after {
  content: '*';
  color: $red;
  margin-left: 4rpx;
}

.loc-name-input {
  margin-top: 12rpx;
  font-size: 32rpx;
  font-weight: 600;
  color: $ink;
  height: 56rpx;
}

.note-row {
  padding: 20rpx 0 4rpx;
}

.note-input {
  width: 100%;
  height: 130rpx;
  background: $surface-subtle;
  border-radius: 20rpx;
  padding: 18rpx 20rpx;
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
  border-radius: 24rpx;
  box-sizing: border-box;
  border: 1.5px solid transparent;
}

.type-option.active {
  background: $green-l;
  border-color: $green;
}

.type-label {
  margin-top: 10rpx;
  font-size: 22rpx;
  color: $ink2;
}

.type-option.active .type-label {
  color: $green-d;
  font-weight: 600;
}

.type-tip {
  display: block;
  font-size: 22rpx;
  color: $ink3;
  padding: 14rpx 0 4rpx;
}

.submit-wrap {
  margin-top: 40rpx;
}
</style>
