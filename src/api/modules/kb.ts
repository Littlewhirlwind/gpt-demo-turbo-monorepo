import { useDelete, useGet, usePost, usePut } from '../request'
/**
 * 获取知识库
 */
export function getKbData(params: { name: string; limit: number; skip: number }) {
  return useGet('/api/v1/kb/list', params)
}

/**
 * 获取历史对话列表
 */
export function getChatList(params: { page: number; size: number }) {
  return useGet('/api/v1/query/conversation/list', params)
}

/**
 * 修改历史对话标题
 * @param conversation_id 对话 conversation_id
 * @param title 旧标题
 * @param new_title 新标题
 */
export function updateHistoryChatTitle(params: { conversation_id: string; title: string }) {
  return usePut(`/api/v1/query/conversation/title/${params.conversation_id}?title=${params.title}`)
}

/**
 * 删除对话标题
 */
export function delHistoryChat(conversation_id: string) {
  return useDelete(`/api/v1/query/conversation/${conversation_id}`)
}

/**
 * 获取对话记录
 *  @param 对话conversation_id
 */
export function getHistoryChat(conversation_id: string) {
  return useGet(`/api/v1/query/conversation/detail/${conversation_id}`)
}
