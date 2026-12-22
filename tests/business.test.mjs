import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import { createPinia, setActivePinia } from 'pinia'

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  resolve: { alias: { '@': resolve('src') } }
})
after(() => vite.close())
const load = path => vite.ssrLoadModule('/src/' + path + '.ts')
const { usePagination } = await load('composables/usePagination')
const { createQuickUse } = await load('composables/quickUse')
const { ApiError } = await load('utils/request')
const { useUserStore } = await load('stores/user')
const { useCatalogStore } = await load('stores/catalog')
const { useRestockStore } = await load('stores/restock')
const { loadFlatLocations } = await load('utils/locationTree')

test('切换筛选后忽略迟到的旧响应', async () => {
  const requests = []
  const pager = usePagination(() => new Promise(resolve => requests.push(resolve)))
  const first = pager.refresh()
  const latest = pager.refresh()
  requests[1]({ list: ['B'], total: 1 })
  await latest
  requests[0]({ list: ['A'], total: 1 })
  await first
  assert.deepEqual(pager.list.value, ['B'])
  assert.equal(pager.page.value, 2)
})

test('重置时取消旧分页结果，旧请求结束不能解除新请求的加载状态', async () => {
  const requests = []
  const pager = usePagination(() => new Promise(resolve => requests.push(resolve)))
  const first = pager.refresh()
  pager.reset()
  const latest = pager.refresh()
  requests[0]({ list: ['old'], total: 1 })
  await first
  assert.equal(pager.loading.value, true)
  assert.deepEqual(pager.list.value, [])
  requests[1]({ list: [], total: 0 })
  await latest
})

test('快速使用 A、B、A 时每个物品只提交一次', async () => {
  const use = createQuickUse()
  const calls = []
  const send = async id => calls.push(id)
  await Promise.all([use(1, 1, send), use(2, 1, send), use(1, 1, send)])
  assert.deepEqual(calls, [1, 2])
})

test('网络重试复用原键，成功后下次使用新键', async () => {
  const use = createQuickUse()
  const keys = []
  const send = async (_id, _payload, key) => {
    keys.push(key)
    if (keys.length === 1) throw new ApiError(-1, '网络异常')
  }
  await assert.rejects(use(1, 1, send))
  await use(1, 1, send)
  await use(1, 1, send)
  assert.equal(keys[0], keys[1])
  assert.notEqual(keys[1], keys[2])
})

test('位置树单次获取超过 200 个节点，切换家庭清除缓存并忽略旧响应', async () => {
  setActivePinia(createPinia())
  const requests = []
  globalThis.uni = {
    getStorageSync: () => 'test',
    removeStorageSync() {},
    removeTabBarBadge() {},
    request: opts => requests.push(opts)
  }
  const user = useUserStore()
  const catalog = useCatalogStore()
  const restock = useRestockStore()
  user.setFamily({ id: 1 })
  const locations = loadFlatLocations()
  assert.match(requests[0].url, /locations\/tree$/)
  const nodes = Array.from({ length: 201 }, (_, id) => ({ id, name: String(id), parentId: id ? 0 : null }))
  requests[0].success({ data: { code: 0, data: nodes } })
  assert.equal((await locations).length, 201)
  assert.equal((await loadFlatLocations())[200].fullPath, '0 › 200')
  assert.equal(requests.length, 1)
  catalog.categories = [{ id: 10 }]
  restock.pendingCount = 3
  const stale = catalog.loadCategories(true)
  user.setFamily({ id: 2 })
  requests[1].success({ data: { code: 0, data: [{ id: 11 }] } })
  await assert.rejects(stale, { code: -2 })
  assert.deepEqual(catalog.categories, [])
  assert.equal(restock.pendingCount, 0)
  const fresh = loadFlatLocations()
  requests[2].success({ data: { code: 0, data: [] } })
  assert.deepEqual(await fresh, [])
  catalog.categories = [{ id: 12 }]
  user.logout()
  assert.deepEqual(catalog.categories, [])
})

const { useHome } = await load('composables/useHome')
const { HOME_CACHE_KEY, readHomeCache } = await load('utils/homeCache')

function homeFixture() {
  setActivePinia(createPinia())
  const calls = []
  const storage = new Map()
  globalThis.uni = {
    getStorageSync: key => storage.get(key),
    setStorageSync: (key, data) => storage.set(key, data),
    removeStorageSync: key => storage.delete(key),
    removeTabBarBadge() {},
    setTabBarBadge() {},
    request: options => calls.push(options)
  }
  const user = useUserStore()
  const page = useHome()
  const counts = { itemTotal: 7, categoryCount: 2, locationCount: 3, pendingCount: 1,
    expiringCount: 0, lowCount: 0, outCount: 0 }
  const data = { family: { id: 17, name: '测试家庭' }, profile: { id: 1, nickname: '测试用户' },
    counts, stock: [], expiring: [], unreadCount: 2 }
  const respond = (i, result) => calls[i].success({ data: { code: 0, data: result } })
  return { calls, storage, user, page, data, respond }
}

test('游客不发请求，登录后首屏不等待动态或位置树', async () => {
  const { calls, storage, user, page, data, respond } = homeFixture()
  await page.refresh()
  assert.equal(calls.length, 0)
  user.token = 'test'
  const ready = page.refresh()
  assert.equal(calls.length, 1)
  assert.match(calls[0].url, /home\/overview$/)
  respond(0, data)
  await ready
  assert.equal(page.loading.value, false)
  assert.deepEqual(page.counts.value, data.counts)
  assert.equal(useRestockStore().pendingCount, 1)
  assert.equal(calls.length, 2)
  assert.match(calls[1].url, /activities\?/)
  calls[1].fail()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(page.pageError.value, '')
  assert.equal(page.counts.value.itemTotal, 7)
  assert.deepEqual(Object.keys(storage.get(HOME_CACHE_KEY)).sort(), ['at', 'counts', 'familyId'])
  user.logout()
  assert.equal(readHomeCache(), null)
})

test('冷启动验证家庭后才展示有效缓存，实时统计覆盖旧值', async () => {
  const { calls, storage, user, page, data, respond } = homeFixture()
  user.token = 'test'
  storage.set(HOME_CACHE_KEY, { familyId: 17, at: Date.now() - 301000, counts: data.counts })
  assert.equal(readHomeCache(), null)
  storage.set(HOME_CACHE_KEY, { familyId: 17, at: Date.now(), counts: { ...data.counts, itemTotal: 3 } })
  const ready = page.refresh()
  assert.equal(page.counts.value, null)
  assert.match(calls[0].url, /families\/current$/)
  respond(0, data.family)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(page.counts.value.itemTotal, 3)
  respond(1, data)
  await ready
  assert.equal(page.counts.value.itemTotal, 7)
  respond(2, { list: [] })
})

test('其他家庭缓存和迟到的旧请求不能覆盖新的概览', async () => {
  const { storage, user, page, data, respond } = homeFixture()
  user.token = 'test'
  storage.set(HOME_CACHE_KEY, { familyId: 99, at: Date.now(), counts: data.counts })
  const first = page.refresh()
  respond(0, data.family)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(page.counts.value, null)
  storage.clear()
  const latest = page.refresh()
  respond(2, data)
  await latest
  respond(1, { ...data, counts: { ...data.counts, itemTotal: 11 } })
  await first
  assert.equal(page.counts.value.itemTotal, 7)
  respond(3, { list: [] })
})

test('补货角标只在当前 TabBar 页面更新，非 TabBar 返回后同步计数', t => {
  const previous = globalThis.uni
  const pages = globalThis.getCurrentPages
  t.after(() => {
    globalThis.uni = previous
    globalThis.getCurrentPages = pages
  })
  setActivePinia(createPinia())
  const store = useRestockStore()
  const calls = []
  globalThis.uni = {
    setTabBarBadge: opts => calls.push(opts),
    removeTabBarBadge: opts => calls.push(opts)
  }
  let stack = []
  globalThis.getCurrentPages = () => stack
  store.syncTabBarBadge()
  for (const route of ['pages/login/index', 'pages/family-setup/index', 'pkg-item/detail/index']) {
    stack = [{ route: 'pages/home/index' }, { route }]
    store.pendingCount = 0
    store.syncTabBarBadge()
    store.pendingCount = 105
    store.syncTabBarBadge()
  }
  assert.equal(calls.length, 0)
  for (const route of ['pages/home/index', 'pages/items/index', 'pages/restock/index', 'pages/locations/index', 'pages/family/index']) {
    stack = [{ route }]
    store.pendingCount = 105
    store.syncTabBarBadge()
    store.pendingCount = 0
    store.syncTabBarBadge()
  }
  assert.equal(calls.length, 10)
  calls.forEach((opts, i) => {
    assert.equal(opts.index, 2)
    assert.equal(opts.text, i % 2 ? undefined : '99+')
    assert.equal(typeof opts.fail, 'function')
    opts.fail({ errMsg: 'removeTabBarBadge:fail not TabBar page' })
  })
})
