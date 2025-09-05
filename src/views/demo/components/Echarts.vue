<template>
  <div class="chart-wrapper">
    <div class="chart-title">
      <el-button type="primary" @click="copyChartImage">下载</el-button>
    </div>
    <div ref="chartRef" class="chart-container" :style="{ height: height }"></div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue'
import * as echarts from 'echarts'

interface Props {
  config: any
  title?: string
  height?: string
  priority?: number // 新增：渲染优先级
}

const props = withDefaults(defineProps<Props>(), {
  height: '400px',
  priority: 0
})

const chartRef = ref<HTMLElement>()
let chartInstance: echarts.ECharts | null = null
let renderAnimationFrame: number | null = null

// 优化的图表初始化函数
const initChart = async () => {
  if (!chartRef.value) return

  // 销毁现有实例
  if (chartInstance) {
    chartInstance.dispose()
  }

  // 等待一小段时间确保 DOM 完全准备好
  await new Promise(resolve => setTimeout(resolve, 10))

  // 创建新实例
  chartInstance = echarts.init(chartRef.value, undefined, {
    renderer: 'canvas',
    useDirtyRect: true, // 启用脏矩形优化
    useCoarsePointer: true // 启用粗指针优化
  })

  chartInstance.showLoading('default', { text: '加载中...' })

  // 设置配置
  if (props.config) {
    chartInstance.setOption(props.config, true)
    chartInstance.hideLoading()
  }
}

// 使用 requestAnimationFrame 的延迟渲染函数，支持优先级
const delayedInit = () => {
  if (renderAnimationFrame) {
    cancelAnimationFrame(renderAnimationFrame)
  }

  // 根据优先级设置不同的延迟帧数
  const delayFrames = Math.max(1, props.priority + 1)

  let frameCount = 0
  const renderFrame = () => {
    frameCount++
    if (frameCount >= delayFrames) {
      initChart()
    } else {
      renderAnimationFrame = requestAnimationFrame(renderFrame)
    }
  }

  renderAnimationFrame = requestAnimationFrame(renderFrame)
}

// 监听配置变化
watch(() => props.config, () => {
  if (chartInstance && props.config) {
    // 使用 requestAnimationFrame 优化渲染时机
    requestAnimationFrame(() => {
      if (chartInstance) {
        chartInstance.setOption(props.config, true)
      }
    })
  }
}, { deep: true })

// 监听窗口大小变化
const handleResize = () => {
  if (chartInstance) {
    // 使用 requestAnimationFrame 优化 resize 事件
    requestAnimationFrame(() => {
      if (chartInstance) {
        chartInstance.resize()
      }
    })
  }
}


async function copyChartImage() {
  if (!chartInstance) return

  const a = document.createElement('a')
  a.download = props.title || `chart-${Date.now()}.png`
  a.href = chartInstance.getDataURL({ pixelRatio: 2, backgroundColor: '#fff' })
  a.click()
  ElMessage.success('下载成功')
}
onMounted(() => {
  // 使用 requestAnimationFrame 延迟初始化图表
  nextTick(() => {
    delayedInit()
  })

  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  if (chartInstance) {
    chartInstance.dispose()
  }
  if (renderAnimationFrame) {
    cancelAnimationFrame(renderAnimationFrame)
  }
  window.removeEventListener('resize', handleResize)
})
</script>

<style scoped>
.chart-wrapper {
  margin: 20px 0;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  overflow: hidden;

}

.chart-title {
  padding: 12px 16px;
  background-color: #f5f7fa;
  border-bottom: 1px solid #e4e7ed;
  font-weight: 600;
  color: #303133;
  display: flex;
  justify-content: flex-end;
  margin-bottom: 20px;
}

.chart-container {
  width: 100%;
  min-height: 300px;
}
</style>
