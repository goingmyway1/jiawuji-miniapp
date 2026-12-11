import type { ItemSort } from '@/types/item'
import type { LocationType } from '@/types/location'

/** 计数单位：数量只能是整数 */
export const COUNT_UNITS = [
  '个', '件', '包', '盒', '瓶', '罐', '袋', '卷',
  '箱', '组', '桶', '支', '条', '片', '张', '本',
  '台', '套', '双', '只', '颗', '根', '块', '枚', '粒'
] as const

/** 重量单位：最多 3 位小数 */
export const WEIGHT_UNITS = ['克', '千克'] as const

export const COMMON_UNITS: string[] = ['个', '件', '包', '盒', '瓶', '罐', '袋', '卷', '箱', '组', '桶', '克', '千克']

export function isCountUnit(unit: string): boolean {
  return !(WEIGHT_UNITS as readonly string[]).includes(unit)
}

export const STOCK_STATE_TEXT: Record<string, string> = {
  NORMAL: '充足',
  LOW: '偏低',
  OUT: '缺货'
}

export const ITEM_SORT_OPTIONS: { value: ItemSort; label: string }[] = [
  { value: 'recent', label: '最近添加' },
  { value: 'name', label: '名称' },
  { value: 'low', label: '库存不足优先' },
  { value: 'expiry', label: '即将过期' }
]

export const ITEM_STATUS_OPTIONS: { value: '' | 'LOW' | 'OUT'; label: string }[] = [
  { value: '', label: '全部' },
  { value: 'LOW', label: '库存不足' },
  { value: 'OUT', label: '缺货' }
]

export interface LocationTypeOption {
  value: LocationType
  label: string
  icon: string
}

export const LOCATION_TYPE_OPTIONS: LocationTypeOption[] = [
  { value: 'ROOM', label: '房间', icon: 'home-filled' },
  { value: 'AREA', label: '区域', icon: 'map-filled' },
  { value: 'CABINET', label: '柜子', icon: 'shop-filled' },
  { value: 'DRAWER', label: '抽屉', icon: 'list' },
  { value: 'BOX', label: '收纳箱', icon: 'checkbox-filled' },
  { value: 'FRIDGE', label: '冰箱', icon: 'gift-filled' },
  { value: 'OTHER', label: '其他', icon: 'more-filled' }
]

export const LOCATION_TYPE_TEXT: Record<LocationType, string> = {
  ROOM: '房间',
  AREA: '区域',
  CABINET: '柜子',
  DRAWER: '抽屉',
  BOX: '收纳箱',
  FRIDGE: '冰箱',
  OTHER: '其他'
}

export const LOCATION_TYPE_ICON: Record<LocationType, string> = {
  ROOM: 'home-filled',
  AREA: 'map-filled',
  CABINET: 'shop-filled',
  DRAWER: 'list',
  BOX: 'checkbox-filled',
  FRIDGE: 'gift-filled',
  OTHER: 'more-filled'
}

export interface CategoryIconOption {
  key: string
  label: string
  icon: string
}

/** 分类图标与 uni-icons 映射（不引入图片图标） */
export const CATEGORY_ICON_OPTIONS: CategoryIconOption[] = [
  { key: 'food', label: '食品', icon: 'shop-filled' },
  { key: 'kitchen', label: '厨房', icon: 'flag-filled' },
  { key: 'cleaning', label: '清洁', icon: 'loop' },
  { key: 'hygiene', label: '个护', icon: 'hand-up-filled' },
  { key: 'daily', label: '日用', icon: 'cart-filled' },
  { key: 'medicine', label: '药品', icon: 'medal-filled' },
  { key: 'pet', label: '宠物', icon: 'heart-filled' },
  { key: 'baby', label: '母婴', icon: 'star-filled' },
  { key: 'tools', label: '工具', icon: 'gear-filled' },
  { key: 'electronics', label: '电器', icon: 'phone-filled' },
  { key: 'clothing', label: '衣物', icon: 'person-filled' },
  { key: 'other', label: '其他', icon: 'more-filled' }
]

export const CATEGORY_ICON_MAP: Record<string, string> = CATEGORY_ICON_OPTIONS.reduce(
  (map, item) => {
    map[item.key] = item.icon
    return map
  },
  {} as Record<string, string>
)

export const FAMILY_ICON_OPTIONS: { key: string; label: string; icon: string }[] = [
  { key: 'house', label: '小家', icon: 'home-filled' },
  { key: 'apartment', label: '公寓', icon: 'shop-filled' },
  { key: 'garden', label: '小院', icon: 'flag-filled' },
  { key: 'nest', label: '暖窝', icon: 'heart-filled' }
]

export function familyIcon(iconKey: string): string {
  const target = FAMILY_ICON_OPTIONS.find((item) => item.key === iconKey)
  return target ? target.icon : 'home-filled'
}

export const LOG_ACTION_TEXT: Record<string, string> = {
  INBOUND: '入库',
  USE: '使用',
  ADJUST: '调整',
  DISCARD: '丢弃',
  EXPIRED: '过期',
  MOVE: '移动',
  REVERSAL: '撤销'
}

export const ROLE_TEXT: Record<string, string> = {
  OWNER: '创建者',
  ADMIN: '管理员',
  MEMBER: '成员'
}

export const RESTOCK_SOURCE_TEXT: Record<string, string> = {
  AUTO: '自动',
  MANUAL: '手动'
}

export const ACTIVITY_ACTION_TEXT: Record<string, string> = {
  INBOUND: '入库',
  USE: '使用',
  ADJUST: '调整',
  DISCARD: '丢弃',
  EXPIRED: '过期',
  MOVE: '移动',
  REVERSAL: '撤销',
  CREATE_ITEM: '新增物品',
  UPDATE_ITEM: '编辑物品',
  ARCHIVE_ITEM: '归档物品',
  RESTORE_ITEM: '恢复物品',
  DELETE_ITEM: '删除物品',
  CREATE_CATEGORY: '新增分类',
  UPDATE_CATEGORY: '编辑分类',
  DELETE_CATEGORY: '删除分类',
  CREATE_LOCATION: '新增位置',
  UPDATE_LOCATION: '编辑位置',
  DELETE_LOCATION: '删除位置',
  CREATE_FAMILY: '创建家庭',
  FAMILY_RENAME: '修改家庭',
  FAMILY_TRANSFER: '转让创建者',
  FAMILY_DISSOLVE: '解散家庭',
  MEMBER_JOIN: '成员加入',
  MEMBER_LEAVE: '成员退出',
  MEMBER_REMOVE: '移除成员',
  MEMBER_ROLE: '角色变更'
}

export const ACTIVITY_GROUP_TEXT: Record<string, string> = {
  STOCK: '库存操作',
  ITEM: '物品管理',
  CATEGORY: '分类管理',
  LOCATION: '位置管理',
  MEMBER: '成员管理',
  FAMILY: '家庭设置',
  OTHER: '其他'
}

export const ACTIVITY_GROUP_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: '全部类型' },
  { value: 'STOCK', label: '库存操作' },
  { value: 'ITEM', label: '物品管理' },
  { value: 'CATEGORY', label: '分类管理' },
  { value: 'LOCATION', label: '位置管理' },
  { value: 'MEMBER', label: '成员管理' },
  { value: 'FAMILY', label: '家庭设置' }
]

export const NOTIFICATION_TYPE_META: Record<string, { icon: string; tone: string }> = {
  STOCK_LOW: { icon: 'sound', tone: 'warn' },
  STOCK_OUT: { icon: 'sound-filled', tone: 'danger' },
  EXPIRY_SOON: { icon: 'calendar', tone: 'info' },
  EXPIRY_URGENT: { icon: 'calendar-filled', tone: 'danger' },
  EXPIRED: { icon: 'calendar-filled', tone: 'danger' },
  MEMBER: { icon: 'staff-filled', tone: 'normal' },
  FAMILY: { icon: 'home-filled', tone: 'normal' },
  SUMMARY: { icon: 'list', tone: 'info' }
}
