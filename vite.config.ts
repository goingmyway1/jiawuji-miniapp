import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'

export default defineConfig({
  plugins: [uni()],
  css: {
    preprocessorOptions: {
      scss: {
        // Vite 5.2 受 uni 插件版本约束仍使用 Sass legacy API，先屏蔽其弃用提示
        silenceDeprecations: ['legacy-js-api']
      }
    }
  }
})
