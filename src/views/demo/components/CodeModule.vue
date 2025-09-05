<template>
  <div class="code-module">
    <div class="code-header">
      <span class="language-label">{{ language }}</span>
      <button class="copy-button" @click="copyCode" :class="{ 'copied': isCopied }">
        <svg class="copy-icon" viewBox="0 0 24 24" width="12" height="12">
          <path fill="currentColor"
            d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z" />
        </svg>
        <span class="copy-text">{{ isCopied ? '已复制' : '复制代码' }}</span>
      </button>
    </div>
    <div class="code-content">
      <pre><code ref="codeElement" :class="`language-${language}`">{{ code }}</code></pre>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick, watch } from 'vue'
import hljs from 'highlight.js'
// 导入代码高亮样式
import 'highlight.js/styles/github.css'

// 定义组件Props
const props = defineProps({
  code: {
    type: String,
    required: true
  },
  language: {
    type: String,
    default: 'text'
  }
})

// 响应式数据
const codeElement = ref(null)
const isCopied = ref(false)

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

// 代码高亮
const highlightCode = () => {
  if (codeElement.value) {
    // 清除之前的高亮
    codeElement.value.innerHTML = props.code

    // 应用新的高亮
    if (props.language && props.language !== 'text') {
      try {
        const result = hljs.highlight(props.code, { language: props.language })
        codeElement.value.innerHTML = result.value
      } catch (error) {
        // 如果指定语言不支持，尝试自动检测
        const result = hljs.highlightAuto(props.code)
        codeElement.value.innerHTML = result.value
      }
    } else {
      // 自动检测语言
      const result = hljs.highlightAuto(props.code)
      codeElement.value.innerHTML = result.value
    }
  }
}

// 组件挂载后执行代码高亮
onMounted(() => {
  nextTick(() => {
    highlightCode()
  })
})

// 监听代码变化，重新高亮
watch(() => [props.code, props.language], () => {
  nextTick(() => {
    highlightCode()
  })
}, { deep: true })
</script>

<style lang="scss" scoped>
.code-module {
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

.code-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: #f8f9fa;
  border-bottom: 1px solid #e1e4e8;
  font-size: 14px;
}

.language-label {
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

.code-content {
  background: #ffffff;
  overflow-x: auto;

  pre {
    margin: 0;
    padding: 16px;
    background: transparent;
    overflow-x: auto;
    font-family: 'SFMono-Regular', 'Consolas', 'Liberation Mono', 'Menlo', monospace;
    font-size: 14px;
    line-height: 1.5;
    color: #24292f;

    code {
      background: transparent;
      padding: 0;
      border-radius: 0;
      font-family: inherit;
      font-size: inherit;
      color: inherit;
    }
  }
}

// 响应式设计
@media (max-width: 768px) {
  .code-header {
    padding: 10px 12px;
  }

  .copy-button {
    padding: 4px 8px;
    font-size: 11px;
  }

  .copy-text {
    display: none;
  }

  .code-content pre {
    padding: 12px;
    font-size: 13px;
  }
}

// 深色主题支持（可选）
@media (prefers-color-scheme: dark) {
  .code-module {
    background: #0d1117;
    border-color: #30363d;
  }

  .code-header {
    background: #161b22;
    border-bottom-color: #30363d;
  }

  .language-label {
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

  .code-content {
    background: #0d1117;

    pre {
      color: #f0f6fc;
    }
  }
}
</style>
