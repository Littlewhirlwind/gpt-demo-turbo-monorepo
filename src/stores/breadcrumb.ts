import type { Breadcrumb } from 'types/business'
import { defineStore } from 'pinia'

export const breadcrumb = defineStore(
  'breadcrumb',
  () => {
    /**
     * 面包屑数据
     */
    const breadcrumbState = ref<Breadcrumb[]>([])

    /**
     * 设置面包屑数据
     * @param list 面包屑列表
     */
    function setBreadcrumb(list: Breadcrumb[]) {
      breadcrumbState.value = list
    }

    /**
     * 获取面包屑数据
     * @returns 面包屑列表
     */
    function getBreadcrumb() {
      return breadcrumbState.value
    }

    return { breadcrumbState, setBreadcrumb, getBreadcrumb }
  },
  { persist: true },
)
