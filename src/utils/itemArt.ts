import { toSvgDataUri } from './svgIcons'

function art(pattern: RegExp, bg: string, color: string, body: string) {
  const uri = toSvgDataUri(`<ellipse cx="32" cy="55" rx="22" ry="4" fill="${color}" opacity=".16"/>
    <g fill="#fffdf6" stroke="${color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${body}</g>`, '0 0 64 64')
  return { pattern, bg, uri }
}

const mint = '#e1f3ec'
const blue = '#e4effb'
const peach = '#fceddc'
const green = '#368369'
const navy = '#4b7da9'
const terra = '#b76539'

function bottle(pump: boolean) {
  return `${pump ? '<path d="M32 17V8h13M26 8h8"/>' : ''}
    <rect x="24" y="14" width="16" height="8" rx="2" fill="#91cabb"/>
    <path d="M25 22q-10 3-9 15v12q0 6 6 6h20q6 0 6-6V37q0-12-9-15Z"/>
    <path d="M32 29q-15 18 0 19q15-1 0-19" fill="#8ed5c4"/>`
}

// 同系列包装用不同的封口、标签和图案区分。
function pack(pattern: RegExp, kind: 'jar' | 'bag' | 'can' | 'box', mark: string, tone = 0) {
  const [bg, ink, tint] = [
    [mint, green, '#9adac0'], [peach, terra, '#ffca82'],
    [blue, navy, '#acd9fa'], ['#fce9ef', '#a85369', '#f6afbc']
  ][tone]
  const shape = {
    jar: '<path d="M20 16q-7 6-7 11v21q0 7 7 7h24q7 0 7-7V27q0-5-7-11Z"/><rect x="17" y="8" width="30" height="10" rx="3"/>',
    bag: '<path d="M11 10h42l-3 9 4 35H10l4-35Z"/><path d="M14 18h36"/>',
    can: '<rect x="15" y="12" width="34" height="43" rx="6"/><ellipse cx="32" cy="13" rx="17" ry="5"/><path d="M28 13h7M16 49h32"/>',
    box: '<rect x="11" y="13" width="42" height="41" rx="4"/><path d="M11 21h42M25 14v6"/>'
  }[kind]
  return art(pattern, bg, ink, `<g fill="${tint}">${shape}</g><circle cx="32" cy="36" r="12" stroke="none"/>
    <path d="${mark}" fill="none" stroke-width="2.4"/>`)
}

const products = [
  pack(/咖啡/, 'jar', 'M26 38q0-12 12-7 2 12-11 11ZM28 41l9-10', 1),
  pack(/茶叶|绿茶|红茶|茶包|乌龙茶/, 'can', 'M26 41q-4-10 13-12-1 15-13 12l8-7'),
  pack(/盐|味精/, 'bag', 'M25 40l7-8 7 8ZM27 32v-1m9-1v-1', 2),
  pack(/砂糖|白糖|冰糖/, 'jar', 'M25 33l7-4 7 4v7l-7 4-7-4Zm0 0 7 4 7-4m-7 4v7', 3),
  pack(/面粉|淀粉/, 'bag', 'M32 44V29m-6 3 6 5 6-5m-12 6 6 5 6-5', 1),
  pack(/意面|面条|挂面|方便面/, 'bag', 'M25 30q4 3 0 6t0 6m7-12q4 3 0 6t0 6m7-12q4 3 0 6t0 6', 3),
  pack(/燕麦|麦片/, 'box', 'M24 35q8 17 16 0Zm5-4v-1m6 1v-1', 1),
  pack(/饼干|曲奇/, 'box', 'M39 36a7 7 0 1 1-14 0 7 7 0 1 1 14 0M29 35h1m5 3h-1m0-6h1', 3),
  pack(/奶粉/, 'can', 'M26 35h12v7H26Zm3 0v-4h6v4', 1),
  pack(/蜂蜜/, 'jar', 'M25 32l7-4 7 4v8l-7 4-7-4Zm4 4h6', 1),
  pack(/果酱|番茄酱/, 'jar', 'M32 32c-14-5-4 17 0 10 4 7 14-15 0-10l3-4', 3),
  pack(/花生酱|坚果|瓜子/, 'bag', 'M32 29q14 13 0 14-14-1 0-14Zm0 8v6', 1),
  pack(/可乐|汽水|气泡水/, 'can', 'M26 41q6-9 12-7M28 31h1m7 9h1', 3),
  pack(/啤酒/, 'can', 'M26 33h10v9H26Zm10 1q9 3 0 6m-7-10h4', 1),
  pack(/罐头/, 'can', 'M24 36q6-9 13 0-7 9-13 0Zm13 0 3-4v8Z', 2),
  pack(/猫粮|猫砂/, 'bag', 'M25 32v-3l4 4h6l4-4v9q-7 9-14 0Zm5 5h.1m4 0h.1', 1),
  pack(/狗粮|犬粮/, 'bag', 'M28 37q4-5 8 0t-4 5q-8 0-4-5Zm-3-4h.2m4-3h.2m5 0h.2m4 3h.2', 2),
  pack(/洗衣粉|洗衣凝珠/, 'bag', 'M37 37a6 6 0 1 1-12 0 6 6 0 1 1 12 0Zm0-7h1', 2),
  pack(/保鲜袋|密封袋/, 'box', 'M25 30h14v12H25Zm0 4h14'),
  pack(/尿裤|尿不湿|拉拉裤/, 'bag', 'M24 31h16l-5 11h-6Zm3 4h10', 2),
  pack(/卫生巾|护垫|卫生棉/, 'bag', 'M32 43C13 30 29 27 32 34 35 27 51 30 32 43Z', 3),
  pack(/棉签/, 'jar', 'M26 42l12-12m-12 0 12 12m-13-12h2m10 0h2', 2),
  pack(/面膜|化妆棉/, 'box', 'M26 30h12v8l-6 5-6-5Zm3 5h1m4 0h1', 3),
  pack(/面霜|乳霜|眼霜/, 'jar', 'M26 41q-2-6 6-11 8 5 6 11Zm6-10v10', 3),
  pack(/维生素|钙片|鱼油/, 'jar', 'M26 30l6 12 6-12', 1),
  pack(/感冒药|退烧药|止痛药|布洛芬/, 'box', 'M32 29v14m-7-7h14', 2),
  art(/矿泉水|饮用水|纯净水/, blue, navy, '<path d="M25 8h14v11l6 9v26H19V28l6-9Z"/><path d="M19 29h26v15H19Z" fill="#ace1ef"/><path d="M25 15h14m-8 19-4 5"/>'),
  art(/电池/, mint, green, '<path d="M12 15h16v38H12Zm24 0h16v38H36Z" fill="#8ddabe"/><path d="M16 15V9h8v6m16 0V9h8v6M12 31h16m8 0h16M17 23h6m-3-3v6m21-3h6"/>'),
  art(/香皂|肥皂|洗衣皂/, peach, terra, '<rect x="9" y="25" width="46" height="26" rx="12" fill="#ffcd9c"/><ellipse cx="32" cy="36" rx="12" ry="6"/><circle cx="37" cy="14" r="6"/><circle cx="50" cy="19" r="3"/>'),
  art(/毛巾|浴巾|抹布/, blue, navy, '<rect x="9" y="15" width="46" height="35" rx="6" fill="#abdaef"/><path d="M10 28h44M19 15v13m6-13v13M39 36h16v14H39Z"/>'),
  art(/海绵|百洁布/, mint, green, '<rect x="9" y="19" width="46" height="30" rx="9" fill="#83cca4"/><rect x="9" y="14" width="46" height="25" rx="9" fill="#ffdc94"/><path d="M20 24h2m7 7h2m10-9h2"/>'),
  art(/苹果(?!醋|汁|酱)/, '#ffe6dd', '#b95843', '<path d="M32 22C-4 7 9 63 32 53 55 63 68 7 32 22Z" fill="#ff9984"/><path d="M32 22Q11 5 32 10Zm0 0 8-13M21 30l-2 6"/>'),
  art(/香蕉/, peach, terra, '<path d="M42 10h8Q63 64 10 51l-2-6q39-2 34-35Z" fill="#ffdd74"/><path d="M18 49q22 0 27-22"/>'),
  art(/胡萝卜|红萝卜/, peach, terra, '<path d="M12 54Q28-2 45 20T12 54Z" fill="#ffa464"/><path d="M43 19l1-12m1 14 10-10m-7 13 10-2M25 29l6 5m-11 4 5 4"/>'),
  art(/湿巾|湿纸/, mint, green, `<rect x="7" y="23" width="50" height="26" rx="8" fill="#a1ddc8"/>
    <rect x="20" y="28" width="24" height="16" rx="7"/><path d="M28 36h8"/>`),
  art(/抽纸|面巾纸|纸巾|餐巾纸/, peach, terra, `<rect x="7" y="27" width="50" height="25" rx="5" fill="#ffcc8e"/>
    <path d="M22 28l-5-13q10-8 17 0l12-5-5 18Z"/><path d="M17 29h30"/><circle cx="32" cy="40" r="5"/>`),
  art(/卫生纸|厕纸|卷纸|卷筒纸|手纸|厨房纸/, blue, navy, `
    <path d="M12 19v24c0 15 38 15 38 0V19Z"/><path d="M31 27v28l7-3 6 3 6-3 6 2-6-35Z"/>
    <ellipse cx="31" cy="19" rx="19" ry="10"/><ellipse cx="31" cy="19" rx="7" ry="3.6" fill="#93bad9"/>
    <path d="M35 41h2m5 0h2m5 0h1" stroke-width="2"/>`),
  art(/垃圾袋/, mint, green, '<path d="M27 21L19 9l12 4 12-4-7 12C61 49 53 55 32 55S3 49 27 21Z" fill="#92ccaf"/><path d="M23 21h17M19 40l5-8"/>'),
  art(/洗衣液|柔顺剂/, blue, navy, `<rect x="17" y="8" width="17" height="10" rx="2" fill="#94c5ef"/>
    <path d="M17 18Q8 35 10 50q0 5 7 5h29q8 0 7-8L48 26q-2-8-14-8Z"/>
    <path d="M35 26q8-3 9 9h-6Z" fill="#9bcce4"/><circle cx="25" cy="39" r="9" fill="#9ad8d1"/>`),
  art(/洗洁精|洗手液|洗发|沐浴|护发/, mint, green, bottle(true)),
  art(/消毒液|漂白水|酒精/, blue, navy, bottle(false)),
  art(/牛奶|鲜奶|酸奶|豆奶/, blue, navy, `<path d="M14 24l9-10h20l7 10v31H14Z"/><path d="M23 14V8h20v6M14 24h36M38 24v31"/>
    <path d="M15 45q5-6 11 0t11 0v9H15Z" fill="#94c5eb" stroke="none"/><circle cx="26" cy="35" r="4" fill="#f8c866"/>`),
  art(/鸡蛋|鸭蛋|鹌鹑蛋/, peach, terra, '<path d="M9 40C9 27 19 12 25 12s16 15 16 28a16 16 0 1 1-32 0Z" fill="#ffc67e"/><ellipse cx="41" cy="39" rx="13" ry="16"/>'),
  art(/面包|吐司/, peach, terra, '<path d="M14 31C-4 9 36 3 48 14Q61 22 49 31v22H14Z" fill="#edac5c"/><rect x="20" y="21" width="23" height="26" rx="6"/>'),
  art(/大米|香米|粳米/, mint, green, '<path d="M16 10h32l-3 7q13 26 5 37H14Q6 44 19 17Z"/><path d="M18 17h28M28 30l7 13m-7-7-5-1m11 2 3-7m-6-5 2 2"/>'),
  art(/牙膏|药膏/, mint, green, '<path d="M16 9h32l-8 37H24Z"/><path d="M25 46h14v9H25ZM19 16h26M23 31l19-7" fill="#85d2b3"/>'),
  art(/牙刷/, blue, navy, '<rect x="26" y="8" width="8" height="47" rx="4" fill="#81c8d7"/><path d="M34 10h10v15H34ZM35 15h9m-9 5h9"/>'),
  art(/食用油|花生油|橄榄油|酱油|调料/, peach, terra, '<path d="M24 8h16v10H24Z"/><path d="M26 18v6l-9 8v22h30V32l-9-8v-6Z" fill="#ffd078"/><path d="M18 36h28v11H18Z"/>'),
  art(/保鲜膜|锡纸/, blue, navy, '<path d="M8 29L47 9l9 17-38 21Z" fill="#bddff5"/><ellipse cx="13" cy="38" rx="7" ry="10"/><path d="M19 46l36-20v16L24 56Z"/>'),
  art(/口罩/, blue, navy, '<rect x="4" y="23" width="56" height="19" rx="8"/><path d="M13 17h38v25Q32 55 13 42Z" fill="#b1ddf7"/><path d="M21 27h22M21 35h22"/>'),
  art(/创可贴|药箱|药盒|急救/, '#fce7e5', '#bf5a48', '<rect x="22" y="10" width="20" height="15" rx="4"/><rect x="7" y="18" width="50" height="35" rx="7"/><path d="M32 27v17m-8-9h16" stroke-width="6"/>')
]

export function itemArt(name: string) {
  return products.find(entry => entry.pattern.test(name))
}
