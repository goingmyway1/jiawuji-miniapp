import { request } from '@/utils/request'
import type { UserInfo } from '@/types/family'

export interface LoginResult {
  token: string
  user: UserInfo
}

export interface ProfileResult {
  id: number
  nickname: string
}

export function login(code: string): Promise<LoginResult> {
  return request<LoginResult>('/auth/login', {
    method: 'POST',
    data: { code },
    auth: false
  })
}

/** 当前用户昵称 */
export function getProfile(): Promise<ProfileResult> {
  return request<ProfileResult>('/auth/profile')
}

/** 修改昵称，家庭成员列表同步显示 */
export function updateProfile(nickname: string): Promise<ProfileResult> {
  return request<ProfileResult>('/auth/profile', { method: 'PUT', data: { nickname } })
}

/** 注销账号并删除/匿名化个人信息 */
export function deleteAccount(): Promise<void> {
  return request<void>('/auth/account', { method: 'DELETE' })
}
