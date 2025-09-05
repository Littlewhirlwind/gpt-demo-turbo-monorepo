import { defineStore } from 'pinia'
// import type { SearchParamsType } from 'types/business'

export const searchParams = defineStore('searchParams', () => {
  /**
   * 搜索内容
   */
  const params = ref<any>({} as any)

  /**
   * 设置内容
   * @param data 内容
   */
  function setContent(data: any) {
    params.value = data
  }

  /**
   * 获取内容
   * @returns 内容
   */
  function getContent() {
    return params.value
  }

  return { params, setContent, getContent }
})
