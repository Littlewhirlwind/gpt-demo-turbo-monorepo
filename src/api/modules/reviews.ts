import { request } from '../request'

/**
 * 获取评价列表
 *
 * @export
 * @param {{name?: string, page?: number, size?: number}} params
 * @return {*}
 */
export function getEvaluateList(params: { name?: string; page?: number; size?: number }) {
  return request.get('/api/v1/reviews/list', params)
}

/**
 * 添加评价
 *
 * @export
 * @param {{name?: string, agent_id?: number, agent_name?: string, state?: number, score?: number, comment?: string, reply?: string}} data
 * @return {*}
 */
export function addEvaluateReviews(data: {
  name?: string
  agent_id?: number
  agent_name?: string
  state?: number
  score?: number
  comment?: string
  reply?: string
}) {
  return request.post('/api/v1/reviews/add', data)
}

/**
 * 回复评价
 *
 * @export
 * @param {{id?: number, reply?: string}} data
 * @return {*}
 */
export function replyEvaluateReviews(data: { id?: number; reply?: string }) {
  return request.put('/api/v1/reviews/update', data)
}
