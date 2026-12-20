<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { listItems } from '@/api/item'
import type { ItemSummary } from '@/types/item'
import { CATEGORY_ICON_MAP } from '@/utils/constants'
import { quantityText } from '@/utils/format'
import { formatLocationPath } from '@/utils/locationTree'
import { useCatalogStore } from '@/stores/catalog'
import { useUserStore } from '@/stores/user'
import CategoryIcon from './CategoryIcon.vue'

withDefaults(defineProps<{ placeholder?: string }>(), { placeholder: '搜索物品名称' })

const emit = defineEmits<{ (e: 'select', item: ItemSummary): void }>()

const catalog = useCatalogStore()
const user = useUserStore()
const keyword = ref('')
const list = ref<ItemSummary[]>([])
const loading = ref(false)
const loaded = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null

async function search(): Promise<void> {
  if (!user.isLoggedIn) {
    list.value = []
    loaded.value = true
    return
  }
  loading.value = true
  try {
    const result = await listItems({ keyword: keyword.value || undefined, page: 1, size: 8, sort: 'recent' })
    list.value = result.list
    loaded.value = true
  } catch (error) {
    list.value = []
  } finally {
    loading.value = false
  }
}

function onInput(event: { detail: { value: string } }): void {
  keyword.value = event.detail.value
  if (timer) {
    clearTimeout(timer)
  }
  timer = setTimeout(search, 300)
}

function select(id: number): void {
  const target = list.value.find((entry) => entry.id === id)
  if (target) {
    emit('select', target)
  }
}

function locationLabel(item: ItemSummary): string {
  const path = formatLocationPath(item.locationPath, item.locationName, '')
  return path ? `🏠 › ${path}` : '未指定位置'
}

function iconName(item: ItemSummary): string {
  const category = catalog.categories.find((entry) => entry.id === item.categoryId)
  return (category && CATEGORY_ICON_MAP[category.iconKey]) || 'more-filled'
}

search()

onUnmounted(() => {
  if (timer) {
    clearTimeout(timer)
  }
})
</script>

<template>
  <view class="item-picker">
    <view class="search-box">
      <uni-icons type="search" size="16" color="#9aa9a1" />
      <input
        class="search-input"
        :value="keyword"
        :placeholder="placeholder"
        placeholder-class="ph"
        @input="onInput"
      />
    </view>
    <view v-if="loading" class="picker-tip">加载中…</view>
    <scroll-view v-else scroll-y class="picker-list">
      <view
        v-for="item in list"
        :key="item.id"
        class="picker-row"
        @tap="select(item.id)"
      >
        <category-icon size="sm" :icon="iconName(item)" />
        <view class="picker-main">
          <text class="picker-name">{{ item.name }}</text>
          <text class="picker-sub">{{ quantityText(item.quantity, item.unit) }} · {{ locationLabel(item) }}</text>
        </view>
      </view>
      <view v-if="loaded && !user.isLoggedIn" class="picker-tip">登录后可选择物品</view>
      <view v-else-if="loaded && list.length === 0" class="picker-tip">没有找到物品</view>
    </scroll-view>
  </view>
</template>

<style scoped lang="scss">
.search-box {
  display: flex;
  align-items: center;
  height: 80rpx;
  background: $bg;
  border-radius: $radius-pill;
  padding: 0 24rpx;
}

.search-input {
  flex: 1;
  margin-left: 12rpx;
  font-size: 26rpx;
  color: $ink;
}

.ph {
  color: $ink3;
}

.picker-tip {
  padding: 28rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
}

.picker-list {
  max-height: 460rpx;
  margin-top: 12rpx;
}

.picker-row {
  display: flex;
  align-items: center;
  padding: 20rpx 0;
  border-bottom: 1px solid $line;
}

.picker-main {
  margin-left: 20rpx;
  flex: 1;
  min-width: 0;
}

.picker-name {
  display: block;
  font-size: 28rpx;
  color: $ink;
}

.picker-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink2;
}
</style>
