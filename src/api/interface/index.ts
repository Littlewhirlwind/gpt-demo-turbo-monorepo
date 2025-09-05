import type { UserInfo } from '@/types/business'
export interface Login {
  code: number
  data: {
    token: string
    user: UserInfo
  }
  message: string
}

export interface Result {
  code: number
  msg: string
  success: boolean
  message: string
}

export interface ResultData<T = any> extends Result {
  data: T
}

export interface RunNodeReq {
  text_content: string
  article_list1: [
    {
      title: string
      url: string
      content: string
    }[],
  ]
  resource_id_list: string[]
}
export interface SearchContentParams {
  search_query: string
  source_type: string
  source_list?: string[]
  filter_time?: string
  filter_quantity: number
  temp_node_id?: string
  node_id?: string
}
