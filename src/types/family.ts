export interface UserInfo {
  id: number
  nickname: string
  avatar: string
}

export type FamilyRole = 'OWNER' | 'ADMIN' | 'MEMBER'

export interface FamilyInfo {
  id: number
  name: string
  iconKey: string
  inviteCode: string
  inviteCodeExpireAt: string | null
  role: FamilyRole
  memberCount: number
  ownerId: number
}

export interface FamilyMember {
  userId: number
  nickname: string
  avatar: string
  role: FamilyRole
  joinedAt: string
  self: boolean
}

export interface FamilyCreatePayload {
  name: string
  iconKey: string
}

export interface FamilyJoinPayload {
  inviteCode: string
}
