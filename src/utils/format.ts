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
  state: 'none' | 'soon' | 'expired'
  text: string
}

export function expiryInfo(value: string | null | undefined): ExpiryInfo {
  const days = daysUntil(value)
  if (days === null) {
    return { state: 'none', text: '' }
  }
  if (days < 0) {
    return { state: 'expired', text: '已过期' }
  }
  if (days === 0) {
    return { state: 'soon', text: '今天到期' }
  }
  if (days <= 30) {
    return { state: 'soon', text: `${days}天后到期` }
  }
  return { state: 'none', text: '' }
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
