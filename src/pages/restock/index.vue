<script setup lang="ts">
import { computed, ref } from 'vue'
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import { cancelRestock, listRestock, stockRestock } from '@/api/restock'
import type { PurchaseResult, RestockStatus, RestockView } from '@/types/restock'
import type { FlatLocation } from '@/types/location'
import { useCatalogStore } from '@/stores/catalog'
import { useRestockStore } from '@/stores/restock'
import { useUserStore } from '@/stores/user'
import { ensureLogin } from '@/utils/authGuard'
import { loadFlatLocations, locationNameMap } from '@/utils/locationTree'
import { idempotencyKey } from '@/utils/idempotency'
import { confirm, errorMessage, toast, toastError } from '@/utils/ui'
import FilterChips from '@/components/FilterChips.vue'
import RestockCard from '@/components/RestockCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'
import GuestGuide from '@/components/GuestGuide.vue'
import RestockAddSheet from '@/components/sheets/RestockAddSheet.vue'
import PurchaseSheet from '@/components/sheets/PurchaseSheet.vue'

const catalog = useCatalogStore()
const restockStore = useRestockStore()
const user = useUserStore()
const tab = ref<RestockStatus>('PENDING')
const list = ref<RestockView[]>([])
const locations = ref<FlatLocation[]>([])
const loading = ref(false)
const error = ref('')
const selectedIds = ref<number[]>([])
const addVisible = ref(false)
const editVisible = ref(false)
const purchasing = ref(false)
const editingRecord = ref<RestockView | null>(null)
let loadedOnce = false

const tabOptions: { label: string; value: RestockStatus }[] = [
  { label: '待购买', value: 'PENDING' },
  { label: '已购买', value: 'PURCHASED' },
  { label: '已取消', value: 'CANCELED' }
]

const names = computed(() => locationNameMap(locations.value))

const selectedRecords = computed(() =>
  list.value.filter((record) => selectedIds.value.includes(record.id))
)

async function load(): Promise<void> {
  if (!user.isLoggedIn) {
    loading.value = false
    return
  }
  loading.value = true
  error.value = ''
  try {
    list.value = await listRestock(tab.value)
    loadedOnce = true
    if (!locations.value.length) {
      try {
        locations.value = await loadFlatLocations()
      } catch (err) {
        locations.value = []
      }
    }
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}

function onTabChange(value: string | number): void {
  tab.value = value as RestockStatus
  selectedIds.value = []
  load()
}

function toggleSelect(id: number): void {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter((item) => item !== id)
  } else {
    selectedIds.value = selectedIds.value.concat(id)
  }
}

function openEdit(id: number): void {
  const record = list.value.find((item) => item.id === id)
  if (!record) {
    return
  }
  editingRecord.value = record
  editVisible.value = true
}

async function onCancel(id: number): Promise<void> {
  const record = list.value.find((item) => item.id === id)
  if (!record) {
    return
  }
  const ok = await confirm(`确定取消「${record.name}」的补货项吗？`, '取消补货')
  if (!ok) {
    return
  }
  try {
    await cancelRestock(record.id)
    toast('已取消', 'success')
    restockStore.refreshPendingCount()
    load()
  } catch (err) {
    toastError(err, '取消失败')
  }
}

async function onStock(id: number): Promise<void> {
  const record = list.value.find((item) => item.id === id)
  if (!record) {
    return
  }
  const ok = await confirm(`确认将「${record.name}」入库？`, '补入库')
  if (!ok) {
    return
  }
  try {
    await stockRestock(record.id, idempotencyKey())
    toast('已入库', 'success')
    catalog.markItemsDirty()
    catalog.markLocationsDirty()
    restockStore.refreshPendingCount()
    load()
  } catch (err) {
    toastError(err, '入库失败')
  }
}

function onAdded(): void {
  restockStore.refreshPendingCount()
  load()
}

function onPurchased(result: PurchaseResult): void {
  restockStore.refreshPendingCount()
  if (result.success.length > 0) {
    catalog.markItemsDirty()
    catalog.markLocationsDirty()
    selectedIds.value = selectedIds.value.filter(
      (id) => !result.success.some((item) => item.id === id)
    )
  }
  load()
}

function openPurchase(): void {
  if (selectedIds.value.length === 0) {
    toast('请选择要采购的补货项')
    return
  }
  purchasing.value = true
}

function openAdd(): void {
  if (!ensureLogin()) {
    return
  }
  addVisible.value = true
}

function goLogin(): void {
  uni.navigateTo({ url: '/pages/login/index?from=guard' })
}

onShow(() => {
  if (!user.isLoggedIn) {
    return
  }
  load()
})

onPullDownRefresh(async () => {
  if (user.isLoggedIn) {
    await load()
  }
  uni.stopPullDownRefresh()
})
</script>

<template>
  <view class="page restock-page">
    <guest-guide
      v-if="!user.isLoggedIn"
      icon="cart-filled"
      title="登录后管理补货清单"
      desc="把快用完的物品加入待购，采购后一键入库"
      @login="goLogin"
    />
    <template v-else>
    <view class="tab-row">
      <filter-chips :options="tabOptions" :model-value="tab" @update:model-value="onTabChange" />
    </view>

    <view v-if="loading && !loadedOnce" class="loading-tip">加载中…</view>
    <error-state v-else-if="error && list.length === 0" :message="error" @retry="load" />
    <empty-state
      v-else-if="!loading && list.length === 0"
      :text="tab === 'PENDING' ? '暂无待购项，把快用完的东西加进来吧' : tab === 'PURCHASED' ? '还没有采购记录' : '没有已取消的补货项'"
      :action-text="tab === 'PENDING' ? '手动添加' : ''"
      @action="openAdd"
    />
    <template v-else>
      <view class="list">
        <restock-card
          v-for="record in list"
          :key="record.id"
          :record="record"
          :selectable="tab === 'PENDING'"
          :selected="selectedIds.includes(record.id)"
          :pending="tab === 'PENDING'"
          :location-name="record.locationId ? names[record.locationId] || '' : ''"
          @toggle="toggleSelect(record.id)"
          @edit="openEdit(record.id)"
          @cancel="onCancel(record.id)"
          @stock="onStock(record.id)"
        />
      </view>
    </template>

    <view v-if="tab === 'PENDING'" class="purchase-bar" :class="{ visible: selectedIds.length > 0 }">
      <text class="purchase-count">已选 {{ selectedIds.length }} 项</text>
      <view class="btn btn-primary purchase-btn" @tap="openPurchase">确认购买 ({{ selectedIds.length }})</view>
    </view>

    <view v-if="tab === 'PENDING'" class="fab" @tap="openAdd">
      <uni-icons type="plusempty" size="26" color="#ffffff" />
    </view>

    <restock-add-sheet v-model:visible="addVisible" @done="onAdded" />
    <restock-add-sheet v-model:visible="editVisible" :record="editingRecord" @done="onAdded" />
    <purchase-sheet v-model:visible="purchasing" :records="selectedRecords" @done="onPurchased" />
    </template>
  </view>
</template>

<style scoped lang="scss">
.restock-page {
  padding-top: 24rpx;
  padding-bottom: 180rpx;
}

.tab-row {
  margin-bottom: 16rpx;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 60rpx 0;
}

.list {
  margin-top: 8rpx;
}

.purchase-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  background: $card;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  display: none;
  align-items: center;
  box-shadow: 0 -4rpx 20rpx rgba(28, 74, 54, 0.06);
  z-index: 30;
}

.purchase-bar.visible {
  display: flex;
}

.purchase-count {
  flex: 1;
  font-size: 26rpx;
  color: $ink2;
}

.purchase-btn {
  width: 360rpx;
  height: 88rpx;
  font-size: 28rpx;
}
</style>
