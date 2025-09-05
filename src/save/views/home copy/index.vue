<script setup lang="ts">
import hljs from 'highlight.js'
import { marked } from 'marked'
import mermaid from 'mermaid'
import { nextTick, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { getHistoryChat } from '@/api/modules/chat'
import { processStreamResponse, streamAnswerApi } from '@/api/modules/streaming'
// import { CommonHeader } from '@/components/CommonHeader'
import { ChatSearch } from '@/components/Search'
import EChart from '@/components/EChart.vue'
import { useClipboard } from '@/composables/use-clipboard'
import { ContentTypeEnum } from '@/enums/http-enum'
import { searchParams } from '@/stores/search-content'
import { processMathInMarkdown } from '@/utils/math-renderer'
// import HistoryChat from './components/HistoryChat.vue'

// import Sources from './components/Sources.vue'
import 'highlight.js/styles/github-dark.css'

// 网页搜索结果接口
interface WebResult {
  title: string
  url: string
  snippet?: string
}

// 消息结构
interface Message {
  role: 'user' | 'assistant'
  content: string
  webResults?: WebResult[]
  thinking?: string // 思考内容
  isThinking?: boolean // 是否正在思考
  showThinking?: boolean // 是否显示思考内容
  isSearching?: boolean // 是否正在搜索
  charts?: ChartData[] // 图表数据
}

// 图表数据结构
interface ChartData {
  id: string
  type: 'echart'
  config: any // ECharts 配置
  title?: string
}

const messages = ref<Message[]>([])
const userInput = ref('')
const isStreaming = ref(false)
const codeBgColor = ref('#f6f8fa')
const outputRef = ref<HTMLElement | null>(null)
const abortControllerRef = ref<AbortController | null>(null)
const { copyToClipboard } = useClipboard()
const refreshHis = ref()

// 搜索结果相关状态 - 移除抽屉相关，改为直接显示
const currentWebResults = ref<WebResult[]>([])
const showWebResultsPanel = ref(false)

// 显示搜索结果
function showWebResults(webResults: WebResult[]) {
  currentWebResults.value = webResults
  showWebResultsPanel.value = true
}

// 切换思考内容显示状态
function toggleThinking(msgIndex: number) {
  const message = messages.value[msgIndex]
  if (message && message.thinking) {
    message.showThinking = !message.showThinking
  }
}

// 路由和store
const route = useRoute()
const searchStore = searchParams()
const conversationId = ref<string>('')

// 滚动控制相关状态
const shouldAutoScroll = ref(true)
const isUserScrolling = ref(false)

// mermaid 初始化配置
mermaid.initialize({
  startOnLoad: false,
  theme: 'base',
  themeVariables: {
    primaryColor: '#fff',
    primaryBorderColor: '#b4a7d6',
    primaryTextColor: '#333',
    lineColor: '#b4a7d6',
    nodeTextColor: '#333',
    fontFamily: 'inherit',
    edgeLabelBackground: '#fff',
    clusterBkg: '#fff',
    clusterBorder: '#b4a7d6',
  },
})

// markdown 渲染
const renderer = new marked.Renderer()
renderer.code = ({ text, lang }: { text: string; lang?: string }) => {
  if (lang === 'mermaid') {
    // 生成唯一id，防止多个mermaid图冲突
    const id = `mermaid-${Math.random().toString(36).slice(2)}`
    // 只返回div，不做立即渲染，交给后续批量init
    return `<div class="mermaid" id="${id}">${text}</div>`
  }
  const language = lang && hljs.getLanguage(lang) ? lang : ''
  const codeStr = typeof text === 'object' ? JSON.stringify(text, null, 2) : String(text)
  const highlightedCode = language
    ? hljs.highlight(codeStr, { language }).value
    : hljs.highlightAuto(codeStr).value
  const langLabel = language || 'Plain Text'
  return `
    <div class="code-block" style="background-color: ${codeBgColor.value}">
      <div class="code-header">
        <span class="code-lang">${langLabel}</span>
        <div class="code-actions">
          <button class="code-btn" data-action="copy" data-code="${encodeURIComponent(codeStr)}">
            <i class="el-icon-document-copy"></i> 复制
          </button>
          <button class="code-btn" data-action="download" data-code="${encodeURIComponent(codeStr)}" data-lang="${langLabel}">
            <i class="el-icon-download"></i> 下载
          </button>
        </div>
      </div>
      <pre><code class="hljs ${language}">${highlightedCode}</code></pre>
    </div>
  `
}
marked.setOptions({
  highlight: (code: any, lang: string) => {
    if (lang && hljs.getLanguage(lang)) {
      return hljs.highlight(code, { language: lang }).value
    }
    return hljs.highlightAuto(code).value
  },
  breaks: true,
  gfm: true,
  headerIds: true,
  mangle: false,
  sanitize: false,
  smartLists: true,
  smartypants: true,
  xhtml: false,
  renderer,
} as any)

function copyCode(code: string) {
  copyToClipboard(code)
}
function downloadCode(code: string, lang: string) {
  const blob = new Blob([code], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `code.${lang}`
  document.body.append(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
function handleCodeBlockClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  const button = target.closest('.code-btn') as HTMLElement | null
  if (!button) return
  const action = button.dataset.action
  const code = decodeURIComponent(button.dataset.code || '')
  const lang = button.dataset.lang || 'text'
  if (action === 'copy') copyCode(code)
  else if (action === 'download') downloadCode(code, lang)
}

// 检查是否滚动到底部
function isScrolledToBottom() {
  if (!outputRef.value) return false
  const { scrollTop, scrollHeight, clientHeight } = outputRef.value
  return Math.abs(scrollHeight - clientHeight - scrollTop) < 5 // 5px 的容错范围
}

// 处理用户滚动事件
function handleScroll() {
  if (!outputRef.value) return

  // 只有在流式输出时才处理滚动逻辑
  if (!isStreaming.value) return

  isUserScrolling.value = true

  // 如果用户滚动到底部且正在输出，继续自动滚动
  if (isScrolledToBottom()) {
    shouldAutoScroll.value = true
  } else {
    // 用户滚动到非底部位置，停止自动滚动
    shouldAutoScroll.value = false
  }

  // 防抖：300ms 后认为用户停止滚动
  setTimeout(() => {
    isUserScrolling.value = false
  }, 300)
}

// 发送消息
async function sendMessage(data: any) {
  // console.log(data)

  // 如果data是字符串或者没有query属性，说明是ChatSearch组件传来的无效消息
  // if (typeof data === 'string' || !data.query) {
  //   console.log('无效的消息数据:', data)
  //   return
  // }

  userInput.value = data.query
  const content = userInput.value.trim()
  if (!content || isStreaming.value) return

  // 添加用户消息到界面
  messages.value.push({ role: 'user', content })
  // userInput.value = ''

  // 开始流式输出
  startStreaming()

  // 先插入一个空的 assistant 消消息用于流式拼接
  messages.value.push({ role: 'assistant', content: '', isSearching: true })

  // 确保使用当前的对话ID
  const requestData = {
    question: data.query
  }

  abortControllerRef.value = new AbortController()

  try {
    const response = await streamAnswerApi(requestData, abortControllerRef.value)

    let accumulatedResult = ''
    let accumulatedThinking = ''
    let isInThinking = false
    let hasReceivedContent = false // 标记是否已接收到内容
    let isInChart = false // 标记是否正在接收图表数据
    let chartData = '' // 累积图表数据
    let currentChartId = '' // 当前图表ID

    await processStreamResponse(
      response,
      (chunk) => {
        const lines = chunk.split('\n')
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const jsonStr = line.slice(6)
            if (jsonStr === '[DONE]') continue

            try {
              const dataObj = JSON.parse(jsonStr)
              // 适配新的接口格式
              if (dataObj.type === 'start') {
                // 第一次接收到数据时，取消搜索状态
                if (!hasReceivedContent) {
                  hasReceivedContent = true
                  const lastMessage = messages.value.at(-1)
                  if (lastMessage && lastMessage.role === 'assistant') {
                    lastMessage.isSearching = false
                  }
                }

                // 处理网络搜索结果 - 保存到消息对象而不是拼接到内容
                if (dataObj.web_results && Array.isArray(dataObj.web_results)) {
                  const lastMessage = messages.value.at(-1)
                  if (lastMessage && lastMessage.role === 'assistant') {
                    lastMessage.webResults = dataObj.web_results
                  }
                }
              } else if (dataObj.type === 'progress') {
                // 处理进度信息，可以在界面显示进度
                console.log(`进度: ${dataObj.progress}% - ${dataObj.message}`)
                // 可以在这里更新UI显示进度，比如进度条
              } else if (dataObj.type === 'content' && typeof dataObj.data === 'string') {
                // 第一次接收到内容时，取消搜索状态
                if (!hasReceivedContent) {
                  hasReceivedContent = true
                  const lastMessage = messages.value.at(-1)
                  if (lastMessage && lastMessage.role === 'assistant') {
                    lastMessage.isSearching = false
                  }
                }

                // 处理思考内容和普通内容
                const data = dataObj.data

                // 检查是否包含思考标签
                if (data.includes('<think>')) {
                  // 开始思考
                  isInThinking = true
                  const parts = data.split('<think>')
                  accumulatedResult += parts[0] // 思考标签前的内容
                  updateLastAssistant(accumulatedResult)

                  // 设置思考状态
                  const lastMessage = messages.value.at(-1)
                  if (lastMessage && lastMessage.role === 'assistant') {
                    lastMessage.isThinking = true
                    lastMessage.showThinking = true // 思考时默认展开，便于查看流式内容
                  }

                  if (parts[1]) {
                    accumulatedThinking += parts[1] // 思考标签后的内容
                    // 实时更新思考内容
                    const lastMessage = messages.value.at(-1)
                    if (lastMessage && lastMessage.role === 'assistant') {
                      lastMessage.thinking = accumulatedThinking
                    }
                  }
                } else if (data.includes('</think>')) {
                  // 结束思考
                  isInThinking = false
                  const parts = data.split('</think>')
                  accumulatedThinking += parts[0] // 思考结束标签前的内容

                  // 保存思考内容并结束思考状态
                  const lastMessage = messages.value.at(-1)
                  if (lastMessage && lastMessage.role === 'assistant') {
                    lastMessage.thinking = accumulatedThinking
                    lastMessage.isThinking = false
                    lastMessage.showThinking = true // 完成时默认展开思考内容
                  }

                  if (parts[1]) {
                    accumulatedResult += parts[1] // 思考结束标签后的内容
                    updateLastAssistant(accumulatedResult)
                  }
                } else if (isInThinking) {
                  // 在思考中，累积思考内容
                  accumulatedThinking += data
                  // 实时更新思考内容
                  const lastMessage = messages.value.at(-1)
                  if (lastMessage && lastMessage.role === 'assistant') {
                    lastMessage.thinking = accumulatedThinking
                  }
                } else {
                  // 检查是否开始图表数据
                  if (data.includes('echart') && !isInChart) {
                    isInChart = true
                    currentChartId = `chart-${Date.now()}-${Math.random().toString(36).slice(2)}`
                    chartData = ''
                    // 将 echart 之前的内容添加到结果中
                    const beforeChart = data.substring(0, data.indexOf('echart'))
                    if (beforeChart) {
                      accumulatedResult += beforeChart
                      updateLastAssistant(accumulatedResult)
                    }
                    // 开始累积图表数据，包含 echart 关键字
                    chartData += 'echart'
                  } else if (isInChart) {
                    // 检查是否结束图表数据
                    if (data.includes('```')) {
                      // 图表数据结束
                      isInChart = false
                      // 移除最后的 ```
                      chartData = chartData.replace(/```$/, '').trim()
                      
                      try {
                        // 尝试解析图表配置
                        const chartConfig = JSON.parse(chartData)
                        
                        // 将图表数据添加到消息中
                        const lastMessage = messages.value.at(-1)
                        if (lastMessage && lastMessage.role === 'assistant') {
                          if (!lastMessage.charts) {
                            lastMessage.charts = []
                          }
                          lastMessage.charts.push({
                            id: currentChartId,
                            type: 'echart',
                            config: chartConfig,
                            title: chartConfig.title || '图表'
                          })
                        }
                        
                        // 在内容中添加图表占位符
                        accumulatedResult += `\n<div class="chart-container" data-chart-id="${currentChartId}"></div>\n`
                        updateLastAssistant(accumulatedResult)
                      } catch (error) {
                        console.error('解析图表配置失败:', error)
                        // 如果解析失败，将原始数据作为代码块显示
                        accumulatedResult += `\n\`\`\`json\n${chartData}\n\`\`\`\n`
                        updateLastAssistant(accumulatedResult)
                      }
                      
                      // 重置图表相关变量
                      chartData = ''
                      currentChartId = ''
                    } else {
                      // 继续累积图表数据
                      chartData += data
                    }
                  } else {
                    // 普通内容
                    accumulatedResult += data
                    updateLastAssistant(accumulatedResult)
                  }
                }
              } else if (dataObj.type === 'images' && Array.isArray(dataObj.data)) {
                // 拼接图片到内容
                for (const img of dataObj.data) {
                  if (img.url) {
                    // 增加图片操作按钮：查看大图、下载、复制
                    accumulatedResult += `\n<div class="image-block"><img src="${img.url}" style="max-width: 100%; margin: 10px 0;" /><div class="image-actions"><button class="img-btn" data-img-action="view" data-img-url="${encodeURIComponent(img.url)}">查看大图</button><button class="img-btn" data-img-action="download" data-img-url="${encodeURIComponent(img.url)}">下载图片</button><button class="img-btn" data-img-action="copy" data-img-url="${encodeURIComponent(img.url)}">复制图片</button></div></div>\n`
                    updateLastAssistant(accumulatedResult)
                  }
                }
              } else if (dataObj.type === 'complete' || dataObj.type === 'end') {
                // 回答完成，流式结束
                isStreaming.value = false
                shouldAutoScroll.value = false
                if (messages.value?.length === 2) {
                  refreshHis.value?.getChatList()
                }
                // 如果仍在思考状态，结束思考并保存思考内容
                if (isInThinking && accumulatedThinking) {
                  const lastMessage = messages.value.at(-1)
                  if (lastMessage && lastMessage.role === 'assistant') {
                    lastMessage.thinking = accumulatedThinking
                    lastMessage.isThinking = false
                    lastMessage.showThinking = true // 完成时默认展开思考内容
                  }
                }
              }
              // 其他类型如 session/start 可按需扩展
            } catch (error) {
              console.error('Error parsing JSON:', error)
            }
          }
        }
        if (shouldAutoScroll.value) {
          scrollToBottom()
        }
      },
      () => {
        // 流结束回调
        isStreaming.value = false
        shouldAutoScroll.value = false
      },
    )
  } catch (error: any) {
    if (error.name === 'AbortError') {
      console.log('Search was cancelled')
    } else {
      updateLastAssistant(`AI接口异常: ${error.message}`)
    }
    // 清除搜索状态
    const lastMessage = messages.value.at(-1)
    if (lastMessage && lastMessage.role === 'assistant') {
      lastMessage.isSearching = false
    }
  } finally {
    isStreaming.value = false
    shouldAutoScroll.value = false
    abortControllerRef.value = null
  }
}

function updateLastAssistant(content: string) {
  const last = messages.value.at(-1)
  if (last && last.role === 'assistant') {
    last.content = content
  } else {
    messages.value.push({ role: 'assistant', content })
  }
}

// 滚动到底部
function scrollToBottom() {
  // 只有在流式输出且应该自动滚动时才执行自动滚动
  if (!isStreaming.value || !shouldAutoScroll.value) return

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
}

// 停止流式输出
function stopStreaming() {
  if (abortControllerRef.value) {
    abortControllerRef.value.abort()
    abortControllerRef.value = null
  }
  isStreaming.value = false
  // 停止自动滚动
  shouldAutoScroll.value = false
}

watch(messages, scrollToBottom, { deep: true })

// 在 handleCodeBlockClick 下方添加 handleImageActionClick
function handleImageActionClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  const button = target.closest('.img-btn') as HTMLElement | null
  if (!button) return
  const action = button.dataset.imgAction
  const url = decodeURIComponent(button.dataset.imgUrl || '')
  if (!url) return
  if (action === 'view') {
    window.open(url, '_blank')
  } else if (action === 'download') {
    const a = document.createElement('a')
    a.href = url
    a.download = url.split('/').pop() || 'image.png'
    document.body.append(a)
    a.click()
    a.remove()
  } else if (action === 'copy') {
    fetch(url)
      .then((res) => res.blob())
      .then((blob) => {
        const item = new ClipboardItem({ [blob.type]: blob })
        navigator.clipboard.write([item])
      })
  }
}

function renderAllMermaid() {
  nextTick(() => {
    const mermaidBlocks = document.querySelectorAll('.mermaid')
    mermaidBlocks.forEach((el: Element) => {
      const htmlEl = el as HTMLElement
      // 只渲染未渲染过的
      if (!htmlEl.dataset.processed) {
        try {
          mermaid.init(undefined, htmlEl)
          htmlEl.dataset.processed = 'true'
        } catch (error) {
          htmlEl.innerHTML = `<pre style='color:red;'>Mermaid 渲染失败: ${error}</pre>`
        }
      }
    })
  })
}

// 添加一个函数来处理滚动事件监听器的添加
function setupScrollListener() {
  nextTick(() => {
    if (outputRef.value && !outputRef.value.dataset.scrollListenerAdded) {
      outputRef.value.addEventListener('scroll', handleScroll)
      outputRef.value.dataset.scrollListenerAdded = 'true'
      console.log('滚动监听器已添加')
    }
  })
}

// 使用 watchEffect 来监听 outputRef 的变化
watchEffect(() => {
  if (outputRef.value) {
    setupScrollListener()
  }
})

onMounted(async () => {
  document.addEventListener('click', handleCodeBlockClick)
  document.addEventListener('click', handleImageActionClick)
  renderAllMermaid()

  // 初始化页面数据
  await initPageData()
})

// 初始化页面数据
async function initPageData() {
  conversationId.value = (route.params.id as string) || ''
  // 场景1: 从其他页面跳转过来，检查是否有保存的搜索参数
  const savedParams = searchStore.getContent()
  if (savedParams && Object.keys(savedParams).length > 0) {
    console.log('从其他页面跳转，发送保存的消息:', savedParams)
    // 清空保存的参数，避免重复发送
    searchStore.setContent({})
    // 发送消息
    await sendMessage(savedParams)
    return
  }

  // 场景2: 从历史对话点击进入，获取历史对话记录
  if (conversationId.value && conversationId.value !== 'new') {
    console.log('加载历史对话:', conversationId.value)
    await loadHistoryMessages()
    return
  }

  // 场景3: 新的对话或直接访问聊天页面
}

// 加载历史对话消息
async function loadHistoryMessages() {
  try {
    const response = (await getHistoryChat(conversationId.value)) as any
    // 转换历史消息格式
    messages.value = response.map((msg: any) => {
      const content = msg.content || msg.message || ''
      const message: Message = {
        role: msg.role,
        content: '',
      }

      // 处理包含思考标签的内容
      if (content.includes('<think>') && content.includes('</think>')) {
        const thinkStartIndex = content.indexOf('<think>')
        const thinkEndIndex = content.indexOf('</think>') + '</think>'.length

        // 提取思考前的内容
        const beforeThink = content.slice(0, Math.max(0, thinkStartIndex))

        // 提取思考内容（去掉标签）
        const thinkContent = content.slice(
          thinkStartIndex + '<think>'.length,
          thinkEndIndex - '</think>'.length,
        )

        // 提取思考后的内容
        const afterThink = content.slice(Math.max(0, thinkEndIndex))

        // 设置思考相关字段
        message.thinking = thinkContent.trim()
        message.isThinking = false
        message.showThinking = true // 历史消息的思考内容默认展开

        // 组合非思考内容
        message.content = (beforeThink + afterThink).trim()
      } else {
        // 没有思考标签的普通消息
        message.content = content

        // 处理独立的思考字段（兼容其他数据格式）
        if (msg.thinking) {
          message.thinking = msg.thinking
          message.isThinking = false
          message.showThinking = true
        }
      }

      // 处理网页搜索结果
      if (msg.web_result && Array.isArray(msg.web_result) && msg.web_result.length > 0) {
        message.webResults = msg.web_result.map((item: any) => ({
          title: item.title || '',
          url: item.url || item.link || '',
          snippet: item.snippet || item.description || item.summary || '',
        }))
      }

      return message
    })
  } catch (error) {
    console.error('加载历史对话失败:', error)
  }
}
// watch(
//   messages,
//   () => {
//     scrollToBottom()
//     renderAllMermaid()
//   },
//   { deep: true },
// )

// 监听路由变化
watch(
  () => route.params.id,
  async (newId) => {
    if (newId && newId !== conversationId.value) {
      conversationId.value = newId as string
      messages.value = [] // 清空当前消息
      await initPageData()
    }
  },
)
onBeforeUnmount(() => {
  document.removeEventListener('click', handleCodeBlockClick)
  document.removeEventListener('click', handleImageActionClick)
  // 移除滚动事件监听
  if (outputRef.value && outputRef.value.dataset.scrollListenerAdded) {
    outputRef.value.removeEventListener('scroll', handleScroll)
  }
})

// 处理思考内容中的链接
function processThinkingLinks(text: string): string {
  if (!text) return ''

  // 匹配URL的正则表达式
  const urlRegex = /(https?:\/\/[^\s)]+)/g

  // 将URL转换为可点击的链接
  return text.replaceAll(
    urlRegex,
    '<a href="$1" target="_blank" rel="noopener noreferrer" class="thinking-link">$1</a>',
  )
}
</script>

<template>
  <div class="chat-container">
    <!-- <CommonHeader :show-title="true" /> -->
    <div class="main-box">
      <!-- <HistoryChat ref="refreshHis" /> -->
      <div class="chat-page">
        <!-- 聊天内容区域 -->
        <div class="chat-content" :class="{ 'with-sidebar': showWebResultsPanel }">
          <div v-if="messages?.length" ref="outputRef" class="markdown-output chat-response"
            style="height: 400px; overflow-y: auto">
            <div v-for="(msg, idx) in messages" :key="idx" :class="['msg', msg.role]">
              <div class="msg-avatar">
                <img v-if="msg.role === 'user'" src="@/assets/images/user.png" alt="用户" class="avatar-img" />
                <img v-else src="@/assets/images/ai.png" alt="AI助手" class="avatar-img" />
              </div>
              <div class="msg-body">
                <!-- <div v-if="isStreaming && msg.role !== 'user'" class="typing-indicator">
                  <span class="dot" />
                  <span class="dot" />
                  <span class="dot" />
                </div> -->

                <!-- 搜索状态显示 -->
                <div v-if="msg.isSearching" class="searching-status">
                  <div class="searching-indicator">
                    <!-- <i class="searching-icon"></i> -->
                    <span class="searching-text">正在搜索相关内容...</span>
                  </div>
                </div>

                <div v-if="msg.webResults && msg.webResults.length > 0" class="search-results-link"
                  @click="showWebResults(msg.webResults)">
                  已搜索到 {{ msg.webResults.length }} 个网页
                </div>
                <!-- 消息内容容器 -->
                <div v-if="msg.thinking || msg.content" class="msg-content-container">
                  <!-- 思考状态显示 -->
                  <!-- <div v-if="msg.isThinking" class="thinking-status">
                    <span class="thinking-text">思考中...</span>
                    <div class="thinking-dots">
                      <span class="thinking-dot"></span>
                      <span class="thinking-dot"></span>
                      <span class="thinking-dot"></span>
                    </div>
                  </div> -->

                  <!-- 思考按钮 -->
                  <div v-if="msg.thinking || msg.isThinking" class="thinking-button" @click="toggleThinking(idx)">
                    <i :class="['thinking-icon', { 'thinking-finished': !msg.isThinking }]"></i>
                    {{ msg.isThinking ? '思考中...' : '已思考' }}
                    <i v-if="!msg.isThinking" :class="['expand-icon', { expanded: msg.showThinking }]"></i>
                  </div>

                  <!-- 思考内容 -->
                  <div v-if="msg.thinking && (msg.showThinking || msg.isThinking)" class="thinking-content"
                    :class="{ 'thinking-streaming': msg.isThinking }">
                    <div class="thinking-text-content" v-html="processThinkingLinks(msg.thinking)"></div>
                    <!-- 思考中的光标 -->
                    <!-- <span v-if="msg.isThinking" class="thinking-cursor">|</span> -->
                  </div>

                  <!-- 正常消息内容 -->
                  <div v-if="msg.content" class="msg-content" v-html="marked.parse(processMathInMarkdown(msg.content))">
                  </div>
                  
                  <!-- 图表渲染 -->
                  <div v-if="msg.charts && msg.charts.length > 0" class="charts-container">
                    <EChart 
                      v-for="chart in msg.charts" 
                      :key="chart.id"
                      :config="chart.config"
                      :title="chart.title"
                      height="400px"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="send-msg">
            <ChatSearch detail-page :new-page="true" :loading="isStreaming" @send-msg="sendMessage"
              @stop-output="stopStreaming" />
          </div>
        </div>

        <!-- 搜索结果侧边栏 -->
        <!-- <Sources v-if="showWebResultsPanel" v-model="showWebResultsPanel" :current-web-results="currentWebResults" /> -->
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './index.scss';
</style>
