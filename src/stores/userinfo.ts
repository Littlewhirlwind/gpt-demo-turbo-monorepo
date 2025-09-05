import { defineStore } from 'pinia'
// import type { UserInfo } from 'types/business'

export const userinfo = defineStore(
  'userinfo',
  () => {
    /**
     * 用户信息
     */
    const userinfo = ref<any>()

    /**
     * 设置用户信息
     * @param obj 用户信息对象
     */
    function setUserData(obj: any) {
      userinfo.value = obj
    }

    /**
     * 获取用户信息
     * @returns 用户信息对象
     */
    function getUserData() {
      return userinfo.value
    }

    return { userinfo, setUserData, getUserData }
  },
  { persist: true },
)
