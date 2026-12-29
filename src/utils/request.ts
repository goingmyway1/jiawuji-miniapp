export interface ApiResult<T> {
  code: number
  message: string
  data: T
  traceId: string
}

export class ApiError extends Error {
  readonly code: number

  constructor(code: number, message: string, readonly status?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

export interface RequestOptions {
  method?: HttpMethod
  data?: object
  /** 库存与采购类写接口必传，同一次提交重试复用同一个值 */
  idempotencyKey?: string
  /** 登录接口传 false */
  auth?: boolean
}

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8080/api/v1'

// 生产包必须是 HTTPS 合法域名，避免带占位地址发版
if (import.meta.env.PROD && (!BASE_URL.startsWith('https://') || BASE_URL.includes('example.com'))) {
  console.error('[jiawuji] 生产环境 VITE_API_BASE_URL 不可用：', BASE_URL)
}

let loginRedirecting = false
let sessionVersion = 0
let dataRevision = 0
const pendingReads = new Map<string, Promise<unknown>>()

export function getDataRevision(): number {
  return dataRevision
}

// 会话变化或写入成功后，新读取不能复用写入前的请求。
function invalidateReads(): void {
  dataRevision++
  pendingReads.clear()
}

/** 家庭或账号切换后，旧请求不能回填缓存或清除新登录态。 */
export function invalidateSessionRequests(): void {
  sessionVersion++
  invalidateReads()
}

function redirectToLogin(): void {
  uni.removeStorageSync('token')
  // 同步清理 Pinia 中的登录态，避免页面仍按已登录渲染后反复 401
  uni.$emit('auth:expired')
  const pages = getCurrentPages()
  const current = pages.length
    ? (pages[pages.length - 1] as unknown as { route?: string }).route
    : ''
  if (current === 'pages/login/index' || loginRedirecting) {
    return
  }
  loginRedirecting = true
  // 登录失效后移除旧页面栈，避免其他账号返回到上个家庭的详情页。
  uni.reLaunch({
    url: '/pages/login/index?from=auth',
    complete: () => {
      setTimeout(() => {
        loginRedirecting = false
      }, 500)
    }
  })
}

export function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const share = (!options.method || options.method === 'GET') && !options.data &&
    options.auth !== false && (path === '/categories' || path === '/locations/tree' ||
    path === '/families/current' || path === '/restock?status=PENDING' || path === '/restock/pending-count')
  if (!share) return send<T>(path, options)
  const pending = pendingReads.get(path)
  if (pending) return pending as Promise<T>
  const task = send<T>(path, options).finally(() => {
    if (pendingReads.get(path) === task) pendingReads.delete(path)
  })
  pendingReads.set(path, task)
  return task
}

function send<T>(path: string, options: RequestOptions): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const version = sessionVersion
    const token = uni.getStorageSync('token') as string
    const header: Record<string, string> = { 'Content-Type': 'application/json' }
    if (options.auth !== false && token) {
      header.Authorization = `Bearer ${token}`
    }
    if (options.idempotencyKey) {
      header['Idempotency-Key'] = options.idempotencyKey
    }

    uni.request({
      url: BASE_URL + path,
      method: options.method || 'GET',
      data: options.data,
      header,
      success: (res) => {
        if (version !== sessionVersion) {
          reject(new ApiError(-2, '登录或家庭信息已更新'))
          return
        }
        const body = res.data as ApiResult<T> | undefined
        if (res.statusCode === 401 || (body && body.code === 11001)) {
          redirectToLogin()
          reject(new ApiError(11001, body?.message || '登录已失效'))
          return
        }
        if (res.statusCode === 404 || res.statusCode === 405) {
          reject(new ApiError(body?.code || res.statusCode, body?.message || '接口不可用', res.statusCode))
          return
        }
        if (!body || typeof body.code !== 'number') {
          reject(new ApiError(-1, '响应格式异常'))
          return
        }
        if (body.code !== 0) {
          reject(new ApiError(body.code, body.message))
          return
        }
        if (options.method && options.method !== 'GET') invalidateReads()
        resolve(body.data)
      },
      fail: () => reject(new ApiError(-1, '网络异常，请稍后重试'))
    })
  })
}
