import { request } from '@/utils/request'
import type { FamilyCreatePayload, FamilyInfo, FamilyJoinPayload, FamilyMember } from '@/types/family'

export function getCurrentFamily(): Promise<FamilyInfo> {
  return request<FamilyInfo>('/families/current')
}

export function createFamily(payload: FamilyCreatePayload): Promise<FamilyInfo> {
  return request<FamilyInfo>('/families', { method: 'POST', data: payload })
}

export function joinFamily(payload: FamilyJoinPayload): Promise<FamilyInfo> {
  return request<FamilyInfo>('/families/join', { method: 'POST', data: payload })
}

export function getMembers(): Promise<FamilyMember[]> {
  return request<FamilyMember[]>('/families/members')
}

export function refreshInviteCode(): Promise<FamilyInfo> {
  return request<FamilyInfo>('/families/invite-code/refresh', { method: 'POST' })
}

export function updateFamily(payload: { name: string; iconKey: string }): Promise<FamilyInfo> {
  return request<FamilyInfo>('/families/current', { method: 'PUT', data: payload })
}

export function setMemberRole(userId: number, role: 'ADMIN' | 'MEMBER'): Promise<void> {
  return request<void>(`/families/members/${userId}/role`, { method: 'PUT', data: { role } })
}

export function removeMember(userId: number): Promise<void> {
  return request<void>(`/families/members/${userId}`, { method: 'DELETE' })
}

export function leaveFamily(): Promise<void> {
  return request<void>('/families/leave', { method: 'POST' })
}

export function transferOwner(userId: number): Promise<void> {
  return request<void>('/families/transfer', { method: 'POST', data: { userId } })
}

export function dissolveFamily(): Promise<void> {
  return request<void>('/families/current', { method: 'DELETE' })
}
