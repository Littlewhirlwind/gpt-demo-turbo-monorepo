<script setup lang="ts">
import { Delete, Edit, Expand, MoreFilled, StarFilled } from '@element-plus/icons-vue'
import { delHistoryChat, getHistoryChatList, updateHistoryChatTitle } from '@/api/modules/chat'
import { cancelCollectionAgent, getAppAgentListReq } from '@/api/modules/collection'
import { AgentCategoryEnum } from '@/enums/agent-enum'
import { setAgent } from '@/utils'
import emitter from '@/utils/event-bus'
import { generateUUID } from '@/utils/uuid'
import aiLogo from "@repo/assets/images/ai-avatar.png"
defineOptions({
  name: 'Left',
})

//路由信息
const router = useRouter()

//重命名
const rename = (item: { title: string; id: string }) => {
  ElMessageBox.prompt('', '重命名', {
    confirmButtonText: '确认',
    cancelButtonText: '取消',
    inputPattern: /^(?!\s*$).+/,
    inputErrorMessage: '请输入新的对话标题',
  })
    .then(({ value }) => {
      const params = {
        conversation_id: item.id,
        title: item.title,
        new_title: value,
      }
      if (params.title === params.new_title) {
        ElMessage.success('修改成功')
        return
      }
      updateHistoryChatTitle(params).then(({ success }: any) => {
        if (success) {
          item.title = value
        }
        ElMessage({
          type: 'success',
          message: `修改成功`,
        })
      })
    })
    .catch(() => {
      ElMessage({
        type: 'info',
        message: '取消修改',
      })
    })
}

//删除历史对话
function delHistoryChatFun(id: string) {
  ElMessageBox.confirm('删除的内容不可恢复', '确定删除？', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning',
  })
    .then(() => {
      delHistoryChat(id).then(() => {
        ElMessage({
          type: 'success',
          message: '删除成功',
        })
        getChatList()
      })
    })
    .catch(() => {
      ElMessage({
        type: 'info',
        message: '取消删除',
      })
    })
}

//获取历史对话
const chatList = ref()
function getChatList() {
  getHistoryChatList().then((data: any) => {
    chatList.value = data
  })
}

//点击历史对话
function handleHistoryItem(item: { id: string }) {
  router.push(`/chat/a/${item.id}`)
}

//查看全部智能体
function viewAllAgents() {
  router.push('/all-agents')
}

//全部对话
function viewAllHistoryChat() {
  router.push('/history-chat')
}

/**
 * 获取智能体列表
 */
const agents = ref([
  { name: '新建对话', id: useId(), icon: aiLogo },
])
function getAgentList() {
  const params = {
    page: 1,
    size: 100,
    agent_category: AgentCategoryEnum.SC,
  }
  getAppAgentListReq(params).then(({ data }) => {
    agents.value = data.items
  })
}

const isCollapse = ref(false)
const showTitle = ref(true)

// 添加响应式处理
function handleResize() {
  // 只在窗口变小时收起，不自动展开
  if (window.innerWidth < 1200) {
    isCollapse.value = true
  } else {
    isCollapse.value = false
  }
}

watch(isCollapse, (val) => {
  if (!val) {
    // 展开，延迟显示标题，和el-menu动画同步
    setTimeout(() => {
      showTitle.value = true
    }, 300)
  } else {
    // 收起，立即隐藏标题
    showTitle.value = false
  }
})

//取消收藏
function cancelCollect(id: number) {
  cancelCollectionAgent(id).then(() => {
    ElMessage.success('操作成功')
    getAgentList()
  })
}

//点击智能体
async function agentToChat(item: any) {
  await setAgent(item)
  // const id = await generateUUID()
  router.push(`/chat/c/${item.id}`)
}

//新建对话
function createChat() {
  router.push('/')
}

onMounted(() => {
  handleResize()
  window.addEventListener('resize', handleResize)
  emitter.on('toggle-menu', () => {
    isCollapse.value = !isCollapse.value
  })
  // 监听收藏状态改变事件
  emitter.on('agent-collection-changed', getAgentList)
})
onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  emitter.off('toggle-menu')
  // 清理收藏状态改变事件监听
  emitter.off('agent-collection-changed', getAgentList)
})
</script>

<template>
  <div class="left-aside" :class="{ 'is-collapse': isCollapse }">
    <div v-show="!isCollapse" class="collapse-box">
      <ul>
        <li v-for="item in agents" :key="item.id" @click="createChat">
          <div class="item-box">
            <img :src="item.icon" alt="" />
            <div class="agent-title">{{ item.name }}</div>
          </div>
        </li>
      </ul>
      <div class="collapse mt-4 pr-3">
        <img src="@/assets/images/fold.png" alt="" @click="isCollapse = !isCollapse" />
      </div>
    </div>

    <div v-show="isCollapse" class="icon-box">
      <img src="@/assets/images/fold.png" alt="" class="collapse-icon" @click="isCollapse = !isCollapse" />
      <img v-for="item in agents" :key="item.id" :src="item.icon" alt="" class="agent-icon" @click="createChat" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.left-aside {
  width: 300px;
  height: 100%;
  background-color: #fff;
  font-size: 17px;
  padding-left: 12px;
  box-sizing: border-box;
  transition: all 0.3s;

  &.is-collapse {
    width: 64px;
  }

  .collapse-box {
    display: flex;

  }



}

.collapse {
  display: flex;
  justify-content: flex-end;
  cursor: pointer;
  width: 26px;
  height: 26px;
  margin-top: 25px;


}

.icon-box {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px 0;
  align-items: center;

  img {
    cursor: pointer;
  }
}

ul {
  padding: 20px 0;
  flex: 1;
  box-sizing: border-box;

  li {
    padding-right: 30px;

    .item-box {
      width: 100%;
      display: flex;
      align-items: center;
      border-radius: 8px;
      vertical-align: middle;
      white-space: nowrap;
      cursor: pointer;
      border: 1px solid transparent;

      background-color: #fff9f3;
      border: 1px solid #f28e2c;
      color: #f28e2c;
    }
  }
}
</style>
