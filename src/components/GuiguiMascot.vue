<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { onPageHide, onPageShow } from '@dcloudio/uni-app'
import { guigui, propsArt } from '@/utils/guigui'

withDefaults(defineProps<{
  size?: number
  lively?: boolean
  reminder?: boolean
  scene?: 'stretch' | 'box' | 'search' | 'cart' | 'bag' | 'clock' | 'nap'
}>(), { size: 168, lively: false, scene: 'box' })
const emit = defineEmits<{ (event: 'greet'): void }>()
const happy = ref(false)
const paused = ref(false)
onPageHide(() => { paused.value = true })
onPageShow(() => { paused.value = false })
let reset: ReturnType<typeof setTimeout> | undefined

function greet() {
  if (happy.value) return
  happy.value = true
  emit('greet')
  reset = setTimeout(() => { happy.value = false }, 950)
}

onUnmounted(() => clearTimeout(reset))
</script>

<template>
  <view class="guigui" :class="{ lively, happy, paused, stretch: scene === 'stretch', nap: scene === 'nap' }" :style="{ width: size + 'rpx', height: size + 'rpx' }"
    aria-label="和归归打招呼" aria-role="button" @tap.stop="greet">
    <image class="layer" :src="guigui.body" />
    <image class="layer tail" :src="guigui.tail" />
    <view class="layer peek">
      <view class="layer head">
        <image class="layer" :src="guigui.head" />
        <image class="layer eyes" :src="guigui.eyes" />
        <image class="layer smile" :src="guigui.smile" />
        <image v-if="scene === 'search'" class="layer lens" :src="propsArt.search" />
      </view>
    </view>
    <image class="layer" :src="scene === 'cart' ? propsArt.cart : scene === 'bag' ? propsArt.bag : guigui.box" />
    <image class="layer" :src="guigui.paws" />
    <image v-if="reminder || scene === 'clock'" class="layer clock" :src="propsArt.clock" />
    <image class="layer heart" :src="guigui.heart" />
  </view>
</template>

<style scoped lang="scss">
.guigui { position: relative; }
.layer {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.tail { transform-origin: 72% 70%; }
.peek, .head { transform-origin: 49% 64%; }
.lively .tail { animation: wag 4.8s ease-in-out infinite; }
.lively .peek { animation: peek 6.6s ease-in-out infinite; }
.stretch .peek { animation: stretch 7s ease-in-out infinite; }
.nap .peek { animation: breathe 4s ease-in-out infinite; }
.nap .tail { animation-duration: 12s; }
@keyframes stretch {
  0%, 64%, 100% { transform: none; }
  75% { transform: translateY(4%) scaleY(.95); }
  86% { transform: translateY(-4%) rotate(-7deg) scaleY(1.04); }
}
@keyframes breathe {
  0%, 100% { transform: translateY(4%) rotate(5deg); }
  50% { transform: translateY(1%) rotate(3deg); }
}
.eyes { animation: blink 5.4s step-end infinite; }
.smile { opacity: 0; animation: closed 5.4s step-end infinite; }
.heart { opacity: 0; transform-origin: 83% 28%; }
.happy .eyes { animation: none; opacity: 0; }
.happy .smile { animation: none; opacity: 1; }
.happy .head { animation: nod .85s ease-in-out; }
.happy .heart { animation: love .9s ease-out; }

.lens { transform-origin: 62% 41%; animation: inspect 4s ease-in-out infinite; }
.clock { transform-origin: 76% 81%; animation: ring 5s ease-in-out infinite; }
.nap .eyes, .nap .smile { animation-duration: 8s; }
.nap .eyes { animation-name: closed; }
.nap .smile { animation-name: blink; }
.nap.happy .eyes { opacity: 1; }
.nap.happy .smile { opacity: 0; }
@keyframes inspect {
  0%, 55%, 100% { transform: rotate(0); }
  75% { transform: rotate(15deg); }
}
@keyframes ring {
  0%, 80%, 90%, 100% { transform: rotate(0); }
  83% { transform: rotate(10deg); }
  86% { transform: rotate(-10deg); }
}

@keyframes wag {
  0%, 42%, 100% { transform: rotate(0); }
  53%, 79% { transform: rotate(12deg); }
  66%, 90% { transform: rotate(-6deg); }
}
@keyframes peek {
  0%, 44%, 100% { transform: translateY(0) rotate(0); }
  54% { transform: translateY(3%) rotate(0); }
  62%, 72% { transform: translateY(-1%) rotate(5deg); }
}
@keyframes blink {
  0%, 34%, 89%, 100% { opacity: 1; }
  31%, 86% { opacity: 0; }
}
@keyframes closed {
  0%, 34%, 89%, 100% { opacity: 0; }
  31%, 86% { opacity: 1; }
}
@keyframes nod {
  0%, 100% { transform: translateY(0); }
  22%, 67% { transform: translateY(4%) rotate(-3deg); }
  43%, 84% { transform: translateY(-1%) rotate(2deg); }
}
@keyframes love {
  0% { transform: scale(.4); opacity: 0; }
  25% { transform: scale(1.1); opacity: 1; }
  65% { transform: translateY(-5%); opacity: 1; }
  100% { transform: translateY(-10%); opacity: 0; }
}
.guigui.paused .layer { animation-play-state: paused; }
@media (prefers-reduced-motion: reduce) {
  .guigui .layer { animation: none !important; }
  .happy .heart { opacity: 1; }
}
</style>
