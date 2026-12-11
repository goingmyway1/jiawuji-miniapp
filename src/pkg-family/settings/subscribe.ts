/** 微信订阅消息模板 ID（通过环境变量配置）。配置后开启真实授权；未配置时只保留站内提醒。 */
export const SUBSCRIBE_TEMPLATES: Record<'STOCK' | 'EXPIRY' | 'FAMILY', string> = {
  STOCK: import.meta.env.VITE_SUBSCRIBE_TMPL_STOCK || '',
  EXPIRY: import.meta.env.VITE_SUBSCRIBE_TMPL_EXPIRY || '',
  FAMILY: import.meta.env.VITE_SUBSCRIBE_TMPL_FAMILY || ''
}

export type TemplateCode = keyof typeof SUBSCRIBE_TEMPLATES

export const TEMPLATE_CODES: TemplateCode[] = ['STOCK', 'EXPIRY', 'FAMILY']

export const TEMPLATE_TEXT: Record<TemplateCode, string> = {
  STOCK: '库存预警',
  EXPIRY: '过期提醒',
  FAMILY: '家庭动态'
}

export function hasSubscribeTemplate(): boolean {
  return TEMPLATE_CODES.some((code) => !!SUBSCRIBE_TEMPLATES[code])
}

/** 用户点击后申请一次性订阅，返回实际授权的模板类型。 */
export function requestSubscribe(templateCodes: TemplateCode[]): Promise<TemplateCode[]> {
  const tmplIds = templateCodes.map((code) => SUBSCRIBE_TEMPLATES[code]).filter(Boolean)
  if (!tmplIds.length) {
    return Promise.reject(new Error('template-not-configured'))
  }
  return new Promise<TemplateCode[]>((resolve, reject) => {
    uni.requestSubscribeMessage({
      tmplIds,
      success: (res) => {
        const result = res as unknown as Record<string, string>
        resolve(templateCodes.filter((code) => result[SUBSCRIBE_TEMPLATES[code]] === 'accept'))
      },
      fail: reject
    })
  })
}
