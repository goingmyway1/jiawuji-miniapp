<script setup lang="ts">
import { useFamilySharing } from '@/composables/useFamilySharing'
const sharing = useFamilySharing()
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useInviteCode } from '@/composables/useInviteCode'
import { refreshInviteCode, updateFamily } from '@/api/family'
import { useRestockStore } from '@/stores/restock'
import { useUserStore } from '@/stores/user'
import { ApiError, getDataRevision } from '@/utils/request'
import { FAMILY_ICON_OPTIONS, familyIcon } from '@/utils/constants'
import { formatDate } from '@/utils/format'
import { features } from '@/utils/features'
import { confirm, errorMessage, getWindowMetrics, toast, toastError } from '@/utils/ui'
import ListSkeleton from '@/components/ListSkeleton.vue'
import ErrorState from '@/components/ErrorState.vue'
import GuestGuide from '@/components/GuestGuide.vue'
import NicknameSheet from '@/components/NicknameSheet.vue'

const user = useUserStore()
const restockStore = useRestockStore()
// 自定义导航栏：背景图铺到屏幕顶部，内容需避开状态栏
const statusBarHeight = getWindowMetrics().statusBarHeight
const loading = ref(true)
const error = ref('')
const editVisible = ref(false)
const nicknameVisible = ref(false)
const familyName = ref('')
const familyIconKey = ref('house')
const saving = ref(false)
let refreshing = false
let lastRead: { familyId: number; revision: number; time: number } | undefined

const family = computed(() => user.family)
const showMembers = computed(() => sharing.value || (family.value?.memberCount ?? 0) > 1)
// #ifdef FAMILY_SHARING
const { expired, copyCode } = useInviteCode()
const maskedCode = computed(() => {
  const code = family.value?.inviteCode || ''
  if (code.length <= 4) {
    return code
  }
  return `${code.slice(0, 2)}****${code.slice(-2)}`
})

// #endif
interface MenuEntry {
  key: string
  label: string
  icon: string
  action: () => void
}

const menus = computed(() => {
  const entries: MenuEntry[] = [
    { key: 'checklists', label: '常备清单自检', icon: 'checkbox-filled', action: goChecklists },
// #ifdef FAMILY_SHARING
    { key: 'invite', label: '邀请成员', icon: 'paperplane-filled', action: goInvite },
// #endif
    { key: 'members', label: '家庭成员', icon: 'staff-filled', action: goMembers },
    { key: 'category', label: '分类管理', icon: 'list', action: goCategories }
  ]
  if (features.familyAdmin && user.canManage) {
    entries.push({ key: 'familyEdit', label: '家庭名称与图标', icon: 'compose', action: openEdit })
  }
  if (features.history) {
    entries.push({ key: 'history', label: '操作历史', icon: 'calendar', action: goHistory })
  }
  if (features.stats) {
    entries.push({ key: 'stats', label: '统计分析', icon: 'bars', action: goStats })
  }
  if (features.notificationSettings) {
    entries.push({ key: 'settings', label: '提醒设置', icon: 'notification-filled', action: goSettings })
  }
  if (features.message) {
    entries.push({ key: 'message', label: '消息中心', icon: 'chat-filled', action: goMessage })
  }
  const groups = [
    { title: '家庭管理', keys: ['invite', 'members', 'familyEdit'] },
    { title: '物品管理', keys: ['checklists', 'category'] },
    { title: '数据与记录', keys: ['stats', 'history'] },
    { title: '消息与提醒', keys: ['message', 'settings'] }
  ]
  return groups.map(group => ({
    title: group.title,
    rows: entries.filter(entry => group.keys.includes(entry.key) &&
      (entry.key !== 'invite' || sharing.value) && (entry.key !== 'members' || showMembers.value))
  })).filter(group => group.rows.length)
})

async function load(): Promise<void> {
  restockStore.syncTabBarBadge()
  if (!user.isLoggedIn) {
    loading.value = false
    return
  }
  const revision = getDataRevision()
  if (lastRead && lastRead.familyId === user.family?.id && lastRead.revision === revision &&
      Date.now() - lastRead.time < 10000) return
  if (refreshing) {
    return
  }
  refreshing = true
  error.value = ''
  try {
    const [result, profileLoaded] = await Promise.all([
      user.loadFamily(),
      user.loadProfile().then(() => true, () => false)
    ])
    if (result && profileLoaded && revision === getDataRevision()) {
      lastRead = { familyId: result.id, revision, time: Date.now() }
    }
    if (!result) {
      uni.reLaunch({ url: '/pages/family-setup/index' })
    }
  } catch (err) {
    if (err instanceof ApiError && err.code === 11001) {
      return
    }
    error.value = errorMessage(err)
  } finally {
    loading.value = false
    refreshing = false
  }
}

function goLogin(): void {
  uni.navigateTo({ url: '/pages/login/index?from=guard' })
}

function goChecklists(): void {
  uni.navigateTo({ url: '/pkg-family/checklists/index' })
}

function goAgreement(): void {
  uni.navigateTo({ url: '/pkg-legal/agreement/index' })
}

function goPrivacy(): void {
  uni.navigateTo({ url: '/pkg-legal/privacy/index' })
}

function goAccount(): void {
  uni.navigateTo({ url: '/pkg-family/account/index' })
}

async function onLogout(): Promise<void> {
  const ok = await confirm('退出后需要重新登录才能继续使用，确定退出吗？', '退出登录', '退出')
  if (!ok) {
    return
  }
  user.logout()
  toast('已退出登录')
  uni.reLaunch({ url: '/pages/home/index' })
}

// #ifdef FAMILY_SHARING
async function onRefreshCode(): Promise<void> {
  const ok = await confirm('刷新后旧邀请码立即失效，确定继续吗？', '刷新邀请码')
  if (!ok) {
    return
  }
  try {
    const result = await refreshInviteCode()
    user.setFamily(result)
    toast('邀请码已刷新', 'success')
  } catch (err) {
    toastError(err, '刷新失败')
  }
}

function goInvite(): void {
  uni.navigateTo({ url: '/pkg-family/invite/index' })
}

// #endif
function goMembers(): void {
  if (!showMembers.value) return
  uni.navigateTo({ url: '/pkg-family/members/index' })
}

function goCategories(): void {
  uni.navigateTo({ url: '/pkg-category/manage/index' })
}

function goHistory(): void {
  uni.navigateTo({ url: '/pkg-family/history/index' })
}

function goStats(): void {
  uni.navigateTo({ url: '/pkg-family/stats/index' })
}

function goSettings(): void {
  uni.navigateTo({ url: '/pkg-family/settings/index' })
}

function goMessage(): void {
  uni.navigateTo({ url: '/pkg-message/index/index' })
}

function openNickname(): void {
  nicknameVisible.value = true
}

function openEdit(): void {
  if (!family.value) {
    return
  }
  familyName.value = family.value.name
  familyIconKey.value = family.value.iconKey || 'house'
  editVisible.value = true
}

function closeEdit(): void {
  if (saving.value) {
    return
  }
  editVisible.value = false
}

async function saveEdit(): Promise<void> {
  const name = familyName.value.trim()
  if (!name) {
    toast('家庭名称不能为空')
    return
  }
  saving.value = true
  try {
    const result = await updateFamily({ name, iconKey: familyIconKey.value })
    user.setFamily(result)
    editVisible.value = false
    toast('家庭信息已更新', 'success')
  } catch (err) {
    toastError(err, '保存失败')
  } finally {
    saving.value = false
  }
}

onShow(load)
</script>

<template>
  <view class="page family-page" :style="{ paddingTop: `${statusBarHeight + 8}px` }">
    <view class="bg-hero">
      <image class="bg-hero-img" src="/static/bg/family-bg.jpg" mode="widthFix" />
      <view class="bg-hero-warm" />
      <view class="bg-hero-fade" />
    </view>
    <view class="family-content">
      <guest-guide
        v-if="!user.isLoggedIn"
        icon="person-filled"
        title="登录后管理你的家庭"
        desc="登录后管理家中物品、位置和库存"
        @login="goLogin"
      />
      <list-skeleton v-else-if="loading" />
      <error-state v-else-if="error" :message="error" @retry="load" />
      <template v-else-if="family">
        <view class="profile-row" @tap="openNickname">
          <view class="profile-avatar">
            <image class="profile-pic" :src="user.user?.avatar || '/static/brand/guigui.png'" mode="aspectFill" />
          </view>
          <view class="profile-main">
            <view class="profile-name-row">
              <text class="profile-name">{{ user.user?.nickname || '设置昵称' }}</text>
              <uni-icons type="right" size="16" color="#9c9488" />
            </view>
            <text class="profile-sub">{{ showMembers ? '家庭成员会看到这个昵称' : '个人资料' }}</text>
          </view>
        </view>

        <view class="family-card card" @tap="goMembers">
          <view class="family-icon">
            <uni-icons :type="familyIcon(family.iconKey)" size="26" color="#226042" />
          </view>
          <view class="family-main">
            <text class="family-title">{{ family.name }}</text>
            <text v-if="showMembers" class="family-sub num-tabular">{{ family.memberCount }} 位成员 · 查看家庭成员</text>
            <text v-else class="family-sub">我的收纳空间</text>
          </view>
          <uni-icons v-if="showMembers" type="right" size="16" color="#9c9488" />
        </view>

<!-- #ifdef FAMILY_SHARING -->
        <view v-if="sharing && expired" class="invite-card card invite-head">
          <view class="invite-copy">
            <text class="invite-title">家庭邀请码已过期</text>
            <text class="invite-tip">{{ user.canManage ? '刷新后可继续邀请家人' : '请联系家庭管理员刷新邀请码' }}</text>
          </view>
          <view v-if="user.canManage" class="copy-pill renew" @tap="onRefreshCode">刷新邀请码</view>
        </view>
        <view v-else-if="sharing" class="invite-card card">
          <view class="invite-head">
            <text class="invite-title">家庭邀请码</text>
            <text class="invite-expire num-tabular">有效期至 {{ formatDate(family.inviteCodeExpireAt) }}</text>
          </view>
          <view class="invite-code-row">
            <text class="invite-code num-tabular">{{ maskedCode }}</text>
            <view class="copy-pill" @tap="copyCode">复制</view>
          </view>
          <view v-if="user.canManage" class="invite-refresh">
            <text class="link" @tap="onRefreshCode">刷新邀请码</text>
          </view>
          <text class="invite-tip">分享给家人，对方输入邀请码即可加入同一个家</text>
        </view>

<!-- #endif -->
        <view v-for="group in menus" :key="group.title">
          <text class="group-label">{{ group.title }}</text>
          <view class="menu-card card">
            <view v-for="entry in group.rows" :key="entry.key" class="menu-row" @tap="entry.action()">
              <view class="menu-icon" :class="{ terra: entry.key === 'checklists' }">
                <uni-icons
                  :type="entry.icon"
                  size="18"
                  :color="entry.key === 'checklists' ? '#c8663e' : '#226042'"
                />
              </view>
              <text class="menu-label">{{ entry.label }}</text>
              <uni-icons type="right" size="16" color="#9c9488" />
            </view>
          </view>
        </view>
        <text class="group-label">账号与设置</text>
        <view class="menu-card card">
          <view class="menu-row" @tap="goAgreement">
            <view class="menu-icon">
              <uni-icons type="paperclip" size="18" color="#226042" />
            </view>
            <text class="menu-label">用户协议</text>
            <uni-icons type="right" size="16" color="#9c9488" />
          </view>
          <view class="menu-row" @tap="goPrivacy">
            <view class="menu-icon">
              <uni-icons type="locked-filled" size="18" color="#226042" />
            </view>
            <text class="menu-label">隐私政策</text>
            <uni-icons type="right" size="16" color="#9c9488" />
          </view>
          <view class="menu-row" @tap="goAccount">
            <view class="menu-icon">
              <uni-icons type="person-filled" size="18" color="#226042" />
            </view>
            <text class="menu-label">账号与隐私</text>
            <uni-icons type="right" size="16" color="#9c9488" />
          </view>
          <view class="menu-row" @tap="onLogout">
            <view class="menu-icon danger">
              <uni-icons type="undo-filled" size="18" color="#d9534f" />
            </view>
            <text class="menu-label danger">退出登录</text>
            <uni-icons type="right" size="16" color="#9c9488" />
          </view>
        </view>

        <text class="version-tip">物有所家 · 家庭物品管理</text>
      </template>
    </view>

    <nickname-sheet v-if="nicknameVisible" v-model:visible="nicknameVisible" :initial="user.user?.nickname" />

    <view v-if="editVisible" class="edit-mask" @tap="closeEdit">
      <view class="edit-panel card" @tap.stop>
        <text class="edit-title">家庭信息</text>
        <input v-model="familyName" class="edit-input" maxlength="32" placeholder="家庭名称" />
        <view class="icon-grid">
          <view
            v-for="option in FAMILY_ICON_OPTIONS"
            :key="option.key"
            class="icon-item"
            :class="{ active: familyIconKey === option.key }"
            @tap="familyIconKey = option.key"
          >
            <uni-icons
              :type="option.icon"
              size="22"
              :color="familyIconKey === option.key ? '#226042' : '#9c9488'"
            />
            <text class="icon-label">{{ option.label }}</text>
          </view>
        </view>
        <view class="edit-actions">
          <view class="btn btn-secondary edit-btn" @tap="closeEdit">取消</view>
          <view class="btn btn-primary edit-btn" @tap="saveEdit">{{ saving ? '保存中…' : '保存' }}</view>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.family-page {
  position: relative;
  padding-top: 0;
}

.bg-hero {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 520rpx;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}

.bg-hero-img {
  display: block;
  width: 100%;
  opacity: 0.72;
}

.bg-hero-warm {
  position: absolute;
  inset: 0;
  background: rgba(250, 247, 242, 0.36);
}

.bg-hero-fade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 220rpx;
  background: linear-gradient(180deg, rgba(250, 247, 242, 0), $bg 90%);
}

.family-content {
  position: relative;
  z-index: 1;
  padding-top: 8rpx;
}

.loading-tip {
  text-align: center;
  font-size: 24rpx;
  color: $ink3;
  padding: 80rpx 0;
}

.family-card {
  display: flex;
  align-items: center;
}

.profile-row {
  display: flex;
  align-items: center;
  padding: 20rpx 4rpx 28rpx;
}

.profile-pic { width: 100%; height: 100%; }

.profile-avatar {
  overflow: hidden;
  width: 96rpx;
  height: 96rpx;
  border-radius: 30rpx;
  background: $card;
  border: $border-card;
  box-shadow: $shadow-card;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.profile-main {
  flex: 1;
  min-width: 0;
  margin-left: 20rpx;
}

.profile-name-row {
  display: flex;
  align-items: center;
}

.profile-name {
  font-size: 34rpx;
  font-weight: 700;
  color: $ink;
  max-width: 380rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.profile-sub {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: $ink2;
}

.family-icon {
  width: 88rpx;
  height: 88rpx;
  border-radius: 28rpx;
  background: $green-l;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.family-main {
  margin-left: 24rpx;
  flex: 1;
  min-width: 0;
}

.family-title {
  display: block;
  font-size: 32rpx;
  font-weight: 600;
  color: $ink;
}

.family-sub {
  display: block;
  margin-top: 6rpx;
  font-size: 23rpx;
  color: $ink2;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.invite-card {
  background: linear-gradient(125deg, #fffdf8, #faf0dc);
  margin-top: 20rpx;
}

.invite-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.invite-title {
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
}

.invite-expire {
  font-size: 23rpx;
  color: $ink2;
}

.invite-code-row {
  border-top: 2rpx dashed #e1ceb1;
  padding-top: 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 20rpx;
}

.invite-code {
  font-size: 46rpx;
  font-weight: 700;
  letter-spacing: 10rpx;
  color: $green-d;
}

.copy-pill {
  height: 64rpx;
  padding: 0 34rpx;
  border-radius: $radius-pill;
  border: 1.5rpx solid $green;
  color: $green-d;
  font-size: 26rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.copy-pill:active {
  background: $green-l;
}

.invite-refresh {
  margin-top: 4rpx;
  text-align: right;
}

.link {
  font-size: 24rpx;
  color: $green-d;
  padding: 12rpx 0;
}

.invite-tip {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: $ink2;
}

.group-label {
  display: block;
  font-weight: 600;
  font-size: 26rpx;
  color: $ink2;
  margin: 30rpx 8rpx 14rpx;
}
.invite-copy { min-width: 0; }
.copy-pill.renew { background: $green-d; color: white; padding: 0 24rpx; margin-left: 12rpx; }
.menu-card {
  padding-top: 8rpx;
  padding-bottom: 8rpx;
}

.menu-row {
  display: flex;
  align-items: center;
  min-height: 96rpx;
  border-bottom: 1px solid $line;
}

.menu-row:last-child {
  border-bottom: none;
}

.menu-icon {
  width: 56rpx;
  height: 56rpx;
  border-radius: 18rpx;
  background: $green-l;
  display: flex;
  align-items: center;
  justify-content: center;
}

.menu-icon.terra {
  background: $terra-l;
}

.menu-icon.danger {
  background: $red-l;
}

.menu-label {
  flex: 1;
  margin-left: 20rpx;
  font-size: 28rpx;
  color: $ink;
}

.menu-label.danger {
  color: $red;
}

.version-tip {
  display: block;
  text-align: center;
  font-size: 23rpx;
  color: $ink2;
  margin-top: 48rpx;
}

.edit-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(39, 36, 31, 0.42);
  display: flex;
  align-items: flex-end;
  z-index: 20;
}

.edit-panel {
  width: 100%;
  border-radius: 32rpx 32rpx 0 0;
  padding-bottom: 40rpx;
}

.edit-title {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: $ink;
  text-align: center;
  margin-bottom: 24rpx;
}

.edit-input {
  height: 88rpx;
  padding: 0 24rpx;
  background: $surface-subtle;
  border-radius: 20rpx;
  font-size: 28rpx;
  color: $ink;
}

.icon-grid {
  display: flex;
  flex-wrap: wrap;
  margin-top: 20rpx;
}

.icon-item {
  width: 25%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 18rpx 0;
  border-radius: 20rpx;
}

.icon-item.active {
  background: $green-l;
}

.icon-label {
  margin-top: 8rpx;
  font-size: 21rpx;
  color: $ink2;
}

.edit-actions {
  display: flex;
  margin-top: 28rpx;
}

.edit-btn {
  flex: 1;
  height: 84rpx;
  font-size: 27rpx;
}

.edit-btn + .edit-btn {
  margin-left: 16rpx;
}
</style>
