<script setup lang="ts">
import { ref, nextTick, onMounted, onBeforeUnmount, watch, watchEffect } from 'vue'
import { streamAnswerApi, processStreamResponse } from '@/api/modules/streaming'
import Message from './components/Message.vue'
import { ChatSearch } from '@/components/Search'
import { searchParams } from '@/stores/search-content';

interface MessageItem {
  role: 'user' | 'assistant'
  content: string
  isStreaming?: boolean
  status?: string // 添加状态信息字段
  isManuallyStopped?: boolean // 添加手动停止标志
  dataSources?: DataSource[] // 添加数据源信息
  activeNames: String
}

interface DataSource {
  data_source: string
  data_source_name: string
  data: any[]
}

const messages = ref<MessageItem[]>([])
const userInput = ref('环保板块的公司分布在哪些城市？')
const isStreaming = ref(false)
const abortControllerRef = ref<AbortController | null>(null)

// Tab切换相关状态
const activeTabIndex = ref(0)
const currentDataSources = ref<DataSource[]>([])

// 滚动控制相关状态
const shouldAutoScroll = ref(true)
const isUserScrolling = ref(false)
const scrollTimeout = ref<NodeJS.Timeout | null>(null)
const outputRef = ref<HTMLElement | null>(null)

// 检查是否滚动到底部（5px容错）
function isScrolledToBottom() {
  if (!outputRef.value) return false
  const { scrollTop, scrollHeight, clientHeight } = outputRef.value
  return Math.abs(scrollHeight - clientHeight - scrollTop) < 5
}

// 处理用户滚动事件（流式输出时自动滚动，用户滚动时暂停）
function handleScroll() {
  if (!outputRef.value) return
  // 只有在流式输出时才处理滚动逻辑
  if (!isStreaming.value) return

  // 清除之前的定时器
  if (scrollTimeout.value) {
    clearTimeout(scrollTimeout.value)
  }

  isUserScrolling.value = true
  if (isScrolledToBottom()) {
    shouldAutoScroll.value = true
  } else {
    shouldAutoScroll.value = false
  }

  // 设置新的定时器
  scrollTimeout.value = setTimeout(() => {
    isUserScrolling.value = false
  }, 300)
}

// 滚动到底部（借鉴chat页，只有在流式输出且应该自动滚动时才执行）
function scrollToBottom() {
  if (!outputRef.value) return

  // 如果是流式输出且应该自动滚动，或者不是流式输出状态，都执行滚动
  if (isStreaming.value && !shouldAutoScroll.value) return

  nextTick(() => {
    if (outputRef.value) {
      outputRef.value.scrollTop = outputRef.value.scrollHeight
    }
  })
}

// 开始流式输出时重置滚动状态
function startStreaming() {
  isStreaming.value = true
  shouldAutoScroll.value = true
  isUserScrolling.value = false

  // 立即滚动到底部，确保新消息可见
  nextTick(() => {
    scrollToBottom()
  })
}

// 设置滚动监听器
function setupScrollListener() {
  nextTick(() => {
    if (outputRef.value && !outputRef.value.dataset.scrollListenerAdded) {
      outputRef.value.addEventListener('scroll', handleScroll)
      outputRef.value.dataset.scrollListenerAdded = 'true'

      // 初始化时滚动到底部
      scrollToBottom()
    }
  })
}

// 切换Tab
function switchTab(index: number | string | boolean | undefined) {
  if (typeof index === 'number') {
    activeTabIndex.value = index
  }
}

// 发送消息
async function sendMessage(data: any) {
  userInput.value = data.query
  const content = userInput.value?.trim()
  if (!content || isStreaming.value) return

  // 重置数据源和tab状态
  currentDataSources.value = []
  activeTabIndex.value = 0

  // 添加用户消息
  messages.value.push({ role: 'user', content, activeNames: '1' })

  // 开始流式输出
  startStreaming()

  // 添加助手消息（流式）
  messages.value.push({ role: 'assistant', content: '', isStreaming: true, activeNames: '1' })

  // 确保用户消息可见
  nextTick(() => {
    scrollToBottom()
  })

  const requestData = { question: content }
  abortControllerRef.value = new AbortController()
  let echartsStr = ''
  try {
    const response = await streamAnswerApi(requestData, abortControllerRef.value)
    let accumulatedResult = ''
    await processStreamResponse(
      response,
      (chunk) => {
        // console.log("----", chunk);

        const lines = chunk.split('\n')
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const jsonStr = line.slice(6)
            if (jsonStr === '[DONE]') continue
            try {
              const dataObj = JSON.parse(jsonStr)
              // console.log("====", dataObj);

              // 处理状态类型的数据
              if (dataObj.type === 'table') {
                // 检查数据是否已经包含echart标记
                if (dataObj.data.includes('```echart')) {
                  // 如果已经包含echart标记，直接使用
                  echartsStr = '\n\n' + dataObj.data + '\n\n'
                } else {
                  // 如果没有echart标记，则添加
                  echartsStr = '\n\n```echart\n' + dataObj.data + '\n```\n\n'
                }
              }
              else if (dataObj.type === 'status' && typeof dataObj.data === 'string') {
                updateLastAssistantStatus(dataObj.data)
              }
              // 处理内容类型的数据
              else if (dataObj.type === 'content' && typeof dataObj.content === 'string') {
                accumulatedResult += dataObj.content
                updateLastAssistant(accumulatedResult)
              }
              // 处理JSON数组数据（通常是表格数据）
              else if (Array.isArray(dataObj)) {
                // 检查是否是数据源数组
                if (dataObj.length > 0 && dataObj[0].data_source) {
                  currentDataSources.value = dataObj
                  updateLastAssistantDataSources(dataObj)
                } else {
                  const tableMarkdown = convertJsonToMarkdownTable(dataObj)
                  accumulatedResult += '\n\n' + tableMarkdown
                  updateLastAssistant(accumulatedResult)
                }
              }
              // 处理包含combined_data的复杂数据结构
              else if (dataObj.combined_data && Array.isArray(dataObj.combined_data)) {
                const tableMarkdown = convertJsonToMarkdownTable(dataObj.combined_data)
                accumulatedResult += '\n\n' + tableMarkdown
                updateLastAssistant(accumulatedResult)
              }
              // else if (dataObj.type === 'done') {
              //   accumulatedResult += echartsStr
              //   updateLastAssistant(accumulatedResult)
              // }
              // 处理其他类型的数据
              else if (dataObj.type && dataObj.data) {
                // 如果是其他类型的数据，可以根据需要处理
                if (dataObj.type === 'done') {
                  // console.log('echartsStr', echartsStr);

                  accumulatedResult += echartsStr
                  updateLastAssistant(accumulatedResult)
                }
                // console.log('Received data:', dataObj)
              }
            } catch (error) {
              // 忽略解析错误
            }
          }
        }

        // 流式输出过程中自动滚动
        if (shouldAutoScroll.value) {
          scrollToBottom()
        }
      },
      () => {
        isStreaming.value = false
        shouldAutoScroll.value = false

        // 流结束后确保内容完全可见
        nextTick(() => {
          scrollToBottom()
        })
      },
    )
  } catch (error: any) {
    // 只有在非手动停止的情况下才显示错误信息
    const lastMessage = messages.value.at(-1)
    if (lastMessage && lastMessage.role === 'assistant' && !lastMessage.isManuallyStopped) {
      updateLastAssistant(`AI接口异常: ${error.message}`)
    }
  } finally {
    isStreaming.value = false
    shouldAutoScroll.value = false
    abortControllerRef.value = null

    // 确保错误消息可见
    nextTick(() => {
      scrollToBottom()
    })
  }
}

// 将JSON数组转换为Markdown表格
function convertJsonToMarkdownTable(data: any[]): string {
  if (!Array.isArray(data) || data.length === 0) {
    return ''
  }

  const keys = Object.keys(data[0])
  if (keys.length === 0) {
    return ''
  }

  // 生成表头
  let table = '| ' + keys.join(' | ') + ' |\n'

  // 生成分隔线
  table += '| ' + keys.map(() => '---').join(' | ') + ' |\n'

  // 生成数据行
  for (const row of data) {
    const values = keys.map(key => {
      const value = row[key]
      // 处理null、undefined等值
      if (value === null || value === undefined) {
        return ''
      }
      // 处理包含特殊字符的值
      return String(value).replace(/\|/g, '\\|')
    })
    table += '| ' + values.join(' | ') + ' |\n'
  }

  return table
}

function updateLastAssistantStatus(status: string) {
  const last = messages.value.at(-1)
  if (last && last.role === 'assistant') {
    last.status = status
  }
}

function updateLastAssistant(content: string) {
  const last = messages.value.at(-1)
  if (last && last.role === 'assistant') {
    last.content = content
    // 当有内容时，清除状态信息，但保留手动停止的状态
    if (content && !last.isManuallyStopped) {
      last.status = undefined
    }
  } else {
    messages.value.push({ role: 'assistant', content, activeNames: '1' })
  }

  // 更新消息后，如果是流式输出状态，确保滚动到底部
  if (isStreaming.value && shouldAutoScroll.value) {
    nextTick(() => {
      scrollToBottom()
    })
  }
}

function updateLastAssistantDataSources(dataSources: DataSource[]) {
  const last = messages.value.at(-1)
  if (last && last.role === 'assistant') {
    last.dataSources = dataSources
  }
}

function stopStreaming() {
  if (abortControllerRef.value) {
    abortControllerRef.value.abort()
    abortControllerRef.value = null
  }
  isStreaming.value = false
  // 停止自动滚动
  shouldAutoScroll.value = false

  // 设置暂停状态并显示手动停止信息
  const lastMessage = messages.value.at(-1)
  if (lastMessage && lastMessage.role === 'assistant') {
    lastMessage.isStreaming = false
    lastMessage.isManuallyStopped = true
    // 显示手动停止的状态信息
    lastMessage.status = '⏹️ 已停止回答'
  }

  // 停止后确保当前内容可见
  nextTick(() => {
    scrollToBottom()
  })
}



// 监听outputRef变化
watchEffect(() => {
  if (outputRef.value) {
    setupScrollListener()

    // 当DOM元素可用时，确保滚动到底部
    nextTick(() => {
      scrollToBottom()
    })
  }
})

onMounted(() => {
  const searchStore = searchParams()
  sendMessage(searchStore.params)
  nextTick(() => {
    scrollToBottom()
  })
})

onBeforeUnmount(() => {
  // 清理定时器
  if (scrollTimeout.value) {
    clearTimeout(scrollTimeout.value)
  }

  // 清理滚动监听器
  if (outputRef.value && outputRef.value.dataset.scrollListenerAdded) {
    outputRef.value.removeEventListener('scroll', handleScroll)
  }
})
</script>

<template>
  <div class="demo-chat-container">
    <div class="main-box">
      <div class="chat-page">
        <!-- 聊天内容区域 -->
        <div class="chat-content">
          <div v-if="messages.length" ref="outputRef" class="markdown-output chat-response">
            <div v-for="(item, idx) in messages" :key="idx" :class="['msg', item.role]">
              <div class="msg-avatar">
                <img v-if="item.role === 'user'" src="@/assets/images/user.png" alt="用户" class="avatar-img" />
                <img v-else src="@repo/assets/images/ai-avatar.png" alt="AI助手" class="avatar-img" />
              </div>
              <div class="msg-body">
                <div v-if="item.content || item.status" class="msg-content">
                  <!-- 状态信息显示 -->
                  <div v-if="item.status && (!item.content || item.isManuallyStopped)" class="status-info1">
                    {{ item.status }}
                  </div>
                  <!-- 数据源Tab切换 -->
                  <el-collapse v-if="item.dataSources && item.dataSources.length > 0">
                    <el-collapse-item title="查询数据结果" name="2">

                      <div class="data-sources-tabs">
                        <div class="tabs-header">
                          <el-radio-group v-model="activeTabIndex" @change="switchTab" fill="#f7b574">
                            <el-radio-button v-for="(source, index) in item.dataSources" :key="source.data_source"
                              :label="index">
                              {{ source.data_source_name }}
                            </el-radio-button>
                          </el-radio-group>
                        </div>

                        <div v-if="item.dataSources[activeTabIndex]" class="data-table">
                          <div class="table-container">
                            <table>
                              <thead>
                                <tr>
                                  <th v-for="(value, key) in item.dataSources[activeTabIndex].data[0]" :key="key">
                                    {{ key }}
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                <tr v-for="(row, rowIndex) in item.dataSources[activeTabIndex].data" :key="rowIndex">
                                  <td v-for="(value, key) in row" :key="key">
                                    {{ value }}
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </el-collapse-item>
                  </el-collapse>


                  <!-- 内容信息显示 -->
                  <Message v-if="item.content" :content="item.content" />
                </div>
              </div>
            </div>
          </div>

          <!-- 发送消息区域 -->
          <div class="send-msg">
            <ChatSearch detail-page :new-page="true" :loading="isStreaming" @send-msg="sendMessage"
              @stop-output="stopStreaming" />
            <div class="tip">内容由 AI 生成，请注意甄别！</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './chat.scss';

.tab-content {
  background-color: #fff;
  padding: 20px;
}

:deep(.el-radio-button__inner) {
  &:hover {
    color: #f7b574;
  }
}
</style>
