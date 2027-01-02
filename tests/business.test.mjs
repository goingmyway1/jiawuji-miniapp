import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import uniCompiler from '@dcloudio/uni-cli-shared'
uniCompiler.initPreContext('mp-weixin')
import { createPinia, setActivePinia } from 'pinia'

const vite = await createServer({
  configFile: false,
  plugins: [{
    name: 'uni-pages',
    enforce: 'pre',
    transform(source, id) {
      if (id.endsWith('/src/pages.json')) return uniCompiler.preJson(source)
    }
  }],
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

test('邀请码以服务端上海时间为准，兼容带偏移量的时间', async () => {
  const { inviteDeadline } = await load('composables/useInviteCode')
  const expected = Date.parse('2026-11-30T17:02:03.123Z')
  assert.equal(inviteDeadline('2026-12-01T01:02:03.123456'), expected)
  assert.equal(inviteDeadline('2026-12-01T01:02:03.123+08:00'), expected)
  assert.equal(inviteDeadline('2026-11-30T17:02:03.123Z'), expected)
  assert.ok(Number.isNaN(inviteDeadline(undefined)))
})

test('场景插画区分房间和具体容器，物品无匹配时回退分类', async () => {
  const { roomArt } = await load('utils/roomArt')
  const { itemArt } = await load('utils/itemArt')
  assert.equal(roomArt('厨房', 'CABINET'), roomArt('厨房', 'ROOM'))
  assert.equal(roomArt('厨房吊柜', 'CABINET'), roomArt('吊柜', 'CABINET'))
  assert.notEqual(roomArt('保鲜盒', 'BOX'), roomArt('冰箱', 'FRIDGE'))
  assert.ok(itemArt('原木卫生纸'))
  assert.notEqual(itemArt('卷纸'), itemArt('抽纸'))
  assert.equal(itemArt('自定义物品'), undefined)
})

test('排行使用占比按次数算，空数据不绘制', async () => {
  const { usageRing } = await load('utils/usageRing')
  const items = [{ itemId: 7, count: 2, quantity: 800 }, { itemId: 3, count: 6, quantity: 1 }]
  assert.equal(usageRing(items, 7).percent, 25)
  assert.equal(usageRing(items, 3).total, 8)
  assert.equal(usageRing(items, 1), null)
  assert.equal(usageRing([], null), null)
})

test('首页晨间、白天、傍晚与夜间在整点切换', async () => {
  const { homeLight, skies } = await load('utils/homeScene')
  assert.deepEqual([0,5,6,10,11,16,17,19,20,23].map(homeLight),
    ['night','night','morning','morning','day','day','dusk','dusk','night','night'])
  for (const key of ['morning','dusk','night']) assert.match(skies[key], /^data:image\/svg/)
})

test('常见食品和家庭用品使用不同插画', async () => {
  const { itemArt } = await load('utils/itemArt')
  const names = '咖啡 茶叶 食盐 白糖 面粉 挂面 燕麦 饼干 奶粉 蜂蜜 果酱 坚果 可乐 啤酒 罐头 猫粮 狗粮 洗衣粉 保鲜袋 尿不湿 卫生巾 棉签 面膜 面霜 钙片 布洛芬 矿泉水 电池 肥皂 毛巾 海绵 苹果 香蕉 胡萝卜 湿巾 抽纸 卷纸 垃圾袋 洗衣液 洗手液 消毒液 牛奶 鸡蛋 吐司 大米 牙膏 牙刷 食用油 保鲜膜 口罩 创可贴'.split(' ')
  assert.equal(new Set(names.map(name => itemArt(name).uri)).size, 51)
})

test('撤销防止重复提交，旧请求成功不会关闭新提示', async () => {
  const { useUndo } = await load('composables/useUndo')
  const requests = []
  const notices = []
  globalThis.uni = {
    getStorageSync: () => 'test',
    showToast: options => notices.push(options),
    request: options => requests.push(options)
  }
  const { createSSRApp } = await import('vue')
  const { renderToString } = await import('vue/server-renderer')
  let bar
  await renderToString(createSSRApp({
    setup() {
      bar = useUndo()
      return () => null
    }
  }))
  try {
    bar.show({ itemId: 1, logId: 2, message: '过期', undoRemainingMs: 0 })
    assert.equal(bar.state.visible, false)
    bar.show({ itemId: 1, logId: 3, message: 'A', undoRemainingMs: 1700 })
    assert.equal(bar.state.durationMs, 1700)
    const first = bar.undo()
    await bar.undo()
    assert.equal(requests.length, 1)
    assert.match(requests[0].url, /items\/1\/usage\/3\/undo$/)
    bar.show({ itemId: 2, logId: 4, message: 'B' })
    requests[0].success({ data: { code: 0, data: {} } })
    await first
    assert.equal(bar.state.visible, true)
    assert.equal(bar.state.message, 'B')
    const second = bar.undo()
    requests[1].success({ data: { code: 0, data: {} } })
    await second
    assert.equal(bar.state.visible, false)
    assert.equal(notices.at(-1).title, '已撤销')
  } finally {
    bar.hide()
  }
})

test('快捷按钮与提交数量一致，剩余不足时只使用实际余量', async () => {
  const { quickUseAmount } = await load('composables/quickUse')
  assert.equal(quickUseAmount({ quantity: 0.125, defaultUsageAmount: 1 }), 0.125)
  assert.equal(quickUseAmount({ quantity: 5, defaultUsageAmount: 0.25 }), 0.25)
  assert.equal(quickUseAmount({ quantity: 0 }), 0)
  assert.equal(quickUseAmount({ quantity: 3, defaultUsageAmount: -2 }), 1)
  assert.equal(quickUseAmount({ quantity: NaN }), 0)
})

test('首页快速返回复用请求，手动刷新、写入、超过十秒后重新加载', async t => {
  const { request } = await load('utils/request')
  const { calls, user, page, data, respond } = homeFixture()
  user.token = 'test'
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  async function finish(index, ready) {
    assert.match(calls[index].url, /home\/overview$/)
    respond(index, data)
    await ready
    respond(index + 1, { list: [] })
  }
  const first = page.onVisible()
  assert.equal(page.onVisible(), first)
  await finish(0, first)
  now += 9000
  await page.onVisible()
  assert.equal(calls.length, 2)
  now += 1000
  await finish(2, page.onVisible())
  await finish(4, page.refresh())
  const write = request('/test-write', { method: 'POST' })
  respond(6, {})
  await write
  await finish(7, page.onVisible())
  user.logout()
  await page.onVisible()
  assert.equal(page.counts.value, null)
})

test('共享并发读取，写入前的旧请求不会移除新请求，失败后允许重试', async () => {
  const { request } = await load('utils/request')
  const { calls, respond } = homeFixture()
  const read = () => request('/restock?status=PENDING')
  const older = read()
  assert.equal(read(), older)
  const writes = [request('/test', { method: 'POST' }), request('/test', { method: 'POST' })]
  assert.equal(calls.length, 3)
  respond(1, {})
  respond(2, {})
  await Promise.all(writes)
  const latest = read()
  assert.notEqual(latest, older)
  respond(0, [])
  await older
  assert.equal(read(), latest)
  calls[3].fail()
  await assert.rejects(latest, { code: -1 })
  const retry = read()
  respond(4, [1])
  assert.deepEqual(await retry, [1])
})

test('切换家庭时清理并发请求，不能复用上个家庭的位置树', async () => {
  const { request } = await load('utils/request')
  const { user, respond } = homeFixture()
  user.setFamily({ id: 11 })
  const first = request('/locations/tree')
  user.setFamily({ id: 12 })
  const second = request('/locations/tree')
  assert.notEqual(first, second)
  respond(0, [{ id: 1 }])
  await assert.rejects(first, { code: -2 })
  respond(1, [{ id: 2 }])
  assert.deepEqual(await second, [{ id: 2 }])
})

test('位置倒序汇总保留多层物品数量，缺货优先于偏低，独立房间互不影响', async () => {
  const { summarizeLocations } = await load('utils/locationTree')
  const rows = [
    { id: 1, parentId: null, itemCount: 2 },
    { id: 2, parentId: 1, itemCount: 4 },
    { id: 3, parentId: 2, itemCount: 1 },
    { id: 4, parentId: 1, itemCount: 5 },
    { id: 5, parentId: null, itemCount: 8 }
  ]
  const result = summarizeLocations(rows, [2,4], [3])
  assert.deepEqual(result.get(1), { count: 12, alert: 'OUT' })
  assert.deepEqual(result.get(2), { count: 5, alert: 'OUT' })
  assert.deepEqual(result.get(4), { count: 5, alert: 'LOW' })
  assert.deepEqual(result.get(5), { count: 8, alert: '' })
  assert.equal(summarizeLocations(rows, [], []).get(1).alert, '')
})

test('库存弹窗弱网后阻止改参重发，恢复原参数仍可安全重试', async () => {
  const { useIdempotentSubmit } = await load('composables/useIdempotentSubmit')
  const form = { amount: 1, note: '纸巾' }
  const { submit, submitting } = useIdempotentSubmit(() => [7, form])
  const keys = []
  const request = async key => {
    keys.push(key)
    if (keys.length === 1) throw new ApiError(-1, '网络异常')
    return 2
  }
  await assert.rejects(submit(request), /结果未知/)
  form.amount = 2
  await assert.rejects(submit(request), /先核对/)
  assert.equal(submitting.value, false)
  assert.equal(keys.length, 1)
  form.amount = 1
  assert.equal(await submit(request), 2)
  await submit(request)
  assert.equal(keys[0], keys[1])
  assert.notEqual(keys[1], keys[2])
})

test('角标请求只读取数量，较早的响应不会覆盖新清单', async () => {
  const { calls, respond } = homeFixture()
  const store = useRestockStore()
  const earlier = store.refreshPendingCount()
  assert.ok(calls[0].url.endsWith('/restock/pending-count'))
  store.applyCount(store.beginCountRead(), 4)
  respond(0, 2)
  await earlier
  assert.equal(store.pendingCount, 4)
  const current = store.refreshPendingCount()
  respond(1, 3)
  await current
  assert.equal(store.pendingCount, 3)
})

test('撤销窗口扣除网络耗时，不给过期重试重新计时', async () => {
  const { recordUsage } = await load('api/item')
  const { respond } = homeFixture()
  const request = recordUsage(1, { amount: 1 }, 'a')
  respond(0, { logId: 1, undoRemainingMs: 0 })
  assert.equal((await request).undoRemainingMs, 0)
  const retry = recordUsage(1, { amount: 1 }, 'b')
  respond(1, { logId: 2, undoRemainingMs: 2000 })
  const { undoRemainingMs } = await retry
  assert.ok(undoRemainingMs > 0 && undoRemainingMs <= 1750)
})

test('快捷使用弱网后数量变化时，取消确认不会再次扣减', async () => {
  const use = createQuickUse()
  const keys = []
  const submit = async (_id, _data, key) => {
    keys.push(key)
    if (keys.length === 1) throw new ApiError(-1, '超时')
  }
  globalThis.uni = { showModal: options => options.success({ confirm: false }) }
  await assert.rejects(use(3, 2, submit))
  await use(3, 1, submit)
  assert.equal(keys.length, 1)
  await use(3, 2, submit)
  assert.equal(keys[1], keys[0])
})

test('编辑物品携带打开时的版本，冲突保留原表单', async () => {
  const { updateItem } = await load('api/item')
  const { calls } = homeFixture()
  const form = { name: '改名', categoryId: 1, unit: '包' }
  const request = updateItem(9, form, 0)
  assert.equal(calls[0].method, 'PUT')
  assert.deepEqual(calls[0].data, { ...form, version: 0 })
  calls[0].success({ data: { code: 12021, message: '物品已更新' } })
  await assert.rejects(request, { code: 12021 })
  assert.equal(form.name, '改名')
  assert.equal(calls.length, 1)
})

test('换新请求超时后原样重试复用请求键', async () => {
  const { replaceItem } = await load('api/item')
  const { useIdempotentSubmit } = await load('composables/useIdempotentSubmit')
  const { calls, respond } = homeFixture()
  const body = { replacedDate: '2026-12-29', deductStock: true }
  const { submit } = useIdempotentSubmit(() => [7, body.replacedDate, body.deductStock])
  const send = () => submit(key => replaceItem(7, body, key))
  const initial = send()
  calls[0].fail()
  await assert.rejects(initial, { code: -1 })
  const retry = send()
  const key = calls[0].header['Idempotency-Key']
  assert.ok(key)
  assert.equal(calls[1].header['Idempotency-Key'], key)
  respond(1, { quantity: 2 })
  assert.equal((await retry).quantity, 2)
})

test('补货编辑及采购区分省略价格、清空和零元', async () => {
  const { updateRestock, purchaseRestock } = await load('api/restock')
  const { calls, respond } = homeFixture()
  const edit = updateRestock(1, { purchasePrice: null })
  assert.strictEqual(calls[0].data.purchasePrice, null)
  respond(0, {})
  await edit
  const purchase = purchaseRestock({ mode: 'STOCK', items: [
    { id: 1 }, { id: 2, purchasePrice: null }, { id: 3, purchasePrice: 0 }
  ] }, 'test')
  const rows = JSON.parse(JSON.stringify(calls[1].data.items))
  assert.equal('purchasePrice' in rows[0], false)
  assert.strictEqual(rows[1].purchasePrice, null)
  assert.strictEqual(rows[2].purchasePrice, 0)
  respond(1, { success: [], failed: [] })
  await purchase
})

test('常备清单兼容旧后台分页，不在第 4 页截断', async () => {
  const { checklistItems } = await load('api/item')
  const { calls, respond } = homeFixture()
  const result = checklistItems()
  for (let index = 0; index < 5; index++) {
    assert.ok(calls[index].url.includes('page=' + (index + 1)))
    respond(index, { total: 5, list: [{ id: index + 1 }] })
    await new Promise(resolve => setImmediate(resolve))
  }
  assert.deepEqual((await result).map(row => row.id), [1, 2, 3, 4, 5])
})

test('位置角标支持精简响应和旧版两类分页', async () => {
  const { locationAlerts } = await load('api/item')
  const { calls, respond } = homeFixture()
  const alerts = [{ locationId: 3, out: false }, { locationId: 5, out: true }]
  const compact = locationAlerts()
  respond(0, alerts)
  assert.deepEqual(await compact, alerts)
  assert.equal(calls.length, 1)
  const legacy = locationAlerts()
  respond(1, { total: 1, list: [{ locationId: 3, stockState: 'LOW' }] })
  await new Promise(resolve => setImmediate(resolve))
  assert.match(calls[2].url, /status=OUT/)
  respond(2, { total: 1, list: [{ locationId: 5, stockState: 'OUT' }] })
  assert.deepEqual(await legacy, alerts)
})

test('旧版缺少补货数量接口时退回清单，其他业务错误不重复请求', async () => {
  const { getPendingCount } = await load('api/restock')
  const { calls, respond } = homeFixture()
  const count = getPendingCount()
  calls[0].success({ statusCode: 404, data: {} })
  await new Promise(resolve => setImmediate(resolve))
  assert.ok(calls[1].url.endsWith('/restock?status=PENDING'))
  respond(1, [{ id: 1 }, { id: 2 }])
  assert.equal(await count, 2)
  const error = getPendingCount()
  calls[2].success({ statusCode: 200, data: { code: 11002, message: '无家庭' } })
  await assert.rejects(error, { code: 11002 })
  assert.equal(calls.length, 3)
})
