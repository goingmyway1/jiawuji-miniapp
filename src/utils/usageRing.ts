import { toSvgDataUri } from './svgIcons'
import type { StatsTopItem } from '@/types/stats'

// 分母仅包含接口返回的排行物品。不同单位不可直接相加。
export function usageRing(items: StatsTopItem[], id: number | null) {
  const total = items.reduce((sum, item) => sum + item.count, 0)
  const current = items.find(item => item.itemId === id)
  if (!current || total <= 0) return null
  const ratio = current.count / total
  const length = 80 * Math.PI
  const uri = toSvgDataUri(`<g fill="none" stroke-width="11">
    <circle cx="50" cy="50" r="40" stroke="#e1efe6"/>
    <circle cx="50" cy="50" r="40" stroke="#2f7d57" transform="rotate(-90 50 50)"
      stroke-dasharray="${ratio * length} ${length}"/>
  </g>`, '0 0 100 100')
  return { uri, total, count: current.count, percent: Math.round(ratio * 100) }
}
