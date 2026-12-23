<script setup lang="ts">
import { computed, getCurrentInstance, ref } from 'vue'
import type { RestockView } from '@/types/restock'
import { quantityText, todayString } from '@/utils/format'
import { toast, toastError } from '@/utils/ui'
import BottomSheet from '@/components/BottomSheet.vue'

const props = defineProps<{
  visible: boolean
  familyName: string
  items: RestockView[]
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
}>()

const instance = getCurrentInstance()
const saving = ref(false)

const displayItems = computed(() => props.items.slice(0, 12))
const extraCount = computed(() => Math.max(0, props.items.length - displayItems.value.length))

const canvasWidth = 620
const canvasHeight = computed(() => {
  const rows = Math.max(1, displayItems.value.length)
  return 260 + rows * 52 + (extraCount.value > 0 ? 44 : 0) + 86
})

function truncate(str: string, max: number): string {
  if (!str) return ''
  return str.length > max ? `${str.slice(0, max - 1)}…` : str
}

async function savePoster(): Promise<void> {
  if (saving.value || props.items.length === 0) {
    return
  }
  saving.value = true
  try {
    const w = canvasWidth
    const h = canvasHeight.value
    const ctx = uni.createCanvasContext('restockPosterCanvas', instance?.proxy)

    // 暖米白日杂底版
    ctx.setFillStyle('#FAF7F2')
    ctx.fillRect(0, 0, w, h)

    // 内部卡片与细线描边
    ctx.setFillStyle('#FFFFFF')
    ctx.fillRect(28, 28, w - 56, h - 56)
    ctx.setStrokeStyle('#E6DEC8')
    ctx.setLineWidth(2)
    ctx.strokeRect(28, 28, w - 56, h - 56)

    // 顶部品牌抬头
    ctx.setFillStyle('#E7F2EC')
    ctx.fillRect(29, 29, w - 58, 170)
    ctx.drawImage('/static/brand/guigui.png', w - 160, 60, 108, 108)
    ctx.setFillStyle('#226042')
    ctx.setFontSize(20)
    ctx.fillText('物有所家 · 家庭采购清单', 64, 86)

    ctx.setFillStyle('#27241F')
    ctx.setFontSize(30)
    ctx.fillText(`${truncate(props.familyName || '我的家', 6)} · 待买 ${props.items.length} 项`, 64, 136)

    ctx.setFillStyle('#52675a')
    ctx.setFontSize(20)
    ctx.fillText(`清单日期：${todayString()}`, 64, 174)

    ctx.setStrokeStyle('#EDE6DA')
    ctx.setLineWidth(1)
    ctx.beginPath()
    ctx.moveTo(64, 200)
    ctx.lineTo(w - 64, 200)
    ctx.stroke()

    // 逐行绘制勾选框与物品数量
    let y = 246
    for (const row of displayItems.value) {
      ctx.setStrokeStyle('#2F7D57')
      ctx.setLineWidth(2)
      ctx.strokeRect(64, y - 22, 24, 24)

      ctx.setFillStyle('#27241F')
      ctx.setFontSize(25)
      ctx.fillText(truncate(row.name, 12), 106, y)

      const qtyStr = quantityText(row.quantity, row.unit)
      ctx.setFillStyle('#226042')
      ctx.setFontSize(24)
      ctx.setTextAlign('right')
      ctx.fillText(qtyStr, w - 64, y, 136)
      ctx.setTextAlign('left')
      y += 52
    }

    if (extraCount.value > 0) {
      ctx.setFillStyle('#9C9488')
      ctx.setFontSize(21)
      ctx.fillText(`… 另有 ${extraCount.value} 项，打开小程序查看完整清单`, 64, y + 6)
      y += 44
    }

    // 页脚引导
    ctx.setStrokeStyle('#EDE6DA')
    ctx.beginPath()
    ctx.moveTo(64, h - 94)
    ctx.lineTo(w - 64, h - 94)
    ctx.stroke()

    ctx.setFillStyle('#655E54')
    ctx.setFontSize(20)
    ctx.fillText('微信搜「物有所家」 · 采购后记得入库', 64, h - 56)

    await new Promise<void>((resolve) => ctx.draw(false, () => setTimeout(resolve, 120)))

    const tempFilePath = await new Promise<string>((resolve, reject) => {
      uni.canvasToTempFilePath(
        {
          canvasId: 'restockPosterCanvas',
          width: w,
          height: h,
          destWidth: w * 2,
          destHeight: h * 2,
          success: (res) => resolve(res.tempFilePath),
          fail: (err) => reject(err)
        },
        instance?.proxy
      )
    })

    uni.saveImageToPhotosAlbum({
      filePath: tempFilePath,
      success: () => {
        toast('清单长图已存相册，可发家庭微信群', 'success')
      },
      fail: () => {
        uni.previewImage({ urls: [tempFilePath] })
        toast('长按图片即可转发到家庭微信群')
      }
    })
  } catch (err) {
    toastError(err, '生成清单图片失败')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <bottom-sheet
    :visible="visible"
    title="分享今日采购清单"
    @update:visible="emit('update:visible', $event)"
  >
    <view class="poster-sheet">
      <view class="poster-preview">
        <view class="poster-brand">
          <view class="poster-copy">
            <text class="poster-kicker">物有所家 · 家庭采购清单</text>
            <text class="poster-title">{{ truncate(familyName || '我的家', 6) }} · 待买 {{ items.length }} 项</text>
            <text class="poster-date num-tabular">{{ todayString() }}</text>
          </view>
          <image class="poster-cat" src="/static/brand/guigui.png" mode="aspectFit" />
        </view>
        <view class="poster-divider" />
        <view v-for="row in displayItems" :key="row.id" class="poster-row">
          <view class="poster-box" />
          <text class="poster-name">{{ row.name }}</text>
          <text class="poster-qty num-tabular">{{ quantityText(row.quantity, row.unit) }}</text>
        </view>
        <text v-if="extraCount > 0" class="poster-more num-tabular">… 另有 {{ extraCount }} 项待购</text>
      </view>

      <canvas
        canvas-id="restockPosterCanvas"
        class="offscreen-canvas"
        :style="{ width: `${canvasWidth}px`, height: `${canvasHeight}px` }"
      />
    </view>
    <template #footer>
      <view class="share-actions">
        <button class="btn btn-secondary share-wx-btn" open-type="share">转发小程序卡片</button>
        <view class="btn btn-primary share-img-btn" :class="{ disabled: saving }" @tap="savePoster">
          {{ saving ? '生成中…' : '保存清单图片' }}
        </view>
      </view>
    </template>
  </bottom-sheet>
</template>

<style scoped lang="scss">
.poster-sheet {
  padding-bottom: 12rpx;
}

.poster-brand { display: flex; align-items: center; gap: 16rpx; }
.poster-copy { flex: 1; min-width: 0; }
.poster-cat { width: 108rpx; height: 108rpx; flex: none; }
.poster-preview {
  background: linear-gradient(180deg, $green-l, $card 192rpx);
  border: 1px solid $line;
  border-radius: 28rpx;
  padding: 28rpx;
}

.poster-kicker {
  display: block;
  font-size: 20rpx;
  font-weight: 700;
  color: $green-d;
}

.poster-title {
  display: block;
  margin-top: 8rpx;
  font-size: 32rpx;
  font-weight: 700;
  color: $ink;
}

.poster-date {
  display: block;
  margin-top: 4rpx;
  font-size: 21rpx;
  color: $ink3;
}

.poster-divider {
  height: 1px;
  background: $line;
  margin: 18rpx 0;
}

.poster-row {
  display: flex;
  align-items: center;
  padding: 10rpx 0;
}

.poster-box {
  width: 26rpx;
  height: 26rpx;
  border-radius: 6rpx;
  border: 2rpx solid $green;
  background: $card;
  margin-right: 14rpx;
  flex-shrink: 0;
}

.poster-name {
  flex: 1;
  min-width: 0;
  font-size: 26rpx;
  color: $ink;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.poster-qty {
  margin-left: 12rpx;
  font-size: 25rpx;
  font-weight: 600;
  color: $green-d;
  flex-shrink: 0;
}

.poster-more {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: $ink3;
}

.share-actions {
  display: flex;
  gap: 16rpx;
}

.share-wx-btn {
  flex: 1;
  margin: 0;
  line-height: normal;
  font-size: 26rpx;
}

.share-wx-btn::after {
  border: none;
}

.share-img-btn {
  flex: 1.2;
  font-size: 26rpx;
}

.offscreen-canvas {
  position: fixed;
  left: -9999px;
  top: -9999px;
  pointer-events: none;
}
</style>
