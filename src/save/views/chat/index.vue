<script setup lang="ts">
import hljs from 'highlight.js'
import { marked } from 'marked'
import mermaid from 'mermaid'
import * as echarts from 'echarts'
import { nextTick, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import { processStreamResponse, streamAnswerApi } from '@/api/modules/streaming'
import { ChatSearch } from '@/components/Search'
import { useClipboard } from '@/composables/use-clipboard'
import { processMathInMarkdown } from '@/utils/math-renderer'
import 'highlight.js/styles/github-dark.css'
import { generateUUID } from '@/utils/uuid'
// 消息结构
interface Message {
  role: 'user' | 'assistant'
  content: string
  isStreaming?: boolean
  charts?: ChartData[]
  status?: string // 进度状态信息
  isPaused?: boolean // 是否已暂停
}

// 图表数据结构
interface ChartData {
  id: string
  type: 'echart'
  config: any
  title?: string
  rawCode?: string // 原始代码块内容
}

const messages = ref<Message[]>([])
const userInput = ref('')
const isStreaming = ref(false)
const codeBgColor = ref('#f6f8fa')
const outputRef = ref<HTMLElement | null>(null)
const abortControllerRef = ref<AbortController | null>(null)
const { copyToClipboard } = useClipboard()
const chartInstances = new Map() // 存储图表实例

// 滚动控制相关状态
const shouldAutoScroll = ref(true)
const isUserScrolling = ref(false)
const scrollTimeout = ref<NodeJS.Timeout | null>(null)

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


// 全局echart代码块 Map，key 为 id，value 为 configCode
const globalEchartMap: Map<string, string> = new Map()

// markdown 渲染器配置
const renderer = new marked.Renderer()
renderer.code = ({ text, lang }: { text: string; lang?: string }) => {
  if (lang === 'mermaid') {
    const id = `mermaid-${Math.random().toString(36).slice(2)}`
    return `<div class="mermaid" id="${id}">${text}</div>`
  }

  // 处理echarts代码块
  if (lang === 'echart') {
    // 生成唯一ID并存储配置
    const chartId = generateUUID()
    globalEchartMap.set(chartId, text)
    return `<div id="${chartId}" class="echart-container" style="margin-top: 20px;height: 400px; background: #fff;padding: 20px; box-sizing: border-box"></div>`
  }

  // 处理其他代码块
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

// 解析 echarts 配置字符串为对象
function parseEchartsConfig(configCode: string): any {
  // 1) 先尝试严格 JSON
  try {
    return JSON.parse(configCode)
  } catch (_) { }

  // 2) 尝试将对象字面量作为表达式返回
  try {
    // 包一层括号，支持 { ... } 字面量
    // eslint-disable-next-line no-new-func
    return new Function(`return (${configCode})`)()
  } catch (_) { }

  // 3) 兼容如 "option = { ... };" 的写法
  try {
    // eslint-disable-next-line no-new-func
    return new Function(`let option; ${configCode}; return typeof option !== 'undefined' ? option : undefined;`)()
  } catch (error) {
    throw new Error(`配置解析失败: ${error instanceof Error ? error.message : '未知错误'}`)
  }
}

// 规范化/容错 echarts 配置
function normalizeEchartsOption(option: any): any {
  if (!option || typeof option !== 'object') return option
  if (typeof option.title === 'string') {
    option.title = { text: option.title }
  }
  return option
}


// 复制代码
function copyCode(code: string) {
  copyToClipboard(code)
}

// 下载代码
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

// 处理代码块点击事件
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

// 检查是否滚动到底部（5px容错）
function isScrolledToBottom() {
  if (!outputRef.value) return false
  const { scrollTop, scrollHeight, clientHeight } = outputRef.value
  return Math.abs(scrollHeight - clientHeight - scrollTop) < 5
}

// 处理用户滚动事件（借鉴demo页，流式输出时自动滚动，用户滚动时暂停）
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

// 发送消息
async function sendMessage(data: any) {
  userInput.value = data.query
  const content = userInput.value.trim()
  if (!content || isStreaming.value) return

  // 添加用户消息
  messages.value.push({ role: 'user', content })

  // 开始流式输出
  startStreaming()

  // 添加空的助手消息用于流式拼接
  messages.value.push({ role: 'assistant', content: '', isStreaming: true })

  // 确保用户消息可见
  nextTick(() => {
    scrollToBottom()
  })

  const requestData = {
    question: data.query
  }

  abortControllerRef.value = new AbortController()

  try {
    const response = await streamAnswerApi(requestData, abortControllerRef.value)

    let accumulatedResult = ''
    let currentChartId = ''
    let lastRenderedChartCount = 0 // 记录已渲染的echart代码块数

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

              // 新增：如果 dataObj 直接是数组，渲染为表格
              if (Array.isArray(dataObj) && dataObj.length > 0 && typeof dataObj[0] === 'object' && !Array.isArray(dataObj[0])) {
                const keys = Object.keys(dataObj[0])
                const tableHtml = `<div class="table-wrapper" style="overflow-x:auto;"><table border="1" style="border-collapse:collapse;width:100%;margin:16px 0;">
                  <thead><tr>${keys.map(k => `<th>${k}</th>`).join('')}</tr></thead>
                  <tbody>${dataObj.map(row => `<tr>${keys.map(k => `<td>${row[k] ?? ''}</td>`).join('')}</tr>`).join('')}</tbody>
                </table></div>`
                accumulatedResult += tableHtml
                updateLastAssistant(accumulatedResult)
              } else if (dataObj.type === 'status' && typeof dataObj.data === 'string') {
                // 处理 think 状态为普通文本
                const status = dataObj.data
                if (status.trim().toLowerCase() === '<think>' || status.trim().toLowerCase().includes('think')) {
                  // 直接作为普通文本内容追加
                  accumulatedResult += status + '\n'
                  updateLastAssistant(accumulatedResult)
                } else {
                  updateLastAssistantStatus(status)
                }
              } else if (dataObj.type === 'content' && typeof dataObj.data === 'string') {
                const data = dataObj.data

                // 检查是否为表格数据（JSON数组字符串）
                let isTable = false
                let tableHtml = ''
                if (typeof data === 'string' && data.trim().startsWith('[')) {
                  try {
                    const arr = JSON.parse(data)
                    if (Array.isArray(arr) && arr.length > 0 && typeof arr[0] === 'object' && !Array.isArray(arr[0])) {
                      // 构建表格
                      const keys = Object.keys(arr[0])
                      tableHtml = `<div class="table-wrapper" style="overflow-x:auto;"><table border="1" style="border-collapse:collapse;width:100%;margin:16px 0;">
                        <thead><tr>${keys.map(k => `<th>${k}</th>`).join('')}</tr></thead>
                        <tbody>${arr.map(row => `<tr>${keys.map(k => `<td>${row[k] ?? ''}</td>`).join('')}</tr>`).join('')}</tbody>
                      </table></div>`
                      isTable = true
                    }
                  } catch (e) { }
                }
                if (isTable) {
                  accumulatedResult += tableHtml
                  updateLastAssistant(accumulatedResult)
                } else {
                  // 处理流式数据，重新组合分散的字符
                  accumulatedResult += data

                  // 检查是否形成了完整的echarts代码块
                  const content = accumulatedResult

                  // 更智能的echart代码块检测
                  let echartPattern = /```echart\n([\s\S]*?)\n```/g
                  let matches = [...content.matchAll(echartPattern)]
                  if (matches.length === 0) {
                    echartPattern = /```echarts\n([\s\S]*?)\n```/g
                    matches = [...content.matchAll(echartPattern)]
                  }
                  if (matches.length === 0) {
                    const normalizedContent = content
                      .replace(/```\s*ech\s*art\s*\n/g, '```echart\n')
                      .replace(/```ech\s*art\s*\n/g, '```echart\n')
                    echartPattern = /```echart\n([\s\S]*?)\n```/g
                    matches = [...normalizedContent.matchAll(echartPattern)]
                    if (matches.length > 0) {
                      accumulatedResult = normalizedContent
                      updateLastAssistant(accumulatedResult)
                              // 新增：每有新完整代码块就立即渲染
        if (matches.length > lastRenderedChartCount) {
          lastRenderedChartCount = matches.length
          // 图表配置已在markdown渲染器中处理，这里只需要触发渲染
          setTimeout(() => {
            renderCharts()
            // 渲染图表后确保滚动到底部
            nextTick(() => {
              scrollToBottom()
            })
          }, 100)
        }
        return
      }
    }
    if (matches.length > 0) {
      updateLastAssistant(accumulatedResult)
      // 新增：每有新完整代码块就立即渲染
      if (matches.length > lastRenderedChartCount) {
        lastRenderedChartCount = matches.length
        // 图表配置已在markdown渲染器中处理，这里只需要触发渲染
        setTimeout(() => {
          renderCharts()
          // 渲染图表后确保滚动到底部
          nextTick(() => {
            scrollToBottom()
          })
        }, 100)
      }
    } else {
      updateLastAssistant(accumulatedResult)
      // setTimeout(() => { renderCharts() }, 100)
    }
                }
              } else if (dataObj.type === 'done') {
                // 回答完成
                isStreaming.value = false
                shouldAutoScroll.value = false

                // 结束流式状态
                const lastMessage = messages.value.at(-1)
                if (lastMessage && lastMessage.role === 'assistant') {
                  lastMessage.isStreaming = false
                }

                // done时强制渲染所有图表
                setTimeout(() => {
                  lastRenderedChartCount = 0 // 重置，便于下次流式
                  // renderCharts()
                }, 100)

                // 流式输出完成后，确保最后一条消息完全可见
                nextTick(() => {
                  scrollToBottom()
                })
              }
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

        // 流结束后渲染图表
        setTimeout(() => {
          renderCharts()
        }, 500)

        // 流结束后确保内容完全可见
        nextTick(() => {
          scrollToBottom()
        })
      },
    )
  } catch (error: any) {
    if (error.name === 'AbortError') {
      console.log('Search was cancelled')
    } else {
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

// 更新最后一条助手消息
function updateLastAssistant(content: string) {
  const last = messages.value.at(-1)
  if (last && last.role === 'assistant') {
    last.content = content
  } else {
    messages.value.push({ role: 'assistant', content })
  }

  // 更新消息后，如果是流式输出状态，确保滚动到底部
  if (isStreaming.value && shouldAutoScroll.value) {
    nextTick(() => {
      scrollToBottom()
    })
  }
}

// 更新最后一条助手消息的状态
function updateLastAssistantStatus(status: string) {
  const last = messages.value.at(-1)
  if (last && last.role === 'assistant') {
    last.status = status
  } else {
    messages.value.push({ role: 'assistant', content: '', status })
  }

  // 更新状态后，如果是流式输出状态，确保滚动到底部
  if (isStreaming.value && shouldAutoScroll.value) {
    nextTick(() => {
      scrollToBottom()
    })
  }
}

// 滚动到底部（借鉴demo页，优化滚动体验）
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

// 停止流式输出
function stopStreaming() {
  if (abortControllerRef.value) {
    abortControllerRef.value.abort()
    abortControllerRef.value = null
  }
  isStreaming.value = false
  // 停止自动滚动
  shouldAutoScroll.value = false

  // 设置暂停状态
  const lastMessage = messages.value.at(-1)
  if (lastMessage && lastMessage.role === 'assistant') {
    lastMessage.isPaused = true
    lastMessage.status = '已暂停'
  }

  // 停止后确保当前内容可见
  nextTick(() => {
    scrollToBottom()
  })
}



// 渲染所有mermaid图表
function renderAllMermaid() {
  nextTick(() => {
    const mermaidBlocks = document.querySelectorAll('.mermaid')
    mermaidBlocks.forEach((el: Element) => {
      const htmlEl = el as HTMLElement
      if (!htmlEl.dataset.processed) {
        try {
          mermaid.init(undefined, htmlEl)
          htmlEl.dataset.processed = 'true'
        } catch (error) {
          htmlEl.innerHTML = `<pre style='color:red;'>Mermaid 渲染失败: ${error}</pre>`
        }
      }
    })

    // Mermaid图表渲染完成后，确保滚动到底部
    nextTick(() => {
      scrollToBottom()
    })
  })
}

// 响应式渲染图表 - 借鉴demo文件的实现方式
function renderCharts() {
  console.log('000000000000000000');
  nextTick(() => {
    // 直接遍历 globalEchartMap 渲染图表
    globalEchartMap.forEach((configCode, chartId) => {
      const htmlEl = document.getElementById(chartId)
      if (!htmlEl) return

      try {
        console.log('____htmlEl', htmlEl);

        // 检查是否已存在图表实例
        let chart = chartInstances.get(chartId)?.chart
        let needsNewInstance = false

        if (!chart || chart.isDisposed()) {
          // 如果不存在实例或已被销毁，则创建新实例
          needsNewInstance = true
        } else {
          // 检查现有实例的DOM元素是否还存在于文档中
          const currentDom = chart.getDom()
          if (!currentDom || !document.contains(currentDom)) {
            // DOM元素已被移除，需要重新初始化
            chart.dispose() // 清理旧实例
            needsNewInstance = true
          } else {
            console.log('使用现有图表实例:', chartId);
          }
        }

        if (needsNewInstance) {
          chart = echarts?.init(htmlEl)
          // 清理旧的ResizeObserver
          const oldInstance = chartInstances.get(chartId)
          if (oldInstance?.resizeObserver) {
            oldInstance.resizeObserver.disconnect()
          }

          // 设置新的响应式处理
          const resizeObserver = new ResizeObserver(() => {
            if (chart && !chart.isDisposed()) {
              chart.resize()
            }
          })
          resizeObserver.observe(htmlEl)
          chartInstances.set(chartId, { chart, resizeObserver })
        }

        // 解析并规范化配置
        let config = parseEchartsConfig(configCode)
        config = normalizeEchartsOption(config)
        console.log('==', config);

        // 确保配置是对象
        if (typeof config !== 'object' || config === null) {
          throw new Error(`配置必须是对象，当前类型: ${typeof config}`)
        }
        chart.setOption(config)

      } catch (error) {
        console.error('图表渲染失败:', error)
        htmlEl.innerHTML = `<div class="error">${error instanceof Error ? error.message : '图表渲染失败'}</div>`
      }
    })

    // 图表渲染完成后，确保滚动到底部
    nextTick(() => {
      scrollToBottom()
    })
  })
}

// 设置滚动监听器（借鉴demo页，防止重复添加）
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

// 监听消息变化
watch(messages, () => {
  // 新消息添加时自动滚动到底部
  scrollToBottom()
  renderAllMermaid()

  // 如果是流式输出状态，延迟渲染图表以避免频繁更新
  if (isStreaming.value) {
    // 流式输出时不立即渲染图表，等待完成后再渲染
  } else {
    // 非流式状态下渲染图表
    setTimeout(() => {
      renderCharts()
    }, 100)
  }
}, { deep: true })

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
  document.addEventListener('click', handleCodeBlockClick)
  renderAllMermaid()

  // 确保页面加载完成后滚动到底部
  nextTick(() => {
    scrollToBottom()
  })

  // 延迟渲染图表
  // setTimeout(() => {
  //   renderCharts()
  // }, 50)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleCodeBlockClick)
  if (outputRef.value && outputRef.value.dataset.scrollListenerAdded) {
    outputRef.value.removeEventListener('scroll', handleScroll)
  }

  // 清理定时器
  if (scrollTimeout.value) {
    clearTimeout(scrollTimeout.value)
  }

  // 清理图表实例
  chartInstances.forEach(({ chart, resizeObserver }) => {
    resizeObserver.disconnect()
    chart.dispose()
  })
  chartInstances.clear()
})
</script>

<template>
  <div class="chat-container">
    <div class="main-box">
      <div class="chat-page">
        <!-- 聊天内容区域 -->
        <div class="chat-content">
          <div v-if="messages?.length" ref="outputRef" class="markdown-output chat-response">
            <div v-for="(msg, idx) in messages" :key="idx" :class="['msg', msg.role]">
              <div class="msg-avatar">
                <img v-if="msg.role === 'user'" src="@/assets/images/user.png" alt="用户" class="avatar-img" />
                <img v-else src="@/assets/images/ai.png" alt="AI助手" class="avatar-img" />
              </div>
              <div class="msg-body">
                <!-- 流式输出指示器 -->
                <!-- <div v-if="msg.isStreaming" class="typing-indicator">
                  <span class="dot"></span>
                  <span class="dot"></span>
                  <span class="dot"></span>
                </div> -->

                <!-- 状态信息显示 -->
                <div v-if="msg.status && msg.status !== 'think'" class="status-indicator"
                  :class="{ 'paused': msg.isPaused }">
                  <span class="status-text">{{ msg.status }}</span>
                </div>

                <!-- 消息内容 -->
                <div v-if="msg.content" class="msg-content" v-html="marked.parse(processMathInMarkdown(msg.content))">
                </div>
              </div>
            </div>
          </div>

          <!-- 发送消息区域 -->
          <div class="send-msg">
            <ChatSearch detail-page :new-page="true" :loading="isStreaming" @send-msg="sendMessage"
              @stop-output="stopStreaming" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
// 页面布局容器
.chat-container {
  display: flex;
  flex-direction: column;
  height: calc(100vh);
  background-color: #f6f6f6;

  .main-box {
    flex: 1;
    overflow: hidden;
    display: flex;
  }
}

.chat-page {
  flex: 1;
  display: flex;
  height: 100%;
  overflow: hidden;
}

.chat-content {
  height: 100%;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  justify-content: end;
  background-color: #f6f6f6;
  flex: 1;
  transition: all 0.3s ease;

  // 自定义滚动条样式
  &::-webkit-scrollbar {
    width: 8px;
  }

  &::-webkit-scrollbar-track {
    background: #f1f1f1;
    border-radius: 4px;
  }

  &::-webkit-scrollbar-thumb {
    background: #c1c1c1;
    border-radius: 4px;

    &:hover {
      background: #a8a8a8;
    }
  }

  .msg {
    width: 70%;
    max-width: 1050px;
    margin: 0 auto;
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 16px 0;
    box-sizing: border-box;

    &:last-child {
      border-bottom: none;
    }

    // 用户消息样式 - 右对齐
    &.user {
      flex-direction: row-reverse; // 头像在右边
      justify-content: flex-start;

      .msg-body {
        display: flex;
        flex-direction: column;
        align-items: flex-end; // 气泡右对齐

        .msg-content-container {
          padding: 0;
          border: 0;
        }
      }

      .msg-role {
        font-weight: bold;
        color: #1890ff;
      }

      .msg-content {
        background: #ffe3d9;
        color: #333333;
        padding: 16px 20px;
        border-radius: 6px;
        max-width: 90%;
        word-wrap: break-word;
        text-align: left; // 文字从左到右

        p {
          margin: 0 !important;
        }
      }
    }

    // AI消息样式 - 左对齐
    &.assistant {
      .msg-body {
        text-align: left;
      }

      .msg-role {
        font-weight: bold;
        color: #52c41a;
      }

      .msg-content {
        background: transparent;
        padding: 0;
        border-radius: 0;
        word-wrap: break-word;
        border: none;
        color: #333;
        margin: 0;
      }
    }
  }

  .send-msg {
    width: 70%;
    max-width: 1050px;
    margin: 0 auto 30px;
  }
}

.msg-avatar {
  flex-shrink: 0;

  .avatar-img {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    object-fit: cover;
    border: 2px solid #f0f0f0;
    background: white;
    padding: 2px;
  }
}

.msg-body {
  flex: 1;
  min-width: 0; // 防止内容溢出
  display: flex;
  flex-direction: column;

  .msg-role {
    font-size: 14px;
    margin-bottom: 8px;
    font-weight: bold;
  }

  .msg-content {
    font-size: 15px;
    line-height: 1.6;

    :deep(p) {
      margin: 0 !important;
      line-height: 20px;
    }
  }
}

// 状态指示器样式
.status-indicator {
  margin: 8px 0;
  padding: 8px 12px;
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 8px;

  .status-text {
    color: #0369a1;
    font-size: 14px;
    font-weight: 500;
  }

  &.paused {
    background: #fef3c7;
    border-color: #fbbf24;

    .status-text {
      color: #92400e;
    }
  }
}

// 打字指示器样式
.typing-indicator {
  display: flex;
  gap: 4px;
  margin-bottom: 8px;

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: #007bff;
    animation: typing 1.4s infinite ease-in-out;

    &:nth-child(1) {
      animation-delay: -0.32s;
    }

    &:nth-child(2) {
      animation-delay: -0.16s;
    }
  }
}

@keyframes typing {

  0%,
  80%,
  100% {
    transform: scale(0.8);
    opacity: 0.5;
  }

  40% {
    transform: scale(1);
    opacity: 1;
  }
}

// 合并 markdown-output 和 chat-response 的样式
.markdown-output {
  line-height: 1.6;
  color: #333;
  background: #f6f6f6;
  border-radius: 8px;
  flex: 1;
  overflow-y: auto;
  box-sizing: border-box;

  // 确保内容从底部开始显示
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.charts-container {
  margin-top: 16px;
}

.echart-container {
  height: 400px;
  margin: 16px 0;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  overflow: hidden;
  background-color: #fff;
  padding: 20px;
  box-sizing: border-box;
}

.error {
  color: #ff4d4f;
  padding: 10px;
  background: #fff2f0;
  border: 1px solid #ffccc7;
  border-radius: 4px;
  margin: 10px 0;
}

// Markdown 样式
:deep(.markdown-output) {

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    margin-top: 24px;
    margin-bottom: 16px;
    font-weight: 600;
    line-height: 1.25;
  }

  h1 {
    font-size: 2em;
  }

  h2 {
    font-size: 1.5em;
  }

  h3 {
    font-size: 1.25em;
  }

  h4 {
    font-size: 1em;
  }

  h5 {
    font-size: 0.875em;
  }

  h6 {
    font-size: 0.85em;
  }

  p {
    margin-bottom: 16px;
    line-height: 1.6;
  }

  ul,
  ol {
    margin-bottom: 16px;
    padding-left: 24px;
  }

  li {
    margin-bottom: 4px;
  }

  blockquote {
    margin: 16px 0;
    padding: 0 16px;
    color: #6a737d;
    border-left: 4px solid #dfe2e5;
  }

  code {
    padding: 2px 4px;
    background-color: #f6f8fa;
    border-radius: 3px;
    font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
    font-size: 0.9em;
  }

  pre {
    margin: 16px 0;
    padding: 16px;
    background-color: #f6f8fa;
    border-radius: 6px;
    overflow-x: auto;
  }

  pre code {
    padding: 0;
    background-color: transparent;
  }

  table {
    width: 100%;
    margin: 16px 0;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 8px 12px;
    border: 1px solid #dfe2e5;
    text-align: left;
  }

  th {
    background-color: #f6f8fa;
    font-weight: 600;
  }

  img {
    max-width: 100%;
    height: auto;
  }

  .code-block {
    margin: 16px 0;
    border-radius: 6px;
    overflow: hidden;
  }

  .code-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 12px;
    background-color: #f1f3f4;
    border-bottom: 1px solid #e1e4e8;
  }

  .code-lang {
    font-size: 0.9em;
    color: #586069;
    font-weight: 500;
  }

  .code-actions {
    display: flex;
    gap: 8px;
  }

  .code-btn {
    padding: 4px 8px;
    background: none;
    border: 1px solid #d1d5da;
    border-radius: 3px;
    font-size: 0.8em;
    cursor: pointer;
    transition: background-color 0.2s;
  }

  .code-btn:hover {
    background-color: #f3f4f6;
  }
}
</style>
