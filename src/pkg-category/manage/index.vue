<script setup lang="ts">
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { createCategory, deleteCategory, listCategories, updateCategory } from '@/api/category'
import type { Category } from '@/types/item'
import { CATEGORY_ICON_OPTIONS, LOCATION_TYPE_OPTIONS } from '@/utils/constants'
import { ApiError } from '@/utils/request'
import { confirm, errorMessage, toast, toastError } from '@/utils/ui'
import { useCatalogStore } from '@/stores/catalog'
import FilterChips from '@/components/FilterChips.vue'
import CategoryIcon from '@/components/CategoryIcon.vue'
import ErrorState from '@/components/ErrorState.vue'
import BottomSheet from '@/components/BottomSheet.vue'

const catalog = useCatalogStore()
const tab = ref<'item' | 'location'>('item')
const categories = ref<Category[]>([])
const loading = ref(true)
const error = ref('')
const sheetVisible = ref(false)
const editing = ref<Category | null>(null)
const formName = ref('')
const formIcon = ref('daily')
const formSort = ref('0')
const submitting = ref(false)

const tabOptions: { label: string; value: 'item' | 'location' }[] = [
  { label: '物品分类', value: 'item' },
  { label: '位置类型', value: 'location' }
]

const sheetTitle = computed(() => (editing.value ? '编辑分类' : '新增分类'))

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    categories.value = await listCategories()
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}

function onTabChange(value: string | number): void {
  tab.value = value as 'item' | 'location'
}

function openCreate(): void {
  editing.value = null
  formName.value = ''
  formIcon.value = 'daily'
  formSort.value = String(categories.value.length)
  sheetVisible.value = true
}

function openEdit(id: number): void {
  const category = categories.value.find((item) => item.id === id)
  if (!category) {
    return
  }
  if (category.isProtected) {
    toast('保护分类不可编辑')
    return
  }
  editing.value = category
  formName.value = category.name
  formIcon.value = category.iconKey
  formSort.value = String(category.sortOrder)
  sheetVisible.value = true
}

async function onDelete(id: number): Promise<void> {
  const category = categories.value.find((item) => item.id === id)
  if (!category) {
    return
  }
  if (category.isProtected) {
    toast('保护分类不可删除')
    return
  }
  const ok = await confirm(`删除分类「${category.name}」后不可恢复，确定删除吗？`, '删除分类', '删除')
  if (!ok) {
    return
  }
  try {
    await deleteCategory(category.id)
    catalog.invalidateCategories()
    toast('已删除', 'success')
    load()
  } catch (err) {
    if (err instanceof ApiError && err.code === 12010) {
      toast('分类下还有物品，请先迁移物品')
      return
    }
    toastError(err, '删除失败')
  }
}

async function onSubmit(): Promise<void> {
  if (submitting.value) {
    return
  }
  if (!formName.value.trim()) {
    toast('请输入分类名称')
    return
  }
  if (formName.value.trim().length > 32) {
    toast('分类名称不能超过 32 个字')
    return
  }
  submitting.value = true
  try {
    const payload = {
      name: formName.value.trim(),
      iconKey: formIcon.value,
      sortOrder: Number(formSort.value) || 0
    }
    if (editing.value) {
      await updateCategory(editing.value.id, payload)
      toast('已保存', 'success')
    } else {
      await createCategory(payload)
      toast('分类已创建', 'success')
    }
    catalog.invalidateCategories()
    sheetVisible.value = false
    load()
  } catch (err) {
    if (err instanceof ApiError && err.code === 12011) {
      toast('分类名称已存在')
      return
    }
    if (err instanceof ApiError && err.code === 12012) {
      toast('保护分类不可修改')
      return
    }
    toastError(err, '保存失败')
  } finally {
    submitting.value = false
  }
}

onShow(load)
</script>

<template>
  <view class="page category-page">
    <filter-chips :options="tabOptions" :model-value="tab" @update:model-value="onTabChange" />

    <template v-if="tab === 'item'">
      <view v-if="loading" class="loading-tip">加载中…</view>
      <error-state v-else-if="error" :message="error" @retry="load" />
      <view v-else class="card list-card">
        <view class="list-head">
          <text class="list-title">物品分类</text>
          <text class="list-add" @tap="openCreate">+ 新增</text>
        </view>
        <view v-for="category in categories" :key="category.id" class="category-row">
          <category-icon :icon-key="category.iconKey" size="sm" />
          <view class="row-main">
            <view class="row-title">
              <text class="cat-name">{{ category.name }}</text>
              <text v-if="category.isProtected" class="protect-tag">保护</text>
            </view>
            <text class="cat-sub">{{ category.itemCount }} 件物品</text>
          </view>
          <view class="row-actions">
            <text class="row-link" @tap="openEdit(category.id)">编辑</text>
            <text class="row-link danger" @tap="onDelete(category.id)">删除</text>
          </view>
        </view>
      </view>
    </template>

    <template v-else>
      <view class="card list-card">
        <view class="list-head">
          <text class="list-title">位置类型</text>
        </view>
        <view v-for="option in LOCATION_TYPE_OPTIONS" :key="option.value" class="type-row">
          <view class="type-icon">
            <uni-icons :type="option.icon" size="18" color="#218357" />
          </view>
          <text class="type-name">{{ option.label }}</text>
        </view>
        <text class="type-tip">位置的新增、编辑与删除请在「位置」页完成</text>
      </view>
    </template>

    <bottom-sheet v-model:visible="sheetVisible" :title="sheetTitle">
      <view class="form-block">
        <view class="form-item">
          <text class="form-label required">分类名称</text>
          <input v-model="formName" class="form-input" placeholder="例如：清洁用品" placeholder-class="form-placeholder" maxlength="32" />
        </view>
        <view class="form-item">
          <text class="form-label">排序</text>
          <input v-model="formSort" class="form-input" type="number" placeholder="0" placeholder-class="form-placeholder" />
        </view>
        <text class="icon-title">选择图标</text>
        <view class="icon-grid">
          <view
            v-for="option in CATEGORY_ICON_OPTIONS"
            :key="option.key"
            class="icon-option"
            :class="{ active: formIcon === option.key }"
            @tap="formIcon = option.key"
          >
            <category-icon :icon-key="option.key" size="sm" />
            <text class="icon-label">{{ option.label }}</text>
          </view>
        </view>
      </view>
      <template #footer>
        <view class="btn btn-primary" :class="{ disabled: submitting }" @tap="onSubmit">
          {{ submitting ? '保存中…' : '保存' }}
        </view>
      </template>
    </bottom-sheet>
  </view>
</template>

<style scoped lang="scss">
.category-page {
  padding-top: 24rpx;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 80rpx 0;
}

.list-card {
  margin-top: 16rpx;
}

.list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8rpx;
}

.list-title {
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
}

.list-add {
  font-size: 24rpx;
  color: $green-d;
  padding: 12rpx 0 12rpx 20rpx;
}

.category-row {
  display: flex;
  align-items: center;
  padding: 20rpx 0;
  border-bottom: 1px solid $line;
}

.category-row:last-child {
  border-bottom: none;
}

.row-main {
  flex: 1;
  min-width: 0;
  margin-left: 20rpx;
}

.row-title {
  display: flex;
  align-items: center;
}

.cat-name {
  font-size: 28rpx;
  color: $ink;
}

.protect-tag {
  margin-left: 10rpx;
  font-size: 18rpx;
  color: $ink3;
  border: 1px solid $line;
  border-radius: 8rpx;
  padding: 0 8rpx;
}

.cat-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink3;
}

.row-actions {
  display: flex;
  align-items: center;
}

.row-link {
  font-size: 24rpx;
  color: $green-d;
  padding: 12rpx 8rpx;
}

.row-link.danger {
  color: $red;
}

.type-row {
  display: flex;
  align-items: center;
  padding: 18rpx 0;
  border-bottom: 1px solid $line;
}

.type-row:last-child {
  border-bottom: none;
}

.type-icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: $green-l;
  display: flex;
  align-items: center;
  justify-content: center;
}

.type-name {
  margin-left: 20rpx;
  font-size: 28rpx;
  color: $ink;
}

.type-tip {
  display: block;
  font-size: 22rpx;
  color: $ink3;
  line-height: 1.6;
  padding: 20rpx 0 8rpx;
}

.form-block {
  padding-bottom: 12rpx;
}

.icon-title {
  display: block;
  font-size: 26rpx;
  color: $ink2;
  margin: 20rpx 0 8rpx;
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
  padding: 12rpx 0;
  border-radius: 20rpx;
}

.icon-option.active {
  background: $green-l;
}

.icon-label {
  margin-top: 8rpx;
  font-size: 20rpx;
  color: $ink2;
}
</style>
