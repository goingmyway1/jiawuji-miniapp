import dayjs from 'dayjs'
import { isCountUnit } from './constants'

export function trimNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return '0'
  }
  const fixed = Number(value).toFixed(3).replace(/\.?0+$/, '')
  return fixed === '' || fixed === '-' ? '0' : fixed
}

export function quantityText(value: number | null | undefined, unit: string): string {
  return `${trimNumber(value)}${unit || ''}`
}

export function formatMoney(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return ''
  }
  return Number(value).toFixed(2)
}

export function formatDate(value: string | null | undefined): string {
  return value ? dayjs(value).format('YYYY-MM-DD') : ''
}

export function formatDateTime(value: string | null | undefined): string {
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm') : ''
}

export function formatRelative(value: string | null | undefined): string {
  if (!value) {
    return ''
  }
  const target = dayjs(value)
  if (!target.isValid()) {
    return ''
  }
  const now = dayjs()
  if (target.isSame(now, 'day')) {
    return `今天 ${target.format('HH:mm')}`
  }
  if (target.isSame(now.subtract(1, 'day'), 'day')) {
    return `昨天 ${target.format('HH:mm')}`
  }
  if (target.isSame(now, 'year')) {
    return target.format('MM-DD')
  }
  return target.format('YYYY-MM-DD')
}

export function daysUntil(value: string | null | undefined): number | null {
  if (!value) {
    return null
  }
  const target = dayjs(value).startOf('day')
  if (!target.isValid()) {
    return null
  }
  return target.diff(dayjs().startOf('day'), 'day')
}

export interface ExpiryInfo {
  state: 'none' | 'soon' | 'expired' | 'opened'
  text: string
  days: number | null
}

/** 计算最终生效到期日：min(到期日, 开封日 + 开封有效天数) */
export function computeEffectiveExpiryDate(
  expiryDate?: string | null,
  openedDate?: string | null,
  openedShelfDays?: number | null
): { effectiveDate: string | null; byPao: boolean } {
  const paoDate =
    openedDate && openedShelfDays && openedShelfDays > 0
      ? dayjs(openedDate).add(openedShelfDays, 'day').format('YYYY-MM-DD')
      : null
  if (expiryDate && paoDate) {
    const paoEarlier = dayjs(paoDate).isBefore(dayjs(expiryDate), 'day')
    return {
      effectiveDate: paoEarlier ? paoDate : expiryDate,
      byPao: paoEarlier
    }
  }
  if (paoDate) {
    return { effectiveDate: paoDate, byPao: true }
  }
  return { effectiveDate: expiryDate || null, byPao: false }
}

export function expiryInfo(
  value: string | null | undefined,
  openedDate?: string | null,
  openedShelfDays?: number | null
): ExpiryInfo {
  const { effectiveDate, byPao } = computeEffectiveExpiryDate(value, openedDate, openedShelfDays)
  const days = daysUntil(effectiveDate)
  const prefix = openedDate ? '已开封 · ' : ''
  if (days === null) {
    if (openedDate) {
      return { state: 'opened', text: '已开封', days: null }
    }
    return { state: 'none', text: '', days: null }
  }
  if (days < 0) {
    return { state: 'expired', text: byPao ? '开封已超期' : '已过期', days }
  }
  if (days === 0) {
    return { state: 'soon', text: `${prefix}今天到期`, days: 0 }
  }
  if (days <= 30) {
    return { state: byPao ? 'opened' : 'soon', text: `${prefix}剩${days}天`, days }
  }
  if (openedDate && byPao) {
    return { state: 'opened', text: `已开封 · 剩${days}天`, days }
  }
  return { state: 'none', text: '', days }
}

export interface ReplaceCycleInfo {
  active: boolean
  nextDate: string
  daysLeft: number
  ratio: number
  overdue: boolean
  dueSoon: boolean
  text: string
}

export function replaceCycleInfo(
  enableReplaceAlert?: boolean,
  lastReplacedDate?: string | null,
  replaceCycleDays?: number | null
): ReplaceCycleInfo {
  if (!enableReplaceAlert || !lastReplacedDate || !replaceCycleDays || replaceCycleDays <= 0) {
    return {
      active: false,
      nextDate: '',
      daysLeft: 0,
      ratio: 0,
      overdue: false,
      dueSoon: false,
      text: ''
    }
  }
  const nextDate = dayjs(lastReplacedDate).add(replaceCycleDays, 'day').format('YYYY-MM-DD')
  const daysLeft = daysUntil(nextDate) ?? 0
  const elapsed = Math.max(0, replaceCycleDays - daysLeft)
  const ratio = Math.min(100, Math.max(4, Math.round((elapsed / replaceCycleDays) * 100)))
  const overdue = daysLeft < 0
  const dueSoon = daysLeft >= 0 && daysLeft <= 5
  const text = overdue
    ? `已超换新期 ${Math.abs(daysLeft)} 天`
    : daysLeft === 0
      ? '今天建议换新'
      : `距下次换新剩 ${daysLeft} 天`
  return {
    active: true,
    nextDate,
    daysLeft,
    ratio,
    overdue,
    dueSoon,
    text
  }
}

/** 计数单位取整，重量单位最多 3 位小数 */
export function normalizeQuantity(value: number, unit: string): number {
  if (isCountUnit(unit)) {
    return Math.round(value)
  }
  return Number(value.toFixed(3))
}

export function todayString(): string {
  return dayjs().format('YYYY-MM-DD')
}

export function addDays(value: string, days: number): string {
  return dayjs(value).add(days, 'day').format('YYYY-MM-DD')
}
