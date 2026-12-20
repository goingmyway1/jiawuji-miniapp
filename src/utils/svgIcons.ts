import type { LocationType } from '@/types/location'

export interface DualToneIconMeta {
  uri: string
  bg: string
  stroke: string
}

export function toSvgDataUri(svgBody: string, viewBox = '0 0 24 24'): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="none">${svgBody}</svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/** 12 类物品分类双色微插画 SVG 图标（微信小程序 Data URI 方案） */
const RAW_CATEGORY_ICONS: Record<string, { bg: string; stroke: string; body: string }> = {
  food: {
    bg: '#FAECE5',
    stroke: '#C8663E',
    body: `
      <path d="M5 10.5C5 7.46 7.69 5 11 5h2c3.31 0 6 2.46 6 5.5 0 1.32-.54 2.52-1.45 3.45L17 19H7l-.55-5.05A5.04 5.04 0 0 1 5 10.5Z" fill="#C8663E" fill-opacity="0.18" stroke="#C8663E" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M9.5 11.5v3M14.5 11.5v3" stroke="#C8663E" stroke-width="1.8" stroke-linecap="round"/>
    `
  },
  kitchen: {
    bg: '#F9EFE6',
    stroke: '#B86B35',
    body: `
      <rect x="5" y="10" width="14" height="9" rx="3" fill="#B86B35" fill-opacity="0.18" stroke="#B86B35" stroke-width="1.8"/>
      <path d="M3 12h2M19 12h2M4.5 10h15M10 7.5h4" stroke="#B86B35" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M9 5c0-.8.6-1.4.6-2M15 5c0-.8.6-1.4.6-2" stroke="#B86B35" stroke-width="1.6" stroke-linecap="round"/>
    `
  },
  cleaning: {
    bg: '#EBF3F7',
    stroke: '#3B7A9E',
    body: `
      <path d="M8 11.5c0-1.4.9-2.5 2.2-2.9L11 6h3l.6 2.5c1.4.4 2.4 1.6 2.4 3V18a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-6.5Z" fill="#3B7A9E" fill-opacity="0.18" stroke="#3B7A9E" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M9 6h6.5L17 7.5M6 5l.8 1.2M4.5 8h1.4" stroke="#3B7A9E" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },
  hygiene: {
    bg: '#E7F3EE',
    stroke: '#4A8B71',
    body: `
      <rect x="7" y="9.5" width="10" height="10.5" rx="3" fill="#4A8B71" fill-opacity="0.18" stroke="#4A8B71" stroke-width="1.8"/>
      <path d="M10 9.5V7h4v2.5M12 7V4.5h3.5l1 1.2" stroke="#4A8B71" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="12" cy="14.8" r="1.6" fill="#4A8B71" fill-opacity="0.35"/>
    `
  },
  daily: {
    bg: '#E7F2EC',
    stroke: '#2F7D57',
    body: `
      <rect x="4" y="11" width="16" height="8.5" rx="2.6" fill="#2F7D57" fill-opacity="0.18" stroke="#2F7D57" stroke-width="1.8"/>
      <path d="M8.5 11l1.2-5.2c.2-.8 1-1.3 1.8-1.1l2.8.7c.7.2 1.2.9 1.1 1.6L15 11" fill="#2F7D57" fill-opacity="0.12" stroke="#2F7D57" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M8 15h8" stroke="#2F7D57" stroke-width="1.8" stroke-linecap="round"/>
    `
  },
  medicine: {
    bg: '#FBEAE9',
    stroke: '#D15B56',
    body: `
      <rect x="4" y="8" width="16" height="11.5" rx="3" fill="#D15B56" fill-opacity="0.16" stroke="#D15B56" stroke-width="1.8"/>
      <path d="M9 8V6.2A1.7 1.7 0 0 1 10.7 4.5h2.6A1.7 1.7 0 0 1 15 6.2V8" stroke="#D15B56" stroke-width="1.8"/>
      <path d="M12 11.5v4.5M9.75 13.75h4.5" stroke="#D15B56" stroke-width="2" stroke-linecap="round"/>
    `
  },
  pet: {
    bg: '#FCF1E3',
    stroke: '#C47D38',
    body: `
      <ellipse cx="12" cy="15.5" rx="4.2" ry="3.3" fill="#C47D38" fill-opacity="0.22" stroke="#C47D38" stroke-width="1.8"/>
      <circle cx="6.5" cy="10.5" r="1.7" fill="#C47D38" fill-opacity="0.25" stroke="#C47D38" stroke-width="1.6"/>
      <circle cx="10" cy="7.5" r="1.7" fill="#C47D38" fill-opacity="0.25" stroke="#C47D38" stroke-width="1.6"/>
      <circle cx="14" cy="7.5" r="1.7" fill="#C47D38" fill-opacity="0.25" stroke="#C47D38" stroke-width="1.6"/>
      <circle cx="17.5" cy="10.5" r="1.7" fill="#C47D38" fill-opacity="0.25" stroke="#C47D38" stroke-width="1.6"/>
    `
  },
  baby: {
    bg: '#FCEEF1',
    stroke: '#D47A89',
    body: `
      <rect x="7.5" y="9" width="9" height="11" rx="3" fill="#D47A89" fill-opacity="0.18" stroke="#D47A89" stroke-width="1.8"/>
      <path d="M9.5 9V7.2h5V9M10.8 7.2l.5-2.2a.8.8 0 0 1 1.4 0l.5 2.2" stroke="#D47A89" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M10 13h2.5M10 16h2" stroke="#D47A89" stroke-width="1.7" stroke-linecap="round"/>
    `
  },
  tools: {
    bg: '#EEF0F2',
    stroke: '#636E7A',
    body: `
      <path d="M14.7 6.3a3.8 3.8 0 0 0-5.1 4.9l-4.3 4.3a1.7 1.7 0 0 0 2.4 2.4l4.3-4.3a3.8 3.8 0 0 0 4.9-5.1l-2.1 2.1-2.2-2.2 2.1-2.1Z" fill="#636E7A" fill-opacity="0.18" stroke="#636E7A" stroke-width="1.8" stroke-linejoin="round"/>
    `
  },
  electronics: {
    bg: '#EBF1F7',
    stroke: '#4A78A8',
    body: `
      <path d="M8 9h8v3.5a4 4 0 0 1-4 4 4 4 0 0 1-4-4V9Z" fill="#4A78A8" fill-opacity="0.18" stroke="#4A78A8" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M9.8 5v4M14.2 5v4M12 16.5V20" stroke="#4A78A8" stroke-width="1.8" stroke-linecap="round"/>
    `
  },
  clothing: {
    bg: '#F1EDF7',
    stroke: '#7D669E',
    body: `
      <path d="M12 7.5c0-1.2.9-2.1 2-2.1.9 0 1.7.6 1.9 1.5" stroke="#7D669E" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M12 8.2 4.2 14.4c-.9.7-.4 2.1.8 2.1h14c1.2 0 1.7-1.4.8-2.1L12 8.2Z" fill="#7D669E" fill-opacity="0.18" stroke="#7D669E" stroke-width="1.8" stroke-linejoin="round"/>
    `
  },
  other: {
    bg: '#F2ECE4',
    stroke: '#7A7267',
    body: `
      <rect x="4.5" y="4.5" width="6.5" height="6.5" rx="2" fill="#7A7267" fill-opacity="0.2" stroke="#7A7267" stroke-width="1.7"/>
      <rect x="13" y="4.5" width="6.5" height="6.5" rx="2" stroke="#7A7267" stroke-width="1.7"/>
      <rect x="4.5" y="13" width="6.5" height="6.5" rx="2" stroke="#7A7267" stroke-width="1.7"/>
      <rect x="13" y="13" width="6.5" height="6.5" rx="2" fill="#7A7267" fill-opacity="0.2" stroke="#7A7267" stroke-width="1.7"/>
    `
  }
}

/** 兼容旧调用方传 legacy uni-icons 名 */
const LEGACY_ICON_TO_KEY: Record<string, string> = {
  'shop-filled': 'food',
  'flag-filled': 'kitchen',
  loop: 'cleaning',
  'hand-up-filled': 'hygiene',
  'cart-filled': 'daily',
  'medal-filled': 'medicine',
  'heart-filled': 'pet',
  'star-filled': 'baby',
  'gear-filled': 'tools',
  'phone-filled': 'electronics',
  'person-filled': 'clothing',
  'more-filled': 'other'
}

const CATEGORY_CACHE: Record<string, DualToneIconMeta> = {}

export function getCategoryIconMeta(iconKeyOrLegacy?: string): DualToneIconMeta {
  const key =
    (iconKeyOrLegacy && RAW_CATEGORY_ICONS[iconKeyOrLegacy]
      ? iconKeyOrLegacy
      : iconKeyOrLegacy && LEGACY_ICON_TO_KEY[iconKeyOrLegacy]) || 'other'
  if (!CATEGORY_CACHE[key]) {
    const raw = RAW_CATEGORY_ICONS[key] || RAW_CATEGORY_ICONS.other
    CATEGORY_CACHE[key] = {
      uri: toSvgDataUri(raw.body),
      bg: raw.bg,
      stroke: raw.stroke
    }
  }
  return CATEGORY_CACHE[key]
}

/** 7 类位置容器双色微插画 SVG 图标 */
const RAW_LOCATION_ICONS: Record<LocationType, { bg: string; stroke: string; body: string }> = {
  ROOM: {
    bg: '#E7F2EC',
    stroke: '#226042',
    body: `
      <path d="M4 10.8 12 4.5l8 6.3V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.2Z" fill="#2F7D57" fill-opacity="0.16" stroke="#226042" stroke-width="1.8" stroke-linejoin="round"/>
      <rect x="9.8" y="13.5" width="4.4" height="7" rx="1.2" fill="#2F7D57" fill-opacity="0.22" stroke="#226042" stroke-width="1.6"/>
    `
  },
  AREA: {
    bg: '#F4EFE6',
    stroke: '#7A6852',
    body: `
      <rect x="4" y="6" width="16" height="12" rx="3" fill="#7A6852" fill-opacity="0.15" stroke="#7A6852" stroke-width="1.8"/>
      <path d="M4 12h16M11 6v12" stroke="#7A6852" stroke-width="1.6" stroke-dasharray="2 2"/>
    `
  },
  CABINET: {
    bg: '#F9EFE6',
    stroke: '#B86B35',
    body: `
      <rect x="5" y="4.5" width="14" height="15" rx="2.4" fill="#B86B35" fill-opacity="0.16" stroke="#B86B35" stroke-width="1.8"/>
      <path d="M12 4.5v15M9.5 11v2M14.5 11v2" stroke="#B86B35" stroke-width="1.8" stroke-linecap="round"/>
    `
  },
  DRAWER: {
    bg: '#FCF1E3',
    stroke: '#C47D38',
    body: `
      <rect x="4.5" y="5.5" width="15" height="13" rx="2.5" fill="#C47D38" fill-opacity="0.16" stroke="#C47D38" stroke-width="1.8"/>
      <path d="M4.5 12h15M10 8.8h4M10 15.2h4" stroke="#C47D38" stroke-width="1.8" stroke-linecap="round"/>
    `
  },
  BOX: {
    bg: '#FAECE5',
    stroke: '#C8663E',
    body: `
      <rect x="4.5" y="8.5" width="15" height="11" rx="2.4" fill="#C8663E" fill-opacity="0.18" stroke="#C8663E" stroke-width="1.8"/>
      <rect x="3.5" y="5.5" width="17" height="3" rx="1.2" fill="#C8663E" fill-opacity="0.25" stroke="#C8663E" stroke-width="1.7"/>
      <path d="M10 12.5h4" stroke="#C8663E" stroke-width="2" stroke-linecap="round"/>
    `
  },
  FRIDGE: {
    bg: '#EBF1F7',
    stroke: '#4A78A8',
    body: `
      <rect x="6" y="3.8" width="12" height="16.4" rx="2.5" fill="#4A78A8" fill-opacity="0.16" stroke="#4A78A8" stroke-width="1.8"/>
      <path d="M6 10.5h12M9 6.5v2M9 13v3" stroke="#4A78A8" stroke-width="1.8" stroke-linecap="round"/>
    `
  },
  OTHER: {
    bg: '#F2ECE4',
    stroke: '#7A7267',
    body: `
      <path d="M4.5 9.5h15M4.5 16h15M7 9.5v2M17 9.5v2M7 16v2M17 16v2" stroke="#7A7267" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="6.5" y="5.5" width="5" height="4" rx="1" fill="#7A7267" fill-opacity="0.22" stroke="#7A7267" stroke-width="1.6"/>
    `
  }
}

const LOCATION_CACHE: Partial<Record<LocationType, DualToneIconMeta>> = {}

export function getLocationIconMeta(type?: LocationType | string): DualToneIconMeta {
  const key = (type && type in RAW_LOCATION_ICONS ? type : 'OTHER') as LocationType
  if (!LOCATION_CACHE[key]) {
    const raw = RAW_LOCATION_ICONS[key]
    LOCATION_CACHE[key] = {
      uri: toSvgDataUri(raw.body),
      bg: raw.bg,
      stroke: raw.stroke
    }
  }
  return LOCATION_CACHE[key]!
}
