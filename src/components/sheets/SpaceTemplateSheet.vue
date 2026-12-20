<script setup lang="ts">
import { ref } from 'vue'
import { applyLocationTemplate } from '@/api/location'
import { SPACE_TEMPLATE_OPTIONS } from '@/utils/constants'
import { toast, toastError } from '@/utils/ui'
import { useCatalogStore } from '@/stores/catalog'
import BottomSheet from '@/components/BottomSheet.vue'

defineProps<{ visible: boolean }>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'done', createdCount: number): void
}>()

const catalog = useCatalogStore()
const selectedKey = ref<string>('couple_nest')
const applying = ref(false)

function selectTemplate(key: string): void {
  selectedKey.value = key
}

async function onApply(): Promise<void> {
  if (applying.value) {
    return
  }
  applying.value = true
  try {
    const res = await applyLocationTemplate(selectedKey.value, true)
    catalog.markLocationsDirty()
    toast(
      res.createdCount > 0 ? `已生成 ${res.createdCount} 个收纳空间` : '当前家庭已包含该模板空间',
      'success'
    )
    emit('update:visible', false)
    emit('done', res.createdCount)
  } catch (err) {
    toastError(err, '应用空间模板失败')
  } finally {
    applying.value = false
  }
}
</script>

<template>
  <bottom-sheet
    :visible="visible"
    title="按户型一键生成空间"
    @update:visible="emit('update:visible', $event)"
  >
    <view class="tpl-sheet">
      <text class="tpl-lead">选一个最接近你家的居住形态，自动生成常用房间、冰箱与收纳柜（已有同名位置会自动跳过）：</text>
      <view
        v-for="tpl in SPACE_TEMPLATE_OPTIONS"
        :key="tpl.key"
        class="tpl-card"
        :class="{ active: selectedKey === tpl.key }"
        @tap="selectTemplate(tpl.key)"
      >
        <view class="tpl-head">
          <text class="tpl-title">{{ tpl.title }}</text>
          <text class="tpl-badge">{{ tpl.badge }}</text>
        </view>
        <text class="tpl-desc">{{ tpl.desc }}</text>
        <view class="tpl-rooms">
          <text v-for="room in tpl.roomsPreview" :key="room" class="tpl-room-pill">{{ room }}</text>
        </view>
      </view>
    </view>
    <template #footer>
      <view class="btn btn-primary" :class="{ disabled: applying }" @tap="onApply">
        {{ applying ? '生成中…' : '一键生成空间结构' }}
      </view>
    </template>
  </bottom-sheet>
</template>

<style scoped lang="scss">
.tpl-sheet {
  padding-bottom: 16rpx;
}

.tpl-lead {
  display: block;
  font-size: 24rpx;
  color: $ink2;
  line-height: 1.6;
  margin-bottom: 20rpx;
}

.tpl-card {
  padding: 22rpx 24rpx;
  border-radius: 26rpx;
  background: $surface-subtle;
  border: 1.5px solid transparent;
  margin-bottom: 16rpx;
  transition: all 0.15s ease;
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

.tpl-title {
  font-size: 28rpx;
  font-weight: 700;
  color: $ink;
}

.tpl-card.active .tpl-title {
  color: $green-d;
}

.tpl-badge {
  font-size: 21rpx;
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
  margin-top: 14rpx;
}

.tpl-room-pill {
  font-size: 21rpx;
  padding: 4rpx 14rpx;
  border-radius: 10rpx;
  background: $card;
  color: $ink2;
}
</style>
