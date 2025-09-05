import { useDelete, useGet, usePost, usePut } from '../request'
/**
 * 根据id获取智能体信息
 * @params id 智能体id
 */
export function getAgentInfo(id: number) {
  return useGet(`/api/v1/workagent/get?id=${id}`)
}

/**
 * 智能体使用计数
 */
export function agentCount(id: number) {
  return useGet(`/api/v1/workagent/usage/count?id=${id}`)
}

/**
 * 智能体提示词
 */
export function getAgentPromptWord(work_agent_id: number) {
  return useGet(`/api/v1/workagent/get_item?work_agent_id=${work_agent_id}`)
}

// 智能体问题配置查询
export const getWorkAgentQuestionConfig = (work_agent_id: string) => {
  return useGet(`/api/v1/workagent/get_item?work_agent_id=${work_agent_id}`)
}
