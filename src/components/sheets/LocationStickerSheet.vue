<script setup lang="ts">
import { computed, getCurrentInstance, reactive, ref, watch } from 'vue'
import { getLocationWxacode } from '@/api/location'
import type { LocationWxacodeView, StickerThemeKey } from '@/types/location'
import { todayString } from '@/utils/format'
import { toast, toastError } from '@/utils/ui'
import BottomSheet from '@/components/BottomSheet.vue'

interface StickerThemeSpec {
  key: StickerThemeKey
  name: string
  kicker: string
  boardBg: string
  boardBgEnd: string
  cardBg: string
  cardBorder: string
  innerBorder: string
  qrFrameBg: string
  qrFrameBorder: string
  primary: string
  accent: string
  accentSoft: string
  ink: string
  inkSoft: string
  inkMute: string
  divider: string
}

const STICKER_THEMES: StickerThemeSpec[] = [
  {
    key: 'cream',
    name: '原木日杂',
    kicker: 'HOME ARCHIVE · 物有所家',
    boardBg: '#F6EFE3',
    boardBgEnd: '#EDE2D0',
    cardBg: '#FFFDF9',
    cardBorder: '#E2D5C1',
    innerBorder: '#EFE6D8',
    qrFrameBg: '#FAF4EA',
    qrFrameBorder: '#E6D8C4',
    primary: '#9E4E2E',
    accent: '#C8663E',
    accentSoft: '#FAECE5',
    ink: '#2A2520',
    inkSoft: '#6B6156',
    inkMute: '#A2978A',
    divider: '#EAE0D2'
  },
  {
    key: 'botanical',
    name: '森系草木',
    kicker: 'BOTANICAL · 自然收纳志',
    boardBg: '#E4F0E8',
    boardBgEnd: '#D3E6DA',
    cardBg: '#FCFDFB',
    cardBorder: '#C1DACB',
    innerBorder: '#DFEDE4',
    qrFrameBg: '#EFF7F2',
    qrFrameBorder: '#CBE2D4',
    primary: '#226042',
    accent: '#3D8B64',
    accentSoft: '#E5F2EB',
    ink: '#1C3327',
    inkSoft: '#536E60',
    inkMute: '#89A194',
    divider: '#DCEAE1'
  },
  {
    key: 'retro',
    name: '复古票据',
    kicker: 'STORAGE TICKET · 索引票',
    boardBg: '#EFE2CE',
    boardBgEnd: '#E4D3B9',
    cardBg: '#FFFDF8',
    cardBorder: '#C7B092',
    innerBorder: '#E8DCCB',
    qrFrameBg: '#FBF5EC',
    qrFrameBorder: '#DECBB0',
    primary: '#4E3524',
    accent: '#8C6239',
    accentSoft: '#F4EAE0',
    ink: '#332318',
    inkSoft: '#6E5847',
    inkMute: '#9E8977',
    divider: '#E2D4C0'
  },
  {
    key: 'berry',
    name: '蜜桃甜茶',
    kicker: 'SWEET HOME · 温柔角落',
    boardBg: '#FCEBE7',
    boardBgEnd: '#F6DAD3',
    cardBg: '#FFFDFC',
    cardBorder: '#ECC8C0',
    innerBorder: '#F7E3DE',
    qrFrameBg: '#FDF2EF',
    qrFrameBorder: '#F1D3CC',
    primary: '#9E4248',
    accent: '#C96A6E',
    accentSoft: '#FCE9E7',
    ink: '#3A2224',
    inkSoft: '#785A5C',
    inkMute: '#AD9193',
    divider: '#F2DCDA'
  }
]

const props = defineProps<{
  visible: boolean
  locationId: number
  itemCount: number
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
}>()

const instance = getCurrentInstance()
const themeKey = ref<StickerThemeKey>('cream')
const loading = ref(false)
const saving = ref(false)
const codeCache = reactive<Partial<Record<StickerThemeKey, LocationWxacodeView>>>({})
let cachedLocId = 0

const canvasWidth = 680
const canvasHeight = 420

const activeTheme = computed(
  () => STICKER_THEMES.find((t) => t.key === themeKey.value) || STICKER_THEMES[0]
)

const codeData = computed(() => codeCache[themeKey.value] || null)

const serialCode = computed(() => `NO.${String(props.locationId || 1).padStart(4, '0')}`)

const parentPath = computed(() => {
  const full = codeData.value?.fullPath || ''
  const parts = full.split(' › ').filter(Boolean)
  if (parts.length <= 1) {
    return '家 › 顶层收纳空间'
  }
  return `家 › ${parts.slice(0, -1).join(' › ')}`
})

watch(
  () => [props.visible, props.locationId] as const,
  async ([vis, locId]) => {
    if (locId !== cachedLocId) {
      delete codeCache.cream
      delete codeCache.botanical
      delete codeCache.retro
      delete codeCache.berry
      cachedLocId = locId
    }
    if (vis && locId) {
      await ensureCodeLoaded(themeKey.value)
    }
  }
)

async function ensureCodeLoaded(targetTheme: StickerThemeKey): Promise<void> {
  if (!props.locationId || codeCache[targetTheme]) {
    return
  }
  loading.value = true
  try {
    codeCache[targetTheme] = await getLocationWxacode(props.locationId, targetTheme)
  } catch (err) {
    toastError(err, '生成专属二维码失败')
  } finally {
    loading.value = false
  }
}

async function selectTheme(target: StickerThemeKey): Promise<void> {
  if (themeKey.value === target) {
    return
  }
  themeKey.value = target
  await ensureCodeLoaded(target)
}

function base64ToTempFile(dataUri: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const raw = dataUri.replace(/^data:image\/\w+;base64,/, '')
    const fs = uni.getFileSystemManager?.()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const userDir = (globalThis as any)?.wx?.env?.USER_DATA_PATH
    if (!fs || !userDir) {
      resolve(dataUri)
      return
    }
    const filePath = `${userDir}/jiawuji_qr_${props.locationId}_${themeKey.value}_${Date.now()}.png`
    fs.writeFile({
      filePath,
      data: raw,
      encoding: 'base64',
      success: () => resolve(filePath),
      fail: (err) => reject(err)
    })
  })
}

function truncateText(text: string, maxLen: number): string {
  if (!text) return ''
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text
}

function drawRoundRectPath(
  ctx: UniApp.CanvasContext,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function fillRoundRect(
  ctx: UniApp.CanvasContext,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string
): void {
  drawRoundRectPath(ctx, x, y, w, h, r)
  ctx.setFillStyle(color)
  ctx.fill()
}

function strokeRoundRect(
  ctx: UniApp.CanvasContext,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
  lineWidth = 1.5
): void {
  drawRoundRectPath(ctx, x, y, w, h, r)
  ctx.setStrokeStyle(color)
  ctx.setLineWidth(lineWidth)
  ctx.stroke()
}

function drawSparkle(ctx: UniApp.CanvasContext, cx: number, cy: number, r: number, color: string): void {
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.quadraticCurveTo(cx, cy, cx + r, cy)
  ctx.quadraticCurveTo(cx, cy, cx, cy + r)
  ctx.quadraticCurveTo(cx, cy, cx - r, cy)
  ctx.quadraticCurveTo(cx, cy, cx, cy - r)
  ctx.closePath()
  ctx.setFillStyle(color)
  ctx.fill()
}

function drawCornerBrackets(
  ctx: UniApp.CanvasContext,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
  color: string
): void {
  ctx.setStrokeStyle(color)
  ctx.setLineWidth(2.4)
  ctx.beginPath()
  // 左上
  ctx.moveTo(x, y + len)
  ctx.lineTo(x, y)
  ctx.lineTo(x + len, y)
  // 右上
  ctx.moveTo(x + w - len, y)
  ctx.lineTo(x + w, y)
  ctx.lineTo(x + w, y + len)
  // 左下
  ctx.moveTo(x, y + h - len)
  ctx.lineTo(x, y + h)
  ctx.lineTo(x + len, y + h)
  // 右下
  ctx.moveTo(x + w - len, y + h)
  ctx.lineTo(x + w, y + h)
  ctx.lineTo(x + w, y + h - len)
  ctx.stroke()
}

async function saveSticker(): Promise<void> {
  if (!codeData.value || saving.value) {
    return
  }
  saving.value = true
  try {
    const t = activeTheme.value
    const qrLocalPath = await base64ToTempFile(codeData.value.base64Png)
    const w = canvasWidth
    const h = canvasHeight
    const ctx = uni.createCanvasContext('locationStickerCanvas', instance?.proxy)

    // 1. 渐变质感底板
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, t.boardBg)
    grad.addColorStop(1, t.boardBgEnd)
    ctx.setFillStyle(grad)
    ctx.fillRect(0, 0, w, h)

    // 主题专属背景暗纹装饰
    if (t.key === 'botanical') {
      ctx.beginPath()
      ctx.arc(42, 42, 72, 0, Math.PI * 2)
      ctx.setFillStyle('rgba(61, 139, 100, 0.10)')
      ctx.fill()
      ctx.beginPath()
      ctx.arc(w - 36, h - 32, 86, 0, Math.PI * 2)
      ctx.setFillStyle('rgba(34, 96, 66, 0.08)')
      ctx.fill()
    } else if (t.key === 'berry') {
      ctx.beginPath()
      ctx.arc(w - 50, 48, 84, 0, Math.PI * 2)
      ctx.setFillStyle('rgba(201, 106, 110, 0.11)')
      ctx.fill()
    }

    // 2. 主贴纸内卡
    const cardX = 28
    const cardY = 28
    const cardW = w - 56
    const cardH = h - 56
    const cardR = t.key === 'retro' ? 16 : 28

    fillRoundRect(ctx, cardX, cardY, cardW, cardH, cardR, t.cardBg)
    strokeRoundRect(ctx, cardX, cardY, cardW, cardH, cardR, t.cardBorder, 2)

    if (t.key === 'cream') {
      // 双层信笺内细框 + 顶部半透明和纸胶带
      strokeRoundRect(ctx, cardX + 10, cardY + 10, cardW - 20, cardH - 20, 20, t.innerBorder, 1)
      ctx.save()
      fillRoundRect(ctx, w / 2 - 74, 14, 148, 28, 6, 'rgba(200, 102, 62, 0.22)')
      ctx.restore()
    } else if (t.key === 'retro') {
      // 左右两侧复古票据半圆打孔凹槽
      ctx.beginPath()
      ctx.arc(cardX, h / 2, 18, -Math.PI / 2, Math.PI / 2)
      ctx.setFillStyle(t.boardBg)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cardX + cardW, h / 2, 18, Math.PI / 2, (Math.PI * 3) / 2)
      ctx.setFillStyle(t.boardBgEnd)
      ctx.fill()

      // 竖向撕票虚线
      const tearX = 286
      ctx.setStrokeStyle(t.cardBorder)
      ctx.setLineWidth(1.5)
      for (let dy = cardY + 24; dy < cardY + cardH - 24; dy += 14) {
        ctx.beginPath()
        ctx.moveTo(tearX, dy)
        ctx.lineTo(tearX, dy + 7)
        ctx.stroke()
      }
    } else if (t.key === 'berry') {
      drawSparkle(ctx, w - 72, 74, 11, t.accent)
      drawSparkle(ctx, w - 96, 94, 6, t.cardBorder)
      drawSparkle(ctx, 272, h - 62, 8, t.accent)
    } else if (t.key === 'botanical') {
      // 右上角清新双圆点叶片点缀
      ctx.beginPath()
      ctx.arc(w - 72, 68, 7, 0, Math.PI * 2)
      ctx.setFillStyle(t.accent)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(w - 92, 68, 4.5, 0, Math.PI * 2)
      ctx.setFillStyle(t.cardBorder)
      ctx.fill()
    }

    // 3. 左侧专属配色二维码底座与二维码
    const qrBoxX = t.key === 'retro' ? 54 : 56
    const qrBoxY = 82
    const qrBoxSize = t.key === 'retro' ? 208 : 236
    const qrBoxR = t.key === 'berry' ? 36 : 24

    fillRoundRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, qrBoxR, t.qrFrameBg)
    strokeRoundRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, qrBoxR, t.qrFrameBorder, 1.5)

    if (t.key === 'cream') {
      drawCornerBrackets(ctx, qrBoxX + 12, qrBoxY + 12, qrBoxSize - 24, qrBoxSize - 24, 14, t.accent)
    }

    const qrPad = 18
    ctx.drawImage(
      qrLocalPath,
      qrBoxX + qrPad,
      qrBoxY + qrPad,
      qrBoxSize - qrPad * 2,
      qrBoxSize - qrPad * 2
    )

    if (t.key === 'retro') {
      ctx.setFillStyle(t.inkMute)
      ctx.setFontSize(16)
      ctx.fillText('WECHAT SCAN · 扫码看箱', qrBoxX + 14, qrBoxY + qrBoxSize + 28)
    } else {
      ctx.setFillStyle(t.inkMute)
      ctx.setFontSize(16)
      ctx.fillText('微信扫一扫 · 免开箱看物品', qrBoxX + 20, qrBoxY + qrBoxSize + 28)
    }

    // 4. 右侧美学文字排版
    const textX = t.key === 'retro' ? 316 : 322

    // 顶部主题徽章胶囊 + 编号
    fillRoundRect(ctx, textX, 78, 224, 34, 17, t.accentSoft)
    ctx.setFillStyle(t.primary)
    ctx.setFontSize(17)
    ctx.fillText(t.kicker, textX + 16, 101)

    if (t.key === 'retro') {
      ctx.setFillStyle(t.accent)
      ctx.setFontSize(18)
      ctx.fillText(serialCode.value, w - 134, 101)
    }

    // 位置主标题
    ctx.setFillStyle(t.ink)
    ctx.setFontSize(codeData.value.locationName.length > 6 ? 36 : 42)
    ctx.fillText(truncateText(codeData.value.locationName, 8), textX, 168, w - textX - 60)

    // 所属空间路径
    ctx.setFillStyle(t.inkSoft)
    ctx.setFontSize(22)
    ctx.fillText(truncateText(parentPath.value, 13), textX, 212, w - textX - 60)

    // 装饰分割线
    ctx.setStrokeStyle(t.divider)
    ctx.setLineWidth(1.5)
    ctx.beginPath()
    ctx.moveTo(textX, 246)
    ctx.lineTo(w - 64, 246)
    ctx.stroke()

    // 物品数量胶囊与建档日期
    fillRoundRect(ctx, textX, 270, 172, 44, 14, t.accentSoft)
    ctx.setFillStyle(t.primary)
    ctx.setFontSize(22)
    ctx.fillText(`收纳 ${props.itemCount} 件物品`, textX + 12, 299, 148)
    if (t.key === 'cream') ctx.drawImage('/static/brand/guigui.png', w - 133, 258, 65, 65)

    ctx.setFillStyle(t.inkMute)
    ctx.setFontSize(18)
    ctx.fillText(`${serialCode.value}  ·  ${todayString()}`, textX, 346)

    await new Promise<void>((resolve) => ctx.draw(false, () => setTimeout(resolve, 140)))

    const tempFilePath = await new Promise<string>((resolve, reject) => {
      uni.canvasToTempFilePath(
        {
          canvasId: 'locationStickerCanvas',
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
        toast('精美箱贴已保存到相册', 'success')
      },
      fail: () => {
        uni.previewImage({ urls: [tempFilePath] })
        toast('长按图片即可保存或分享')
      }
    })
  } catch (err) {
    toastError(err, '生成贴纸失败')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <bottom-sheet
    :visible="visible"
    title="收纳空间二维码贴纸"
    @update:visible="emit('update:visible', $event)"
  >
    <view class="sticker-sheet">
      <text class="sticker-desc">选一款喜欢的卡片风格，二维码会自动匹配同色系设计；贴在收纳箱或柜门上，微信一扫即知里面装了什么：</text>

      <!-- 4 款精美主题选择器 -->
      <view class="theme-bar">
        <view
          v-for="t in STICKER_THEMES"
          :key="t.key"
          class="theme-chip"
          :class="{ active: themeKey === t.key }"
          @tap="selectTheme(t.key)"
        >
          <view
            class="theme-swatch"
            :style="{ background: `linear-gradient(135deg, ${t.boardBg} 0%, ${t.accent} 100%)`, borderColor: t.cardBorder }"
          />
          <text class="theme-name">{{ t.name }}</text>
        </view>
      </view>

      <!-- 实时高颜值卡片预览舞台 -->
      <view
        class="preview-board"
        :style="{ background: `linear-gradient(135deg, ${activeTheme.boardBg} 0%, ${activeTheme.boardBgEnd} 100%)` }"
      >
        <view v-if="loading && !codeData" class="sticker-loading" :style="{ color: activeTheme.inkSoft }">
          正在绘制{{ activeTheme.name }}贴纸…
        </view>

        <view
          v-else-if="codeData"
          class="sticker-card"
          :class="`theme-${activeTheme.key}`"
          :style="{
            backgroundColor: activeTheme.cardBg,
            borderColor: activeTheme.cardBorder
          }"
        >
          <!-- 原木日杂：顶部和纸胶带 + 内细线 -->
          <view
            v-if="activeTheme.key === 'cream'"
            class="washi-tape"
            :style="{ backgroundColor: 'rgba(200, 102, 62, 0.22)' }"
          />
          <view
            v-if="activeTheme.key === 'cream'"
            class="inner-frame"
            :style="{ borderColor: activeTheme.innerBorder }"
          />

          <!-- 复古票据：左右半圆缺口 -->
          <template v-if="activeTheme.key === 'retro'">
            <view class="ticket-notch left" :style="{ backgroundColor: activeTheme.boardBg }" />
            <view class="ticket-notch right" :style="{ backgroundColor: activeTheme.boardBgEnd }" />
          </template>

          <!-- 蜜桃甜茶：星芒装饰 -->
          <text
            v-if="activeTheme.key === 'berry'"
            class="sparkle-deco"
            :style="{ color: activeTheme.accent }"
          >✦</text>

          <!-- 森系草木：右上双圆点装饰 -->
          <view v-if="activeTheme.key === 'botanical'" class="botanical-dots">
            <view class="b-dot sm" :style="{ backgroundColor: activeTheme.cardBorder }" />
            <view class="b-dot lg" :style="{ backgroundColor: activeTheme.accent }" />
          </view>

          <!-- 左侧专属配色二维码 -->
          <view
            class="qr-column"
            :class="{ 'retro-stub': activeTheme.key === 'retro' }"
            :style="{ borderColor: activeTheme.cardBorder }"
          >
            <view
              class="qr-pedestal"
              :class="{ round: activeTheme.key === 'berry' }"
              :style="{
                backgroundColor: activeTheme.qrFrameBg,
                borderColor: activeTheme.qrFrameBorder
              }"
            >
              <image class="sticker-qr" :src="codeData.base64Png" mode="aspectFit" />
            </view>
            <text class="qr-caption" :style="{ color: activeTheme.inkMute }">微信扫码 · 免开箱看物品</text>
          </view>

          <!-- 右侧主题文案区 -->
          <view class="sticker-info">
            <view class="kicker-row">
              <text
                class="sticker-kicker"
                :style="{ backgroundColor: activeTheme.accentSoft, color: activeTheme.primary }"
              >
                {{ activeTheme.kicker }}
              </text>
            </view>

            <text class="sticker-title" :style="{ color: activeTheme.ink }">
              {{ codeData.locationName }}
            </text>
            <text class="sticker-parent" :style="{ color: activeTheme.inkSoft }">
              {{ parentPath }}
            </text>

            <view class="sticker-line" :style="{ backgroundColor: activeTheme.divider }" />

            <view class="badge-line">
              <view
                class="count-badge num-tabular"
                :style="{ backgroundColor: activeTheme.accentSoft, color: activeTheme.primary }"
              >
                收纳 {{ itemCount }} 件物品
              </view>
              <image v-if="themeKey === 'cream'" class="badge-cat" src="/static/brand/guigui.png" mode="aspectFit" />
            </view>
            <text class="sticker-serial num-tabular" :style="{ color: activeTheme.inkMute }">
              {{ serialCode }} · {{ todayString() }}
            </text>
          </view>
        </view>
      </view>

      <text v-if="codeData?.placeholder" class="dev-tip">
        当前为本地调试艺术预览码，上线配置微信小程序密钥后将自动生成同色系官方太阳码
      </text>

      <!-- 离屏高清绘制画布 -->
      <canvas
        canvas-id="locationStickerCanvas"
        class="offscreen-canvas"
        :style="{ width: `${canvasWidth}px`, height: `${canvasHeight}px` }"
      />
    </view>

    <template #footer>
      <view class="btn btn-primary" :class="{ disabled: loading || saving }" @tap="saveSticker">
        {{ saving ? '正在渲染高清卡片…' : `保存「${activeTheme.name}」高清标签到相册` }}
      </view>
    </template>
  </bottom-sheet>
</template>

<style scoped lang="scss">
.sticker-sheet {
  padding-bottom: 16rpx;
}

.sticker-desc {
  display: block;
  font-size: 24rpx;
  color: $ink2;
  line-height: 1.6;
  margin-bottom: 22rpx;
}

.theme-bar {
  display: flex;
  gap: 12rpx;
  margin-bottom: 24rpx;
}

.theme-chip {
  flex: 1;
  height: 70rpx;
  padding: 0 10rpx;
  border-radius: 22rpx;
  background: $surface-subtle;
  border: 1.5px solid transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  transition: all 0.15s ease;
}

.theme-chip.active {
  background: $green-l;
  border-color: $green;
}

.theme-swatch {
  width: 26rpx;
  height: 26rpx;
  border-radius: 50%;
  border: 1px solid transparent;
  flex-shrink: 0;
}

.theme-name {
  margin-left: 8rpx;
  font-size: 22rpx;
  color: $ink2;
  white-space: nowrap;
}

.theme-chip.active .theme-name {
  color: $green-d;
  font-weight: 600;
}

.preview-board {
  padding: 28rpx 22rpx;
  border-radius: 34rpx;
  min-height: 340rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.sticker-loading {
  text-align: center;
  padding: 80rpx 0;
  font-size: 24rpx;
}

.sticker-card {
  position: relative;
  width: 100%;
  border: 1.5px solid transparent;
  border-radius: 28rpx;
  padding: 30rpx 24rpx 26rpx;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  box-shadow: $shadow-card;
  overflow: hidden;
}

.sticker-card.theme-retro {
  border-radius: 18rpx;
}

.washi-tape {
  position: absolute;
  top: -6rpx;
  left: 50%;
  transform: translateX(-50%);
  width: 140rpx;
  height: 24rpx;
  border-radius: 6rpx;
}

.inner-frame {
  position: absolute;
  inset: 10rpx;
  border: 1px solid transparent;
  border-radius: 20rpx;
  pointer-events: none;
}

.ticket-notch {
  position: absolute;
  top: 50%;
  width: 32rpx;
  height: 32rpx;
  border-radius: 50%;
  transform: translateY(-50%);
  z-index: 2;
}

.ticket-notch.left {
  left: -18rpx;
}

.ticket-notch.right {
  right: -18rpx;
}

.sparkle-deco {
  position: absolute;
  top: 22rpx;
  right: 28rpx;
  font-size: 28rpx;
  line-height: 1;
}

.botanical-dots {
  position: absolute;
  top: 26rpx;
  right: 28rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.b-dot {
  border-radius: 50%;
}

.b-dot.sm {
  width: 10rpx;
  height: 10rpx;
}

.b-dot.lg {
  width: 16rpx;
  height: 16rpx;
}

.qr-column {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex-shrink: 0;
}

.qr-column.retro-stub {
  padding-right: 20rpx;
  border-right: 1.5px dashed transparent;
}

.qr-pedestal {
  width: 206rpx;
  height: 206rpx;
  border-radius: 24rpx;
  border: 1px solid transparent;
  padding: 14rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
}

.qr-pedestal.round {
  border-radius: 34rpx;
}

.sticker-qr {
  width: 100%;
  height: 100%;
}

.qr-caption {
  margin-top: 10rpx;
  font-size: 18rpx;
}

.sticker-info {
  flex: 1;
  min-width: 0;
  margin-left: 22rpx;
}

.kicker-row {
  display: flex;
  align-items: center;
}

.sticker-kicker {
  display: inline-block;
  font-size: 17rpx;
  font-weight: 700;
  padding: 4rpx 14rpx;
  border-radius: $radius-pill;
  letter-spacing: 0.5rpx;
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sticker-title {
  display: block;
  margin-top: 14rpx;
  font-size: 36rpx;
  font-weight: 700;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sticker-parent {
  display: block;
  margin-top: 6rpx;
  font-size: 21rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sticker-line {
  height: 1px;
  margin: 16rpx 0;
}

.count-badge {
  display: inline-block;
  font-size: 21rpx;
  font-weight: 600;
  padding: 6rpx 18rpx;
  border-radius: 12rpx;
}

.sticker-serial {
  display: block;
  margin-top: 12rpx;
  font-size: 18rpx;
}

.dev-tip {
  display: block;
  margin-top: 16rpx;
  font-size: 21rpx;
  color: $ink3;
  text-align: center;
  line-height: 1.5;
}

.offscreen-canvas {
  position: fixed;
  left: -9999px;
  top: -9999px;
  pointer-events: none;
}
.badge-line { display: flex; align-items: center; gap: 16rpx; }
.badge-cat { width: 52rpx; height: 52rpx; flex: none; }
</style>
