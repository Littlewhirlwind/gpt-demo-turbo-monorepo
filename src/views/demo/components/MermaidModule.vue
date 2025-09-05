<template>
  <div class="mermaid-module">
    <div class="mermaid-content">
      <div v-if="error" class="error-container">
        <div class="error-icon">⚠️</div>
        <div class="error-text">图表渲染失败</div>
        <div class="error-details">{{ error }}</div>
        <div class="error-actions">
          <button class="view-code-btn" @click="showRawCode = !showRawCode">
            {{ showRawCode ? '隐藏' : '查看' }}原始代码
          </button>
        </div>
        <div v-if="showRawCode" class="raw-code-container">
          <pre class="raw-code">{{ code }}</pre>
        </div>
      </div>
      <div v-else class="canvas-container">
        <!-- 画布控制栏 -->
        <div class="canvas-controls">
          <div class="zoom-controls">
            <button class="control-btn" @click="zoomOut" title="缩小">
              <svg viewBox="0 0 24 24" width="16" height="16">
                <path fill="currentColor" d="M19 13H5v-2h14v2z" />
              </svg>
            </button>
            <span class="zoom-level">{{ Math.round(scale * 100) }}%</span>
            <button class="control-btn" @click="zoomIn" title="放大">
              <svg viewBox="0 0 24 24" width="16" height="16">
                <path fill="currentColor" d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
              </svg>
            </button>
            <!-- <button class="control-btn" @click="resetView" title="重置视图">
              <svg viewBox="0 0 24 24" width="16" height="16">
                <path fill="currentColor"
                  d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
              </svg>
            </button> -->
          </div>
          <div class="drag-hint">
            <!-- <svg viewBox="0 0 24 24" width="14" height="14">
              <path fill="currentColor"
                d="M13,6V11H18V7.75L22.25,12L18,16.25V13H13V18H16.25L12,22.25L7.75,18H11V13H6V16.25L1.75,12L6,7.75V11H11V6H7.75L12,1.75L16.25,6H13Z" />
            </svg>
            拖拽移动图表 -->
            <el-dropdown>
              <el-button link>下载</el-button>

              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item @click="downloadSVG">下载 SVG</el-dropdown-item>
                  <el-dropdown-item @click="downloadPNG">下载 PNG</el-dropdown-item>
                  <el-dropdown-item @click="downloadCode">下载代码</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </div>

        <!-- 可拖拽的画布 -->
        <div ref="canvasWrapper" class="canvas-wrapper" @mousedown="startDrag" @mousemove="drag" @mouseup="endDrag"
          @mouseleave="endDrag">
          <!-- 中心点标记 -->
          <!-- <div class="center-point"></div> -->
          <div ref="mermaidContainer" class="mermaid-chart" :style="{
            transform: `translate(${translateX}px, ${translateY}px) scale(${scale})`,
            transformOrigin: 'center center'
          }"></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick, watch, onBeforeUnmount } from 'vue'
// 注意：需要先安装 mermaid 依赖: npm install mermaid
import mermaid from 'mermaid'

// 定义组件Props
const props = defineProps({
  code: {
    type: String,
    required: true
  }
})

// 响应式数据
const mermaidContainer = ref(null)
const canvasWrapper = ref(null)
const error = ref(null)
const isCopied = ref(false)
const showRawCode = ref(false)

// 画布交互状态
const scale = ref(0.4) // 初始缩放比例设为80%
const translateX = ref(0)
const translateY = ref(0)
const isDragging = ref(false)
const dragStart = ref({ x: 0, y: 0 })
const lastTranslate = ref({ x: 0, y: 0 })
const isInitialized = ref(false)

let mermaidInstance = null

// 初始化 Mermaid
const initMermaid = () => {
  if (typeof mermaid !== 'undefined') {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'default',
      securityLevel: 'loose', // 允许更宽松的语法
      themeVariables: {
        primaryColor: '#4285f4',
        primaryTextColor: '#24292f',
        primaryBorderColor: '#d1d5da',
        lineColor: '#586069',
        sectionBkgColor: '#f8f9fa',
        altSectionBkgColor: '#ffffff',
        gridColor: '#e1e4e8',
        secondaryColor: '#f3f4f6',
        tertiaryColor: '#ffffff',
        background: '#ffffff',
        mainBkg: '#ffffff',
        secondBkg: '#f8f9fa',
        tertiaryBkg: '#f3f4f6'
      },
      flowchart: {
        useMaxWidth: true,
        htmlLabels: true,
        curve: 'basis'
      },
      sequence: {
        useMaxWidth: true,
        wrap: true
      },
      gantt: {
        useMaxWidth: true
      }
    })
    mermaidInstance = mermaid
  }
}

// 检查Mermaid代码是否完整
const isMermaidCodeComplete = (code) => {
  if (!code || !code.trim()) {
    return false
  }

  let cleanCode = code.trim()

  // 移除可能的 markdown 代码块标记
  cleanCode = cleanCode.replace(/^```mermaid\s*\n?/i, '').replace(/\n?```\s*$/i, '')

  // 基本完整性检查
  const lines = cleanCode.split('\n').map(line => line.trim()).filter(line => line.length > 0)

  if (lines.length === 0) {
    return false
  }

  // 检查第一行是否包含图表类型
  const firstLine = lines[0]
  const mermaidTypes = ['graph', 'flowchart', 'sequenceDiagram', 'classDiagram', 'stateDiagram', 'erDiagram', 'journey', 'gantt', 'pie', 'gitgraph']
  const hasValidType = mermaidTypes.some(type => firstLine.toLowerCase().includes(type.toLowerCase()))

  if (!hasValidType) {
    return false
  }

  // 检查是否有未闭合的括号
  let openBrackets = 0
  let openParens = 0
  let openBraces = 0

  for (const line of lines) {
    for (const char of line) {
      if (char === '[') openBrackets++
      if (char === ']') openBrackets--
      if (char === '(') openParens++
      if (char === ')') openParens--
      if (char === '{') openBraces++
      if (char === '}') openBraces--
    }
  }

  // 如果括号不匹配，说明代码不完整
  if (openBrackets !== 0 || openParens !== 0 || openBraces !== 0) {
    return false
  }

  // 检查最后一行是否以箭头结尾（可能不完整）
  const lastLine = lines[lines.length - 1]
  if (lastLine.includes('-->') && !lastLine.includes('[') && !lastLine.includes('{') && !lastLine.includes('(')) {
    return false
  }

  return true
}

// 清理 Mermaid 代码
const cleanMermaidCode = (code) => {
  if (!code || !code.trim()) {
    return ''
  }

  let cleanCode = code.trim()

  // 移除可能的 markdown 代码块标记
  cleanCode = cleanCode.replace(/^```mermaid\s*\n?/i, '').replace(/\n?```\s*$/i, '')

  // 规范化换行符
  cleanCode = cleanCode.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  // 移除多余的空行，但保留必要的换行
  cleanCode = cleanCode.replace(/\n\s*\n/g, '\n')

  // 确保每行都有适当的内容
  const lines = cleanCode.split('\n').map(line => line.trim()).filter(line => line.length > 0)
  cleanCode = lines.join('\n')

  return cleanCode
}

// 渲染 Mermaid 图表
const renderMermaid = async () => {
  if (!mermaidContainer.value || !props.code.trim()) {
    return
  }

  // 检查代码是否完整
  if (!isMermaidCodeComplete(props.code)) {
    // 代码不完整，清除错误状态，等待完整代码
    error.value = null
    return
  }

  error.value = null

  try {
    // 清理代码
    const cleanCode = cleanMermaidCode(props.code)
    if (!cleanCode) {
      error.value = '代码内容为空'
      return
    }

    // 清除之前的内容
    mermaidContainer.value.innerHTML = ''

    // 生成唯一的 ID
    const id = `mermaid-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

    // 渲染图表
    const { svg } = await mermaid.render(id, cleanCode)

    // 将 SVG 插入到容器中
    mermaidContainer.value.innerHTML = svg

    // 调整图表大小以适应容器
    const svgElement = mermaidContainer.value.querySelector('svg')
    if (svgElement) {
      svgElement.style.maxWidth = '100%'
      svgElement.style.height = 'auto'
    }

    // 首次渲染时居中显示
    if (!isInitialized.value) {
      nextTick(() => {
        centerChart()
        isInitialized.value = true
      })
    }
  } catch (err) {
    console.error('Mermaid 渲染失败:', err)
    console.error('原始代码:', props.code)

    // 提供更友好的错误信息
    let errorMessage = '图表渲染失败'
    if (err.message) {
      if (err.message.includes('Parse error')) {
        errorMessage = 'Mermaid 语法错误，请检查图表语法'
      } else if (err.message.includes('Invalid diagram type')) {
        errorMessage = '不支持的图表类型'
      } else if (err.message.includes('Lexical error')) {
        errorMessage = '代码格式错误，请检查语法'
      } else {
        errorMessage = `渲染错误: ${err.message}`
      }
    }

    error.value = errorMessage
  }
}

// 复制代码功能
const copyCode = async () => {
  try {
    await navigator.clipboard.writeText(props.code)
    isCopied.value = true

    // 2秒后重置复制状态
    setTimeout(() => {
      isCopied.value = false
    }, 2000)
  } catch (err) {
    console.error('复制失败:', err)
    // 降级方案：使用传统的复制方法
    const textArea = document.createElement('textarea')
    textArea.value = props.code
    document.body.appendChild(textArea)
    textArea.select()
    try {
      document.execCommand('copy')
      isCopied.value = true
      setTimeout(() => {
        isCopied.value = false
      }, 2000)
    } catch (fallbackErr) {
      console.error('降级复制也失败:', fallbackErr)
    }
    document.body.removeChild(textArea)
  }
}

// 画布交互功能
const startDrag = (event) => {
  if (event.button === 0) { // 只响应左键
    isDragging.value = true
    dragStart.value = { x: event.clientX, y: event.clientY }
    lastTranslate.value = { x: translateX.value, y: translateY.value }
    event.preventDefault()
  }
}

const drag = (event) => {
  if (!isDragging.value) return

  const deltaX = event.clientX - dragStart.value.x
  const deltaY = event.clientY - dragStart.value.y

  translateX.value = lastTranslate.value.x + deltaX
  translateY.value = lastTranslate.value.y + deltaY

  event.preventDefault()
}

const endDrag = () => {
  isDragging.value = false
}


const zoomIn = () => {
  const newScale = Math.min(3, scale.value + 0.2)
  zoomToScale(newScale)
}

const zoomOut = () => {
  const newScale = Math.max(0.1, scale.value - 0.2)
  zoomToScale(newScale)
}

// 以画布中心为基准进行缩放
const zoomToScale = (newScale) => {
  if (!canvasWrapper.value) return

  const rect = canvasWrapper.value.getBoundingClientRect()
  const centerX = rect.width / 2
  const centerY = rect.height / 2

  const scaleRatio = newScale / scale.value

  // 以画布中心为基准进行缩放
  const newTranslateX = centerX - (centerX - translateX.value) * scaleRatio
  const newTranslateY = centerY - (centerY - translateY.value) * scaleRatio

  translateX.value = newTranslateX
  translateY.value = newTranslateY
  scale.value = newScale
}

const resetView = () => {
  scale.value = 0.4 // 重置到40%缩放
  nextTick(() => {
    centerChart()
  })
}

// 下载功能
const downloadSVG = () => {
  if (!mermaidContainer.value) return

  const svgElement = mermaidContainer.value.querySelector('svg')
  if (!svgElement) return

  // 克隆SVG元素以避免修改原始元素
  const clonedSvg = svgElement.cloneNode(true)

  // 设置SVG的尺寸和样式
  const rect = svgElement.getBoundingClientRect()
  clonedSvg.setAttribute('width', rect.width)
  clonedSvg.setAttribute('height', rect.height)
  clonedSvg.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`)

  // 创建SVG字符串
  const svgString = new XMLSerializer().serializeToString(clonedSvg)
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })

  // 创建下载链接
  const url = URL.createObjectURL(svgBlob)
  const link = document.createElement('a')
  link.href = url
  link.download = `mermaid-diagram-${Date.now()}.svg`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

const downloadPNG = () => {
  if (!mermaidContainer.value) return

  const svgElement = mermaidContainer.value.querySelector('svg')
  if (!svgElement) return

  try {
    // 克隆SVG元素
    const clonedSvg = svgElement.cloneNode(true)

    // 获取SVG尺寸
    const rect = svgElement.getBoundingClientRect()
    const width = Math.max(rect.width, 400) // 最小宽度400px
    const height = Math.max(rect.height, 300) // 最小高度300px

    // 设置SVG属性
    clonedSvg.setAttribute('width', width)
    clonedSvg.setAttribute('height', height)
    clonedSvg.setAttribute('viewBox', `0 0 ${width} ${height}`)

    // 创建完整的SVG字符串，包含白色背景
    const svgString = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="100%" height="100%" fill="white"/>
      ${clonedSvg.innerHTML}
    </svg>`

    // 使用data URL方式，避免跨域问题
    const svgDataUrl = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgString)))

    // 创建canvas
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    canvas.width = width * 2 // 2倍分辨率
    canvas.height = height * 2

    // 设置白色背景
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    const img = new Image()
    img.onload = () => {
      try {
        // 绘制到canvas
        ctx.scale(2, 2)
        ctx.drawImage(img, 0, 0, width, height)

        // 转换为PNG
        canvas.toBlob((blob) => {
          if (blob) {
            const link = document.createElement('a')
            link.href = URL.createObjectURL(blob)
            link.download = `mermaid-diagram-${Date.now()}.png`
            document.body.appendChild(link)
            link.click()
            document.body.removeChild(link)
            URL.revokeObjectURL(link.href)
          } else {
            console.error('无法生成PNG文件')
            // 降级方案：下载SVG
            downloadSVG()
          }
        }, 'image/png', 0.95)
      } catch (error) {
        console.error('Canvas绘制失败:', error)
        // 降级方案：直接下载SVG
        downloadSVG()
      }
    }

    img.onerror = () => {
      console.error('图片加载失败，使用SVG下载作为降级方案')
      downloadSVG()
    }

    img.src = svgDataUrl

  } catch (error) {
    console.error('PNG下载失败:', error)
    // 降级方案：直接下载SVG
    downloadSVG()
  }
}

const downloadCode = () => {
  const codeBlob = new Blob([props.code], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(codeBlob)
  const link = document.createElement('a')
  link.href = url
  link.download = `mermaid-code-${Date.now()}.txt`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// 居中显示图表
const centerChart = () => {
  if (!canvasWrapper.value || !mermaidContainer.value) return

  // 由于图表容器已经通过CSS定位在50%, 50%，我们只需要重置transform
  // 这样图表就会以画布中心为基准进行变换
  translateX.value = 0
  translateY.value = 0
}

// 组件挂载后初始化
onMounted(() => {
  nextTick(() => {
    initMermaid()
    renderMermaid()
  })
})

// 监听代码变化，重新渲染
watch(() => props.code, () => {
  nextTick(() => {
    renderMermaid()
  })
}, { deep: true })

// 组件卸载前清理
onBeforeUnmount(() => {
  if (mermaidContainer.value) {
    mermaidContainer.value.innerHTML = ''
  }
})
</script>

<style lang="scss" scoped>
.mermaid-module {
  background: #ffffff;
  border: 1px solid #e1e4e8;
  border-radius: 8px;
  margin: 16px 0;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  transition: box-shadow 0.2s ease;

  &:hover {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  }
}



.chart-label {
  color: #586069;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  font-size: 12px;
}

.copy-button {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: transparent;
  border: 1px solid #d1d5da;
  border-radius: 6px;
  color: #586069;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: inherit;

  &:hover {
    background: #f3f4f6;
    border-color: #c9d1d9;
    color: #24292f;
  }

  &:active {
    background: #e1e4e8;
  }

  &.copied {
    background: #d4edda;
    border-color: #c3e6cb;
    color: #155724;
  }
}

.copy-icon {
  flex-shrink: 0;
}

.copy-text {
  white-space: nowrap;
}

.mermaid-content {
  background: #ffffff;
  min-height: 200px;
  position: relative;
}

.canvas-container {
  background: #ffffff;
  border-radius: 4px;
  overflow: hidden;
}

.canvas-controls {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: #f8f9fa;
  border-bottom: 1px solid #e1e4e8;
  font-size: 12px;
}

.zoom-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.control-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: transparent;
  border: 1px solid #d1d5da;
  border-radius: 4px;
  color: #586069;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    background: #f3f4f6;
    border-color: #c9d1d9;
    color: #24292f;
  }

  &:active {
    background: #e1e4e8;
  }
}

.zoom-level {
  color: #586069;
  font-weight: 500;
  min-width: 40px;
  text-align: center;
}

.drag-hint {
  display: flex;
  align-items: center;
  gap: 4px;
  color: #8b949e;
  font-size: 11px;
}

.canvas-wrapper {
  position: relative;
  height: 600px;
  overflow: hidden;
  cursor: grab;
  background: #ffffff;
  background-image:
    radial-gradient(circle, #e1e4e8 1px, transparent 1px);
  background-size: 20px 20px;
  background-position: 0 0, 10px 10px;
  user-select: none; // 防止文本选择
  -webkit-user-select: none;
  -moz-user-select: none;
  -ms-user-select: none;

  &:active {
    cursor: grabbing;
  }

  // 阻止滚动事件冒泡
  &:focus {
    outline: none;
  }
}


.mermaid-chart {
  position: absolute;
  top: -200px;
  left: 0;
  transform-origin: center center;
  transition: transform 0.1s ease-out;
  // transform: translate(-50, -50%);
  padding: 20px;
  min-width: 100%;
  min-height: 100%;

  :deep(svg) {
    max-width: none;
    height: auto;
    filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.1));
  }
}


.error-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  min-height: 200px;
  text-align: center;
}

.error-icon {
  font-size: 24px;
  margin-bottom: 12px;
}

.error-text {
  color: #d73a49;
  font-size: 16px;
  font-weight: 500;
  margin-bottom: 8px;
}

.error-details {
  color: #666;
  font-size: 12px;
  max-width: 300px;
  word-break: break-word;
  margin-bottom: 12px;
}

.error-actions {
  margin-top: 12px;
}

.view-code-btn {
  padding: 6px 12px;
  background: #f3f4f6;
  border: 1px solid #d1d5da;
  border-radius: 4px;
  color: #586069;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    background: #e1e4e8;
    border-color: #c9d1d9;
  }
}

.raw-code-container {
  margin-top: 12px;
  max-width: 100%;
  overflow-x: auto;
}

.raw-code {
  background: #f8f9fa;
  border: 1px solid #e1e4e8;
  border-radius: 4px;
  padding: 12px;
  font-family: 'SFMono-Regular', 'Consolas', 'Liberation Mono', 'Menlo', monospace;
  font-size: 12px;
  line-height: 1.4;
  color: #24292f;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 200px;
  overflow-y: auto;
}


// 响应式设计
@media (max-width: 768px) {


  .copy-button {
    padding: 4px 8px;
    font-size: 11px;
  }

  .copy-text {
    display: none;
  }

  .mermaid-chart {
    padding: 16px;
  }

  .error-container {
    padding: 30px 16px;
  }

  .canvas-controls {
    padding: 6px 8px;
    flex-direction: column;
    gap: 8px;
    align-items: flex-start;
  }

  .zoom-controls {
    gap: 6px;
  }

  .control-btn {
    width: 24px;
    height: 24px;
  }

  .drag-hint {
    font-size: 10px;
  }

  .canvas-wrapper {
    height: 300px;
  }
}

// 深色主题支持
@media (prefers-color-scheme: dark) {
  .mermaid-module {
    background: #0d1117;
    border-color: #30363d;
  }



  .chart-label {
    color: #8b949e;
  }

  .copy-button {
    border-color: #30363d;
    color: #8b949e;

    &:hover {
      background: #21262d;
      border-color: #8b949e;
      color: #f0f6fc;
    }

    &.copied {
      background: #0d4429;
      border-color: #238636;
      color: #3fb950;
    }
  }

  .mermaid-content {
    background: #0d1117;
  }

  .canvas-container {
    background: #0d1117;
  }

  .canvas-controls {
    background: #161b22;
    border-bottom-color: #30363d;
  }

  .control-btn {
    border-color: #30363d;
    color: #8b949e;

    &:hover {
      background: #21262d;
      border-color: #8b949e;
      color: #f0f6fc;
    }
  }

  .zoom-level {
    color: #8b949e;
  }

  .drag-hint {
    color: #6e7681;
  }

  .canvas-wrapper {
    background: #0d1117;
    background-image:
      radial-gradient(circle, #30363d 1px, transparent 1px);
  }

  .center-point {
    background: #f85149;
    border-color: #0d1117;
  }


  .error-text {
    color: #f85149;
  }

  .error-details {
    color: #8b949e;
  }

  .view-code-btn {
    background: #21262d;
    border-color: #30363d;
    color: #8b949e;

    &:hover {
      background: #30363d;
      border-color: #8b949e;
      color: #f0f6fc;
    }
  }

  .raw-code {
    background: #161b22;
    border-color: #30363d;
    color: #f0f6fc;
  }
}

// Mermaid 图表样式优化
:deep(.mermaid) {

  .node rect,
  .node circle,
  .node ellipse,
  .node polygon {
    fill: #f8f9fa;
    stroke: #d1d5da;
    stroke-width: 2px;
  }

  .node .label {
    color: #24292f;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif;
  }

  .edgePath .path {
    stroke: #586069;
    stroke-width: 2px;
  }

  .edgeLabel {
    background-color: #ffffff;
    color: #24292f;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif;
  }

  .cluster rect {
    fill: #f3f4f6;
    stroke: #d1d5da;
    stroke-width: 2px;
  }

  .cluster .label {
    color: #24292f;
    font-weight: 600;
  }
}
</style>
