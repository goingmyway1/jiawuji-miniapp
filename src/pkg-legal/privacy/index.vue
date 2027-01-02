<script setup lang="ts"></script>

<template>
  <view class="page legal-page">
    <view class="card">
      <text class="title">物有所家隐私政策</text>
      <text class="updated">更新日期：2026年11月24日</text>

      <text class="section">一、我们收集的信息</text>
      <text class="para">1. 登录标识：通过微信登录获取的用户唯一标识（openid），用于识别账号身份。</text>
      <text class="para">2. 业务数据：你主动填写的家庭名称、位置、分类、物品名称、数量、保质期、补货记录等。</text>
      <text class="para">3. 我们不会获取你的微信昵称、头像、手机号、通讯录、精确位置、相册或剪贴板内容。</text>

      <text class="section">二、信息用途</text>
      <text class="para">用于完成账号登录、保存与同步家庭物品数据、计算库存预警与临期提醒。对于已有多人家庭，同一家庭成员仍可共同访问家庭数据。</text>

      <text class="section">三、存储与保护</text>
      <text class="para">数据存储于中国境内的服务器，传输过程使用 HTTPS 加密。我们采取访问控制、身份校验等措施保护数据安全。账号注销后，我们将删除或匿名化你的个人信息。</text>

      <text class="section">四、共享与披露</text>
      <text class="para">除同一家庭成员之间共享家庭数据外，我们不会向任何第三方出售或共享你的个人信息。法律法规另有规定或经你明确同意的除外。</text>

      <text class="section">五、你的权利</text>
      <text class="para">你可以在小程序内查询、更正、删除你创建的内容；可以在“家庭-账号与隐私”中退出登录或注销账号。注销后账号不可恢复。</text>

      <text class="section">六、第三方服务</text>
      <text class="para">本小程序使用微信登录能力与微信内容安全接口。相关信息的处理同时适用微信平台的隐私规则。</text>

      <text class="section">七、未成年人保护</text>
      <text class="para">本服务面向家庭用户。未满 14 周岁的未成年人应在监护人指导下使用。</text>

      <text class="section">八、政策更新与联系方式</text>
      <text class="para">本政策更新后会在小程序内公示。如你对个人信息处理有疑问，可通过“家庭-账号与隐私”页面提供的联系方式与我们联系。</text>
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
