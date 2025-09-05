import type { SearchParamsType } from '@/types/business'
import { useDelete, useGet, usePost, usePut } from '../request'

/**
 * 获取对话列表
 * @params params
 * @params params.skip: 分页起始位置
 * @params params.limit: 每页数量
 */
export function getConversationListApi(params: { skip: number; limit: number }) {
  return useGet('/api/v1/chat/conversations', params)
}
/**
 * 创建对话
 * @params params
 * @params params.title: 对话标题
 */

export function createConversationApi(params: { title: string }) {
  return usePost('/api/v1/chat/conversations', params)
}

/**
 * 发送消息
 * @params params
 * @params chat_id 对话id
 * @params params.content: 消息内容
 * @params params.document_id: 关联的文档ID
 * @params params.file_path: 上传文件的路径
 * @params params.use_web: 是否使用网络搜索，0-不使用，1-使用，默认 0
 * @params params.system_prompt: 系统提示词，用于设置AI回复的角色和风格
 */
export function sendMessageApi(params: SearchParamsType) {
  return usePost(`/api/v1/chat/messages/send`, params)
}

/**
 * 获取对话详情
 * @params params
 * @params params.chat_id: 对话id
 */
export function getChatDetailApi(params: { chat_id: string }) {
  return usePost(`/api/v1/chat/conversations/detail`, params)
}

/**
 * 更新对话标题
 * @params params
 * @params params.chat_id: 对话id
 * @params params.title: 标题
 */
export function updateConversationTitleApi(params: { chat_id: string; title: string }) {
  return usePut(`/api/v1/chat/conversations/update`, params)
}

/**
 * 删除对话
 * @params params
 * @params params.chat_id: 对话id
 */
export function deleteConversationApi(params: { chat_id: string }) {
  return usePost(`/api/v1/chat/conversations/delete`, params)
}

/**
 * 编辑消息
 * @params params
 * @params params.message_id: 消息id
 * @params params.content: 消息内容
 */
export function editMessageApi(params: { message_id: string; content: string }) {
  return usePut(`/api/v1/chat/messages/edit`, params)
}

/**
 * 重新生成回答
 * @params params
 * @params params.message_id: 消息id
 */
export function regenerateAnswerApi(params: { message_id: string }) {
  return usePost(`/api/v1/chat/messages/regenerate`, params)
}

/**
 * 添加消息反馈
 * @params params
 * @params params.message_id: 消息ID
 * @params params.feedback_type: 反馈类型：like-点赞，dislike-差评，regenerate-重新生成
 */
export function addMessageFeedbackApi(params: {
  message_id: string | number
  feedback_type: string
}) {
  return usePost(`/api/v1/chat/messages/feedback`, params)
}

/**
 * 获取task_id
 * /api/v1/generate_answer
 * @params params
 * @params params.task_id: 任务ID
 * @params params.query: 查询内容
 * @params params.enable_search: 是否启用搜索
 * @params params.file_ids: 文件ID列表
 * @params params.batch_id: 批次ID
 * @params params.conversation_id: 对话ID
 * @params params.history: 历史消息列表
 */
export interface GenerateAnswerParams {
  task_id?: string
  query: string
  enable_search?: boolean
  file_ids?: string[]
  batch_id?: string // 批次ID
  conversation_id?: string // 对话ID
  history?: {
    role: string
    content: string
  }[]
}
export function generateAnswerApi(params: GenerateAnswerParams) {
  return usePost(`/api/v1/shenneng/generate_answer`, params)
}

/**
 * 调用状态
 * task_id
 */

export function getTaskStatusApi(task_id: string) {
  return useGet(`/api/v1/shenneng/status/${task_id}`)
}

/**
 * 获取对话记录
 *  @param 对话conversation_id
 */
export function getHistoryChat(conversation_id: string) {
  return useGet(`/api/v1/shenneng/conversations/${conversation_id}/messages`)
}

/**
 * 获取历史对话标题
 */
export function getHistoryChatList() {
  return useGet('/api/v1/shenneng/conversations')
}

/**
 * 修改历史对话标题
 * @param conversation_id 对话 conversation_id
 * @param title 旧标题
 * @param new_title 新标题
 */
export function updateHistoryChatTitle(params: {
  conversation_id: string
  title: string
  new_title: string
}) {
  return usePut(
    `/api/v1/shenneng/conversations/${params.conversation_id}?title=${params.title}&new_title=${params.new_title}`,
  )
}

/**
 * 删除对话标题
 */
export function delHistoryChat(conversation_id: string) {
  return useDelete(`/api/v1/shenneng/conversations/${conversation_id}`)
}

//获取历史对话
export function getHistoryChatData(keyword: string) {
  return useGet(`/api/v1/shenneng/all_messages?keyword=${keyword}`)
}
