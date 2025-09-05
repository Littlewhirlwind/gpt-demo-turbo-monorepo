import { useDelete, useGet, usePost, usePut } from '../request'
/**
 * 获取智能体应用列表
 * @params name 按用户名称搜索
 * @params page 1
 * @params size 100
 */
export type agentCategory = '办公' | '运行' | '检修' | '经营' | '收藏'
export function getAppAgentListReq(params: { agent_category: string; page: number; size: number }) {
  return useGet(
    `/api/v1/collection/list?page=${params.page}&size=${params.size}&agent_category=${params.agent_category}`,
  )
}

/**
 * 收藏智能体
 */
export function collectionAgent(work_agent_id: number) {
  return usePost(`/api/v1/collection/add?work_agent_id=${work_agent_id}`)
}

/**
 * 取消收藏
 */

export function cancelCollectionAgent(id: number) {
  return useDelete(`/api/v1/collection/delete?id=${id}`)
}
