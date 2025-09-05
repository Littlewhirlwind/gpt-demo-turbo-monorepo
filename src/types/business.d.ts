// 面包屑数据类型
export interface Breadcrumb {
  name: string
  path: string
  id: string
}
// 用户信息
export interface UserInfo {
  username: string
  last_login: string
  id: string
}

export interface FileType {
  file_content: string
  file_name: string
  file_size: number
}

export interface SearchParamsType {
  conversation_id: number | string
  content: string
  document_id?: string
  file_path?: string[]
  use_web?: number | string
  system_prompt?: sring | null
}
