import { listLocationTree } from '@/api/location'
import type { FlatLocation, LocationItem } from '@/types/location'

let cache: FlatLocation[] = []
let cacheAt = 0
const CACHE_TTL = 60 * 1000
let generation = 0

/** 格式化位置层级面包屑，如 ["厨房", "吊柜二层", "收纳盒 A"] -> "厨房 › 吊柜二层 › 收纳盒 A" */
export function formatLocationPath(
  pathNames?: string[] | null,
  fallbackName?: string | null,
  emptyText = '未指定位置'
): string {
  const valid = Array.isArray(pathNames) ? pathNames.filter(Boolean) : []
  if (valid.length > 0) {
    return valid.join(' › ')
  }
  if (fallbackName && fallbackName.trim()) {
    return fallbackName.trim()
  }
  return emptyText
}

/** 一次拉取并在本地按树形 DFS 排序汇总，附带完整路径链，缓存 60 秒 */
export async function loadFlatLocations(force = false): Promise<FlatLocation[]> {
  if (!force && cacheAt && Date.now() - cacheAt < CACHE_TTL) {
    return cache
  }
  const current = ++generation
  const rawNodes = await listLocationTree()

  const childrenMap = new Map<number | null, LocationItem[]>()
  for (const node of rawNodes) {
    const key = node.parentId ?? null
    const bucket = childrenMap.get(key)
    if (bucket) {
      bucket.push(node)
    } else {
      childrenMap.set(key, [node])
    }
  }

  const result: FlatLocation[] = []
  const emitted = new Set<number>()

  function walk(parentId: number | null, ancestors: string[]): void {
    const list = childrenMap.get(parentId)
    if (!list) {
      return
    }
    for (const node of list) {
      if (emitted.has(node.id)) {
        continue
      }
      emitted.add(node.id)
      const pathNames = [...ancestors, node.name]
      result.push({
        ...node,
        displayName: `${'　'.repeat(Math.max(0, pathNames.length - 1))}${node.name}`,
        pathNames,
        fullPath: pathNames.join(' › ')
      })
      walk(node.id, pathNames)
    }
  }

  walk(null, [])
  // 兜底：若有父节点未在顶层链路中的孤立节点，追加在末尾
  for (const node of rawNodes) {
    if (!emitted.has(node.id)) {
      result.push({
        ...node,
        displayName: `${'　'.repeat(Math.max(0, node.depth - 1))}${node.name}`,
        pathNames: [node.name],
        fullPath: node.name
      })
    }
  }

  if (current === generation) {
    cache = result
    cacheAt = Date.now()
  }
  return result
}

export function locationNameMap(locations: FlatLocation[]): Record<number, string> {
  return locations.reduce((map, item) => {
    map[item.id] = item.fullPath || item.name
    return map
  }, {} as Record<number, string>)
}

export function invalidateLocationCache(): void {
  generation++
  cache = []
  cacheAt = 0
}

/** loadFlatLocations 按父节点在前的顺序输出。倒序合并时每条父子关系只经过一次。 */
export function summarizeLocations(
  nodes: readonly FlatLocation[], lowIds: readonly number[], outIds: readonly number[]
) {
  type Alert = '' | 'LOW' | 'OUT'
  const low = new Set(lowIds)
  const out = new Set(outIds)
  const summaries = new Map<number, { count: number; alert: Alert }>()
  for (const node of nodes) {
    summaries.set(node.id, {
      count: Number(node.itemCount || 0),
      alert: out.has(node.id) ? 'OUT' : low.has(node.id) ? 'LOW' : ''
    })
  }
  for (let i = nodes.length - 1; i >= 0; i--) {
    const { id, parentId } = nodes[i]
    if (parentId === null) continue
    const parent = summaries.get(parentId)
    const child = summaries.get(id)
    if (!parent || !child || parent === child) continue
    parent.count += child.count
    if (child.alert === 'OUT' || !parent.alert) parent.alert = child.alert
  }
  return summaries
}
