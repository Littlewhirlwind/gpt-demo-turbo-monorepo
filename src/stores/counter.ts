import { defineStore } from 'pinia'

export const counter = defineStore('counter', () => {
  /**
   * 计数器值
   */
  const count = ref<number>(1)

  /**
   * 增加计数
   */
  function increment() {
    count.value++
  }

  /**
   * 获取计数值
   * @returns 当前计数值
   */
  function getCount() {
    return count.value
  }

  return { count, increment, getCount }
})
