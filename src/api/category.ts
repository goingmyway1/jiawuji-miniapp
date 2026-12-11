import { request } from '@/utils/request'
import type { Category, CategoryPayload } from '@/types/item'

export function listCategories(): Promise<Category[]> {
  return request<Category[]>('/categories')
}

export function createCategory(payload: CategoryPayload): Promise<Category> {
  return request<Category>('/categories', { method: 'POST', data: payload })
}

export function updateCategory(id: number, payload: CategoryPayload): Promise<Category> {
  return request<Category>(`/categories/${id}`, { method: 'PUT', data: payload })
}

export function deleteCategory(id: number): Promise<void> {
  return request<void>(`/categories/${id}`, { method: 'DELETE' })
}
