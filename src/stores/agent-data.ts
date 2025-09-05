import { defineStore } from 'pinia'

export const agentData = defineStore(
  'agent-data',
  () => {
    /**
     * 搜索内容
     */
    const agentItem = ref<any>({} as any)

    /**
     * 设置内容
     * @param data 内容
     */
    function setAgentData(data: any) {
      agentItem.value = data
    }

    /**
     * 获取内容
     * @returns 内容
     */
    function getAgentData() {
      return agentItem.value
    }

    return { agentItem, setAgentData, getAgentData }
  },
  { persist: true },
)
