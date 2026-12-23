<script setup lang="ts">
import ListSkeleton from '@/components/ListSkeleton.vue'
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import {
  dissolveFamily,
  getMembers,
  leaveFamily,
  removeMember,
  setMemberRole,
  transferOwner
} from '@/api/family'
import type { FamilyMember } from '@/types/family'
import { ROLE_TEXT } from '@/utils/constants'
import { formatDate } from '@/utils/format'
import { confirm, errorMessage, toast, toastError } from '@/utils/ui'
import { useUserStore } from '@/stores/user'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'
import NicknameSheet from '@/components/NicknameSheet.vue'

const user = useUserStore()
const members = ref<FamilyMember[]>([])
const loading = ref(true)
const error = ref('')
const nicknameVisible = ref(false)
const nicknameInitial = ref('')

const self = computed(() => members.value.find((member) => member.self))
const role = computed(() => self.value?.role || user.family?.role || 'MEMBER')
const canManage = computed(() => role.value === 'OWNER' || role.value === 'ADMIN')
const isOwner = computed(() => role.value === 'OWNER')

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    members.value = await getMembers()
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}

async function changeRole(member: FamilyMember, nextRole: 'ADMIN' | 'MEMBER'): Promise<void> {
  const label = nextRole === 'ADMIN' ? '设为管理员' : '取消管理员'
  const ok = await confirm(`确定将「${member.nickname || `成员 #${member.userId}`}」${label}吗？`, label)
  if (!ok) {
    return
  }
  try {
    await setMemberRole(member.userId, nextRole)
    toast('已更新成员角色', 'success')
    await load()
  } catch (err) {
    toastError(err, '操作失败')
  }
}

async function transfer(member: FamilyMember): Promise<void> {
  const ok = await confirm('转让后你将变为管理员，创建者可解散家庭，确定继续吗？', '转让创建者', '转让')
  if (!ok) {
    return
  }
  try {
    await transferOwner(member.userId)
    toast('已转让创建者', 'success')
    await user.loadFamily()
    await load()
  } catch (err) {
    toastError(err, '操作失败')
  }
}

async function remove(member: FamilyMember): Promise<void> {
  const ok = await confirm(`移除后「${member.nickname || `成员 #${member.userId}`}」将立即失去家庭访问权，确定吗？`, '移除成员', '移除')
  if (!ok) {
    return
  }
  try {
    await removeMember(member.userId)
    toast('已移除成员', 'success')
    await load()
  } catch (err) {
    toastError(err, '操作失败')
  }
}

async function onLeave(): Promise<void> {
  const ok = await confirm('退出后需要重新加入才能查看家庭数据，确定退出吗？', '退出家庭', '退出')
  if (!ok) {
    return
  }
  try {
    await leaveFamily()
    user.clearFamily()
    toast('已退出家庭')
    uni.reLaunch({ url: '/pages/family-setup/index' })
  } catch (err) {
    toastError(err, '操作失败')
  }
}

async function onDissolve(): Promise<void> {
  const ok = await confirm('解散后家庭成员将全部退出，数据保留用于审计且无法恢复，确定解散吗？', '解散家庭', '解散')
  if (!ok) {
    return
  }
  try {
    await dissolveFamily()
    user.clearFamily()
    toast('家庭已解散')
    uni.reLaunch({ url: '/pages/family-setup/index' })
  } catch (err) {
    toastError(err, '操作失败')
  }
}

function openNickname(userId: number): void {
  const member = members.value.find((item) => item.userId === userId)
  nicknameInitial.value = member?.nickname || ''
  nicknameVisible.value = true
}

function openActions(userId: number): void {
  const member = members.value.find((item) => item.userId === userId)
  if (!member || !canManage.value || member.self || member.role === 'OWNER') {
    return
  }
  const actions: { label: string; run: () => Promise<void> }[] = []
  if (member.role === 'MEMBER') {
    actions.push({ label: '设为管理员', run: () => changeRole(member, 'ADMIN') })
  } else {
    actions.push({ label: '取消管理员', run: () => changeRole(member, 'MEMBER') })
  }
  if (isOwner.value) {
    actions.push({ label: '转让创建者', run: () => transfer(member) })
  }
  actions.push({ label: '移除成员', run: () => remove(member) })
  uni.showActionSheet({
    itemList: actions.map((action) => action.label),
    success: (res) => {
      actions[res.tapIndex]?.run()
    }
  })
}

onShow(load)
</script>

<template>
  <view class="page members-page">
    <list-skeleton v-if="loading" />
    <error-state v-else-if="error && members.length === 0" :message="error" @retry="load" />
    <empty-state v-else-if="members.length === 0" text="暂无家庭成员" />
    <template v-else>
      <view class="member-summary">
        <uni-icons type="staff-filled" size="22" color="#226042" />
        <text>家庭成员 · {{ members.length }} 人</text>
      </view>
      <view class="list">
        <view v-for="member in members" :key="member.userId" class="member-card card">
          <image v-if="member.avatar" class="avatar" :src="member.avatar" mode="aspectFill" />
          <view v-else class="avatar fallback">
            <uni-icons type="person-filled" size="20" color="#218357" />
          </view>
          <view class="member-main">
            <view class="member-name-row">
              <text class="member-name">{{ member.nickname || `成员 #${member.userId}` }}</text>
              <text class="role-tag" :class="member.role.toLowerCase()">{{ ROLE_TEXT[member.role] }}</text>
              <text v-if="member.self" class="self-tag">我</text>
            </view>
            <text class="member-sub">加入于 {{ formatDate(member.joinedAt) }}</text>
          </view>
          <view v-if="member.self" class="more-btn" @tap.stop="openNickname(member.userId)">
            <uni-icons type="compose" size="18" color="#9aa9a1" />
          </view>
          <view
            v-else-if="canManage && member.role !== 'OWNER'"
            class="more-btn"
            @tap.stop="openActions(member.userId)"
          >
            <uni-icons type="more-filled" size="18" color="#9aa9a1" />
          </view>
        </view>
      </view>

      <view class="manage-actions">
        <view v-if="!isOwner" class="btn btn-secondary action-btn" @tap="onLeave">退出家庭</view>
        <view v-if="isOwner" class="btn action-btn danger-btn" @tap="onDissolve">解散家庭</view>
        <text class="manage-tip">
          {{ isOwner ? '创建者需先转让创建者身份或直接解散家庭' : '退出后历史操作仍保留在家庭记录中' }}
        </text>
      </view>
    </template>

    <nickname-sheet v-model:visible="nicknameVisible" :initial="nicknameInitial" @saved="load" />
  </view>
</template>

<style scoped lang="scss">
.members-page {
  padding-top: 24rpx;
  padding-bottom: 40rpx;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 80rpx 0;
}

.list {
  margin-top: 8rpx;
}

.member-card {
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
}

.avatar {
  width: 88rpx;
  height: 88rpx;
  border-radius: 50%;
  flex-shrink: 0;
}

.avatar.fallback {
  background: $green-l;
  display: flex;
  align-items: center;
  justify-content: center;
}

.member-main {
  flex: 1;
  min-width: 0;
  margin-left: 24rpx;
}

.member-name-row {
  flex-wrap: wrap;
  row-gap: 8rpx;
  display: flex;
  align-items: center;
}

.member-name {
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
  max-width: 280rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.role-tag {
  margin-left: 12rpx;
  font-size: 20rpx;
  color: $ink2;
  background: $line;
  border-radius: $radius-pill;
  padding: 4rpx 14rpx;
}

.role-tag.owner {
  color: $green-d;
  background: $green-l;
}

.role-tag.admin {
  color: $blue;
  background: $blue-l;
}

.self-tag {
  margin-left: 8rpx;
  font-size: 20rpx;
  color: $ink3;
}

.member-sub {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: $ink3;
}

.more-btn {
  width: 56rpx;
  height: 56rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.manage-actions {
  margin-top: 32rpx;
}

.action-btn {
  height: 84rpx;
  font-size: 27rpx;
}

.danger-btn {
  color: $red;
  background: $red-l;
  border: 1px solid $line;
}

.manage-tip {
  display: block;
  text-align: center;
  font-size: 21rpx;
  color: $ink3;
  margin-top: 16rpx;
  line-height: 1.6;
}
.member-summary {
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 24rpx;
  color: $green-d;
  background: $green-l;
  border-radius: $radius-md;
  margin-bottom: 20rpx;
  font-weight: 600;
}
</style>
