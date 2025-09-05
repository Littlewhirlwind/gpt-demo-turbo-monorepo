# ECharts 渲染优化说明

## 🚀 优化概述

本次优化解决了多个 ECharts 图表同时渲染时，第一个图表被"堵塞"的问题。通过使用 `requestAnimationFrame` 和优先级队列，确保图表按照正确的顺序渲染。

## 🔧 主要优化点

### 1. 优先级队列渲染
- 为每个图表分配递增的优先级（0, 1, 2...）
- 高优先级图表先渲染，避免被低优先级图表阻塞
- 优先级计数器在每次内容更新时自动重置

### 2. requestAnimationFrame 优化
- 使用 `requestAnimationFrame` 替代 `nextTick` 进行图表初始化
- 根据优先级设置不同的延迟帧数
- 优化配置更新和窗口大小变化的处理

### 3. ECharts 性能优化
- 启用 `useDirtyRect` 脏矩形优化
- 启用 `useCoarsePointer` 粗指针优化
- 添加 DOM 准备时间，确保渲染环境稳定

## 📊 工作原理

### 优先级分配
```typescript
// 每个图表获得递增的优先级
const chartPriority = getNextChartPriority(); // 0, 1, 2, 3...

// 传递给 EChart 组件
return h(EChart, {
  config,
  priority: chartPriority
});
```

### 延迟渲染
```typescript
// 根据优先级设置延迟帧数
const delayFrames = Math.max(1, props.priority + 1)

// 使用 requestAnimationFrame 控制渲染时机
const renderFrame = () => {
  frameCount++
  if (frameCount >= delayFrames) {
    initChart() // 实际渲染图表
  } else {
    renderAnimationFrame = requestAnimationFrame(renderFrame)
  }
}
```

## 🎯 使用效果

### 优化前
- 多个图表同时初始化，造成渲染阻塞
- 第一个图表需要等待后续图表完成 DOM 准备
- 用户体验不佳，感觉图表被"堵塞"

### 优化后
- 图表按照优先级顺序渲染
- 第一个图表优先渲染，不会被阻塞
- 整体渲染更加流畅，用户体验提升

## 🔍 调试信息

在浏览器控制台中可以看到以下日志：
```
🔄 重置图表优先级计数器
📊 图表优先级分配: 0
📊 图表优先级分配: 1
📊 图表优先级分配: 2
```

## 📝 注意事项

1. **优先级重置**：每次 Markdown 内容更新时，优先级计数器会自动重置
2. **兼容性**：`requestAnimationFrame` 在现代浏览器中支持良好
3. **性能**：延迟渲染不会影响最终渲染质量，只会优化渲染时机

## 🛠️ 技术实现

### EChart.vue 组件
- 添加 `priority` 属性支持
- 使用 `requestAnimationFrame` 控制渲染时机
- 优化 ECharts 实例配置

### Message.vue 组件
- 实现优先级计数器
- 为每个图表分配唯一优先级
- 在内容更新时重置优先级

## 🎉 总结

通过这次优化，ECharts 图表的渲染性能得到了显著提升：
- ✅ 解决了多图表渲染阻塞问题
- ✅ 提升了用户交互体验
- ✅ 保持了代码的可维护性
- ✅ 优化了浏览器渲染性能

