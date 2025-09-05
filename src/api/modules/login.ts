import { useGet, usePost } from '../request'

/**
 * 登录
 * @params params
 * @params params.username: 用户名
 * @params params.password: 密码
 * @params params.grant_type: 验证码
 * @params params.scope: 状态
 * @params params.client_id: 客户端ID
 * @params params.client_secret: 客户端密钥
 *
 */
export function login(params: {
  username: string
  password: string
  grant_type?: string
  scope?: string
  client_id?: string
  client_secret?: string
}) {
  return usePost('/api/v1/auth/login', params, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    token: false,
  })
}

/**
 * 获取当前用户信息
 */
export function getCurrentUserInfo() {
  return usePost('/api/v1/auth/me')
}

/**
 *
 * 更具code获取用户信息
 * @returns 用户信息
 */
export function getOauth2UserInfo(code: string) {
  return useGet(`/api/v1/auth/callback?code=${code}`, {}, { token: false })
}
