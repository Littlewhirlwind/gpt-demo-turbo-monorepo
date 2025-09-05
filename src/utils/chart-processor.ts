/**
 * 处理流式数据中的图表检测和解析
 */

export interface ChartData {
  id: string
  type: 'echart'
  config: any
  title?: string
}

export interface StreamProcessorState {
  accumulatedResult: string
  accumulatedThinking: string
  isInThinking: boolean
  isInChart: boolean
  chartData: string
  currentChartId: string
  hasReceivedContent: boolean
}

/**
 * 处理流式数据中的图表检测
 */
export function processStreamData(
  data: string,
  state: StreamProcessorState,
  onUpdateContent: (content: string) => void,
  onAddChart: (chart: ChartData) => void
): void {
  // 检查是否开始图表数据
  if (data.includes('echart') && !state.isInChart) {
    state.isInChart = true
    state.currentChartId = `chart-${Date.now()}-${Math.random().toString(36).slice(2)}`
    state.chartData = ''
    
    // 将 echart 之前的内容添加到结果中
    const beforeChart = data.substring(0, data.indexOf('echart'))
    if (beforeChart) {
      state.accumulatedResult += beforeChart
      onUpdateContent(state.accumulatedResult)
    }
    
    // 开始累积图表数据，包含 echart 关键字
    state.chartData += 'echart'
  } else if (state.isInChart) {
    // 检查是否结束图表数据
    if (data.includes('```')) {
      // 图表数据结束
      state.isInChart = false
      
      // 移除最后的 ```
      state.chartData = state.chartData.replace(/```$/, '').trim()
      
      try {
        // 尝试解析图表配置
        const chartConfig = JSON.parse(state.chartData)
        
        // 创建图表数据
        const chart: ChartData = {
          id: state.currentChartId,
          type: 'echart',
          config: chartConfig,
          title: chartConfig.title || '图表'
        }
        
        // 添加图表
        onAddChart(chart)
        
        // 在内容中添加图表占位符
        state.accumulatedResult += `\n<div class="chart-container" data-chart-id="${state.currentChartId}"></div>\n`
        onUpdateContent(state.accumulatedResult)
      } catch (error) {
        console.error('解析图表配置失败:', error)
        // 如果解析失败，将原始数据作为代码块显示
        state.accumulatedResult += `\n\`\`\`json\n${state.chartData}\n\`\`\`\n`
        onUpdateContent(state.accumulatedResult)
      }
      
      // 重置图表相关变量
      state.chartData = ''
      state.currentChartId = ''
    } else {
      // 继续累积图表数据
      state.chartData += data
    }
  } else {
    // 普通内容
    state.accumulatedResult += data
    onUpdateContent(state.accumulatedResult)
  }
}

/**
 * 创建初始状态
 */
export function createInitialState(): StreamProcessorState {
  return {
    accumulatedResult: '',
    accumulatedThinking: '',
    isInThinking: false,
    isInChart: false,
    chartData: '',
    currentChartId: '',
    hasReceivedContent: false
  }
}

