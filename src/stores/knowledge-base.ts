import { defineStore } from 'pinia'

export const useKnowledgeBaseStore = defineStore(
  'knowledgeBase',
  () => {
    /**
     * 当前选中的知识库ID列表
     */
    const selectedKbIds = ref<number[]>([])

    /**
     * 设置知识库ID列表
     * @param ids 知识库ID数组
     */
    function setKbIds(ids: number[]) {
      selectedKbIds.value = ids
    }

    /**
     * 获取知识库ID列表
     * @returns 知识库ID数组
     */
    function getKbIds() {
      return selectedKbIds.value
    }

    /**
     * 添加知识库ID
     * @param id 知识库ID
     */
    function addKbId(id: number) {
      if (!selectedKbIds.value.includes(id)) {
        selectedKbIds.value.push(id)
      }
    }

    /**
     * 移除知识库ID
     * @param id 知识库ID
     */
    function removeKbId(id: number) {
      const index = selectedKbIds.value.indexOf(id)
      if (index !== -1) {
        selectedKbIds.value.splice(index, 1)
      }
    }

    /**
     * 清空知识库ID列表
     */
    function clearKbIds() {
      selectedKbIds.value = []
    }

    return {
      selectedKbIds,
      setKbIds,
      getKbIds,
      addKbId,
      removeKbId,
      clearKbIds,
    }
  },
  {
    persist: {
      key: 'knowledge-base-store',
      storage: localStorage,
      paths: ['selectedKbIds'], // 只持久化 selectedKbIds
    },
  },
)
