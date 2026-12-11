/** 功能开关。未实现接口一律关闭，禁止 mock。 */
export const features = {
  /** 统计分析 */
  stats: true,
  /** 消息中心 */
  message: true,
  /** 提醒设置与订阅额度 */
  notificationSettings: true,
  /** 操作历史 */
  history: true,
  /** 家庭管理（改名、角色、退出、解散） */
  familyAdmin: true,
  /** 首页最近动态 */
  homeActivity: true
} as const

export type FeatureName = keyof typeof features

export function isEnabled(name: FeatureName): boolean {
  return features[name]
}
