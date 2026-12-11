<script setup lang="ts"></script>

<template>
  <view class="page legal-page">
    <view class="card">
      <text class="title">物有所家用户协议</text>
      <text class="updated">更新日期：2026年11月24日</text>

      <text class="section">一、服务说明</text>
      <text class="para">
        物有所家是一款家庭物品管理工具，帮助你记录家中物品的位置、数量、保质期与补货计划。你可以创建或加入家庭，与家人共同维护家庭物品数据。
      </text>

      <text class="section">二、账号与使用规范</text>
      <text class="para">
        你通过微信登录凭证完成账号识别。请妥善保管你的微信账号，因账号出借、转让或泄露造成的损失由你自行承担。你不得利用本服务从事违法违规活动，不得上传违法、侵权、色情、暴力或其他不良信息。
      </text>

      <text class="section">三、家庭数据与共享</text>
      <text class="para">
        加入同一家庭的成员可以查看和编辑该家庭的物品、位置、分类与补货数据。请在邀请成员前确认对方可信。家庭数据由家庭成员共同维护，你退出家庭后将无法继续访问该家庭数据。
      </text>

      <text class="section">四、内容规范</text>
      <text class="para">
        你创建的家庭名称、位置名称、分类名称、物品名称等内容会经过内容安全检测。含有违法违规或不良信息的內容将被拒绝保存。
      </text>

      <text class="section">五、服务变更与中断</text>
      <text class="para">
        我们可能因升级、维护或不可抗力暂停服务，并尽可能提前告知。因网络、设备、微信平台等原因导致的服务异常，我们会尽力协助恢复，但不承担由此产生的间接损失。
      </text>

      <text class="section">六、协议更新</text>
      <text class="para">
        我们可能根据业务或法规变化更新本协议。更新后会在小程序内公示，继续使用即表示你接受更新后的协议。
      </text>

      <text class="section">七、联系我们</text>
      <text class="para">
        如对本协议有疑问，可通过小程序内“家庭-账号与隐私”页面提供的联系方式与我们联系。
      </text>
    </view>
  </view>
</template>

<style scoped lang="scss">
.legal-page {
  padding-top: 24rpx;
  padding-bottom: calc(48rpx + env(safe-area-inset-bottom));
}

.title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  color: $ink;
}

.updated {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  color: $ink3;
}

.section {
  display: block;
  margin-top: 36rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
}

.para {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  line-height: 1.8;
  color: $ink2;
}
</style>
