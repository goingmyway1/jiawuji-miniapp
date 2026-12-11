import { listLocations } from '@/api/location'
import type { FlatLocation } from '@/types/location'

let cache: FlatLocation[] = []
let cacheAt = 0
const CACHE_TTL = 60 * 1000
const NODE_LIMIT = 200

/** 后端无全量位置统计接口，按层 BFS 汇总并缓存 60 秒，节点上限 200 */
export async function loadFlatLocations(force = false): Promise<FlatLocation[]> {
  if (!force && cache.length && Date.now() - cacheAt < CACHE_TTL) {
    return cache
  }
  const result: FlatLocation[] = []
  const visited = new Set<number>()
  let level = await listLocations({})
  let round = 0
  while (level.length && result.length < NODE_LIMIT && round < 10) {
    round += 1
    const parents: FlatLocation[] = []
    for (const node of level) {
      if (result.length >= NODE_LIMIT) {
        break
      }
      if (visited.has(node.id)) {
        continue
      }
      visited.add(node.id)
      const flat: FlatLocation = {
        ...node,
        displayName: `${'　'.repeat(Math.max(0, node.depth - 1))}${node.name}`
      }
      result.push(flat)
      if (node.childCount > 0) {
        parents.push(flat)
      }
    }
    level = []
    for (const parent of parents) {
      if (result.length >= NODE_LIMIT) {
        break
      }
      const children = await listLocations({ parentId: parent.id })
      level.push(...children)
    }
  }
  cache = result
  cacheAt = Date.now()
  return result
}

export function locationNameMap(locations: FlatLocation[]): Record<number, string> {
  return locations.reduce((map, item) => {
    map[item.id] = item.name
    return map
  }, {} as Record<number, string>)
}

export function invalidateLocationCache(): void {
  cache = []
  cacheAt = 0
}
