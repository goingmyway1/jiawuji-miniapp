<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useUserStore } from '@/stores/user'
import { toast, toastError } from '@/utils/ui'
import BottomSheet from '@/components/BottomSheet.vue'

const props = withDefaults(defineProps<{ visible: boolean; initial?: string }>(), {
  initial: ''
})

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'saved', nickname: string): void
}>()

// 与后端保持一致：2-12 个字符，仅中文、字母、数字、下划线
const NICKNAME_PATTERN = /^[\p{Script=Han}A-Za-z0-9_]{2,12}$/u

const user = useUserStore()
const value = ref('')
const saving = ref(false)
const canSave = computed(() => !saving.value && NICKNAME_PATTERN.test(value.value.trim()))

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      value.value = props.initial || user.user?.nickname || ''
      saving.value = false
    }
  },
  { immediate: true }
)

function close(): void {
  if (!saving.value) {
    emit('update:visible', false)
  }
}

async function save(): Promise<void> {
  const nickname = value.value.trim()
  if (!NICKNAME_PATTERN.test(nickname)) {
    toast('昵称需为 2-12 个字符，仅支持中文、字母、数字、下划线')
    return
  }
  if (nickname === (user.user?.nickname || '')) {
    emit('update:visible', false)
    return
  }
  saving.value = true
  try {
    await user.updateNickname(nickname)
    toast('昵称已更新', 'success')
    emit('saved', nickname)
    emit('update:visible', false)
  } catch (error) {
    toastError(error, '保存失败')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <bottom-sheet
    :visible="visible"
    title="修改昵称"
    :closable="!saving"
    @update:visible="emit('update:visible', $event)"
  >
    <view class="nickname-form">
      <input
        v-model="value"
        class="nickname-input"
        maxlength="12"
        placeholder="2-12 个字符"
        placeholder-class="form-placeholder"
        :disabled="saving"
        confirm-type="done"
        @confirm="save"
      />
      <text class="nickname-tip">支持中文、字母、数字、下划线，家庭成员会看到这个昵称</text>
    </view>
    <template #footer>
      <view class="btn btn-primary nickname-btn" :class="{ disabled: !canSave }" @tap="save">
        {{ saving ? '保存中…' : '保存' }}
      </view>
    </template>
  </bottom-sheet>
</template>

<style scoped lang="scss">
.nickname-form {
  padding: 8rpx 0 4rpx;
}

.nickname-input {
  height: 88rpx;
  padding: 0 24rpx;
  background: $bg;
  border-radius: 20rpx;
  font-size: 28rpx;
  color: $ink;
}

.nickname-tip {
  display: block;
  margin-top: 16rpx;
  font-size: 22rpx;
  color: $ink3;
  line-height: 1.6;
}

.nickname-btn {
  width: 100%;
}
</style>
