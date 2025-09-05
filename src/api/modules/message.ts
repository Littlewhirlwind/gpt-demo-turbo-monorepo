import { useGet, usePost } from '../request'

/**
 * 获取消息列表
 * @param params 查询参数
 * @param params.page 页码
 * @param params.size 每页数量
 * @returns 消息列表
 */
export function getMessageList(params?: { page?: number; size?: number }) {
  return useGet('/messages/list', params)
}

/**
 * 所有消息已读
 */
export function allMessageRead() {
  return usePost('/messages/read_all')
}

/**
 * 单条信息已读
 */
export const singleMessageRead = (id: number) => usePost(`/messages/read?message_id=${id}`)
