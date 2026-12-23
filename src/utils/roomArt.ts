import type { LocationType } from '@/types/location'
import { toSvgDataUri } from './svgIcons'

function scene(pattern: RegExp, background: string, color: string, drawing: string) {
  const uri = toSvgDataUri(`<g fill="${color}">
    <ellipse cx="70" cy="75" rx="58" ry="5" opacity=".17"/>${drawing}</g>`, '0 0 140 86')
  return { pattern, background, uri }
}

const rooms = [
  scene(/厨房|餐厅|餐厨/, '#f7e7cc', '#ca7448', `
    <rect x="26" y="42" width="89" height="32" rx="4"/>
    <rect x="21" y="39" width="99" height="6" fill="#895039"/>
    <path d="M66 46v26M41 51h10M81 51h10" stroke="white" stroke-width="3"/>
    <rect x="37" y="22" width="32" height="17" rx="7" fill="#faf4dc"/>
    <path d="M34 22h38M50 18h6" stroke="#895039" stroke-width="4"/>
    <rect x="88" y="9" width="19" height="30" rx="7" fill="#dfa154"/>`),
  scene(/客厅|起居室/, '#e1efdf', '#588c71', `
    <rect x="28" y="24" width="84" height="37" rx="12"/>
    <rect x="35" y="31" width="23" height="23" rx="5" transform="rotate(12 47 43)" fill="#ffda94"/>
    <rect x="19" y="45" width="102" height="26" rx="10"/>
    <rect x="32" y="46" width="76" height="16" rx="6" fill="#91b99b"/>
    <path d="M31 71v5M109 71v5" stroke="#71503b" stroke-width="5"/>`),
  scene(/卧室|主卧|次卧|儿童房|客房/, '#eee6f6', '#9584b4', `
    <rect x="24" y="21" width="92" height="47" rx="10"/>
    <rect x="31" y="28" width="37" height="17" rx="6" fill="white"/>
    <rect x="72" y="28" width="37" height="17" rx="6" fill="white"/>
    <rect x="17" y="42" width="106" height="30" rx="8" fill="#b6a6d0"/>
    <path d="M22 51h96" stroke="#e1d4ec" stroke-width="6"/>`),
  scene(/卫生间|浴室|洗手间|卫浴/, '#e0edf5', '#6498b6', `
    <path d="M22 42h96l-7 19q-3 11-16 11H45q-13 0-16-11Z"/>
    <path d="M32 42V20q0-15 16-7l4 6" stroke="#537788" stroke-width="5" fill="none"/>
    <g fill="white">
    <circle cx="60" cy="36" r="9"/>
    <circle cx="77" cy="33" r="14"/>
    <circle cx="96" cy="37" r="8"/>
    <circle cx="99" cy="15" r="5"/>
    <rect x="18" y="38" width="104" height="8" rx="4"/>
    </g>`),
  scene(/阳台|洗衣房/, '#dcf1ed', '#599b93', `
    <rect x="27" y="10" width="53" height="64" rx="6"/>
    <circle cx="54" cy="47" r="19" fill="#fff"/>
    <circle cx="54" cy="47" r="14" fill="#abd8df"/>
    <path d="M40 46q7-6 14 0t14 0a14 14 0 0 1-28 0" fill="#699cae"/>
    <path d="M35 19h12m19 0h5" stroke="white" stroke-width="4"/>
    <path d="M103 60Q76 19 99 37Q117 8 115 31Q131 25 103 60" fill="#6f995b"/>
    <path d="M89 52h29l-4 22H93Z" fill="#d58756"/>`),
  scene(/书房|工作室/, '#f9eadc', '#ac7352', `
    <path d="M28 74V44h84v30M18 44h104" fill="none" stroke="#936243" stroke-width="7"/>
    <rect x="35" y="21" width="9" height="19" fill="#639783"/>
    <rect x="44" y="15" width="11" height="25" fill="#cc794c"/>
    <path d="M64 40V18" stroke="#efa949" stroke-width="9" transform="rotate(-18 64 40)"/>
    <path d="M85 39h22M96 39V16" stroke="#706554" stroke-width="4"/>
    <path d="M77 24L86 6h20l9 18Z" fill="#eeaa45"/>`),
  scene(/储物|杂物|收纳|仓库|玄关/, '#f2e6d8', '#c18a58', `
    <rect x="23" y="39" width="94" height="34" rx="6"/>
    <rect x="19" y="34" width="102" height="10" rx="4" fill="#925831"/>
    <rect x="34" y="9" width="43" height="25" rx="4" fill="#839e7b"/>
    <path d="M50 19h11M61 56h18" stroke="#fff8eb" stroke-width="6" stroke-linecap="round"/>`)
]

const containers = {
  FRIDGE: scene(/冰箱|冷柜/, '#e2eff5', '#75a5be', `
    <rect x="43" y="4" width="54" height="71" rx="8"/>
    <path d="M43 32h54M53 15v10m0 15v16" stroke="white" stroke-width="4"/>
    <rect x="73" y="13" width="14" height="10" rx="2" fill="#ffde98"/>`),
  CABINET: scene(/柜/, '#f5e7d5', '#c38a57', `
    <rect x="28" y="9" width="84" height="64" rx="5"/>
    <path d="M70 12v58" stroke="#975b39" stroke-width="3"/>
    <path d="M60 33v13m20 0V33" stroke="white" stroke-width="4" stroke-linecap="round"/>
    <rect x="24" y="6" width="92" height="7" rx="3" fill="#97603e"/>`),
  DRAWER: scene(/抽屉/, '#f6e6da', '#b37650', `
    <rect x="26" y="13" width="88" height="60" rx="6"/>
    <path d="M32 30h76M32 56h76" stroke="#e6ae7d" stroke-width="21"/>
    <path d="M61 28h18M61 54h18" stroke="white" stroke-width="4" stroke-linecap="round"/>`),
  BOX: scene(/箱|盒/, '#e3efdf', '#71a086', `
    <rect x="24" y="28" width="92" height="45" rx="7"/>
    <rect x="19" y="20" width="102" height="13" rx="5" fill="#41765e"/>
    <rect x="52" y="42" width="36" height="18" rx="4" fill="#fff8e5"/>
    <path d="M60 51h20" stroke="#90b093" stroke-width="3"/>`)
}

export function roomArt(name: string, type: LocationType) {
  // 顶层位置常用房间名，即使建成柜子也保留场景，真实类型由标签显示。
  const room = rooms.find(entry => entry.pattern.test(name))
  if (room && !/柜|抽屉|箱|盒/.test(name)) return room
  if (type in containers) return containers[type as keyof typeof containers]
  return Object.values(containers).find(entry => entry.pattern.test(name)) || room
}
