<template>
  <div ref="markdownContainer" class="markdown w-full">
    <component :is="vnodeTree" />
  </div>
</template>

<script setup>
import { ref, watch, h, nextTick, onBeforeUnmount } from "vue";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkGemoji from "remark-gemoji";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import EChart from "@/components/EChart.vue";
// import { ad } from '@/utils/a.js'

// 定义组件Props
const props = defineProps({
  content: {
    type: String,
    default: ''
  }
});

// 初始化unified处理链
const processor = unified()
  .use(remarkParse)
  .use(remarkBreaks)
  .use(remarkGfm, { singleTilde: false })
  .use(remarkMath)
  .use(remarkGemoji)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw);

const markdownContainer = ref(null);
const pendingImages = new Set();

/**
 * 解析echart配置
 * @param {string} code 代码内容
 * @returns {Object|null} 解析后的配置对象
 */
const parseEChartConfig = (code) => {
  try {
    if (code.trim().startsWith('{') || code.trim().startsWith('[')) {
      return JSON.parse(code);
    }
    const cleanCode = code
      .replace(/export\s+default\s*/, '')
      .replace(/module\.exports\s*=\s*/, '')
      .replace(/;\s*$/, '');

    // 使用Function构造器安全地执行代码
    const config = new Function(`return ${cleanCode}`)();
    return config;
  } catch (error) {
    console.warn('Failed to parse echart config:', error);
    return null;
  }
};

/**
 * 将hast(HTML AST)转换为Vue VNode
 * @param {Object} node hast节点
 * @returns {VNode} Vue虚拟节点
 */
const hastToVNode = (node) => {
  if (!node) return null;

  switch (node.type) {
    case "root":
      return h(
        "div",
        { class: "markdown-body" },
        node.children?.map(child => hastToVNode(child))
      );

    case "element":
      // 处理特殊元素：图片、链接、代码块等
      if (node.tagName === "img") {
        return h("img", {
          ...node.properties,
          class: "markdown-image",
          "data-processed": "false" // 标记未处理图片
        });
      }

      if (node.tagName === "a") {
        return h(
          "a",
          {
            ...node.properties,
            target: "_blank",
            rel: "noopener noreferrer"
          },
          node.children?.map(child => hastToVNode(child))
        );
      }

      // 处理代码块（包含EChart图表、Mermaid图表和数学公式）
      if (node.tagName === "pre") {
        const codeNode = node.children?.find(child => child.tagName === "code");
        if (codeNode) {
          const code = codeNode.children?.[0]?.value || '';
          const className = codeNode.properties?.className || [];

          // EChart图表处理
          if (className.some(cls => cls.includes("language-echart") || cls.includes("language-chart"))) {
            // 检查是否还在流式输出中（通过更智能的检测来判断）
            const trimmedCode = code.trim();

            // 更严格的完整性检测，避免频繁切换
            const hasOpeningBrace = trimmedCode.includes('{');
            const hasClosingBrace = trimmedCode.includes('}');
            const hasOption = trimmedCode.includes('option') || trimmedCode.includes('series') || trimmedCode.includes('xAxis') || trimmedCode.includes('yAxis');
            const isComplete = hasOpeningBrace && hasClosingBrace && hasOption && trimmedCode.length > 50;

            if (isComplete) {
              try {
                const config = parseEChartConfig(code);
                if (config && typeof config === 'object') {
                  return h(EChart, {
                    config,
                    title: "图表",
                    height: "400px"
                  });
                }
              } catch (error) {
                console.warn('EChart config parsing failed:', error);
              }
            }

            // 流式输出中显示加载动画，使用与代码块相同的样式避免闪烁
            return h("div", {
              class: "chart-loading-container",
              style: "height: 400px; display: flex; align-items: center; justify-content: center; background: #f8f9fa; border-radius: 6px; margin: 20px 0; border: 1px solid #e1e4e8;"
            }, [
              h("div", { class: "chart-loading" }, [
                h("div", { class: "loading-spinner" }),
                h("div", { class: "loading-text" }, "图表生成中...")
              ])
            ]);
          }

          // Mermaid图表处理（如果将来需要）
          if (className.some(cls => cls.includes("language-mermaid"))) {
            return h("div", {
              class: "mermaid-chart",
              innerHTML: `<div class="mermaid">${code}</div>`
            });
          }

          // 数学公式处理（简单显示）
          if (className.some(cls => cls.includes("language-math"))) {
            return h("div", {
              class: "math-block",
              innerHTML: `<code class="math-formula">${code}</code>`
            });
          }

          // 普通代码块
          const lang = className.find(cls => cls.startsWith("language-"))?.replace("language-", "") || "";
          return h("pre", { class: `code-block language-${lang}` }, [
            h("code", { class: `language-${lang}` }, code)
          ]);
        }
      }

      // 处理行内代码
      if (node.tagName === "code" && node.parent?.tagName !== "pre") {
        return h("code", { class: "inline-code" }, node.children?.map(child => hastToVNode(child)));
      }

      // 处理数学公式行内
      if (node.tagName === "span" && node.properties?.className?.includes("math")) {
        const mathContent = node.children?.[0]?.value || '';
        return h("span", {
          class: "inline-math",
          innerHTML: `<code class="math-formula">${mathContent}</code>`
        });
      }

      // 处理表格元素，添加横向滚动容器
      if (node.tagName === "table") {
        return h("div", { class: "table-container" }, [
          h("table", node.properties, node.children?.map(child => hastToVNode(child)))
        ]);
      }

      // 其他普通元素
      return h(
        node.tagName,
        node.properties,
        node.children?.map(child => hastToVNode(child))
      );

    case "text":
      return node.value.trim();

    default:
      return null;
  }
};

// 存储VNode树
const vnodeTree = ref(null);

/**
 * 处理新加载的图片
 * 核心逻辑：设置占位尺寸，渐进式加载
 */
const processNewImages = () => {
  if (!markdownContainer.value) return;

  const newImages = markdownContainer.value.querySelectorAll(
    "img:not([data-processed='true'])"
  );

  newImages.forEach(img => {
    if (pendingImages.has(img)) return;
    pendingImages.add(img);

    // 设置占位尺寸，避免布局重排
    setPlaceholderDimensions(img);

    // 处理已加载的图片
    if (img.complete) {
      handleImageLoad(img);
    } else {
      img.addEventListener("load", () => handleImageLoad(img));
      img.addEventListener("error", () => handleImageError(img));
    }
  });
};

// 设置图片占位尺寸
const setPlaceholderDimensions = (img) => {
  const containerWidth = img.parentElement.offsetWidth;
  if (img.naturalWidth > containerWidth) {
    img.style.maxWidth = "100%";
  }

  if (img.naturalWidth && img.naturalHeight) {
    const ratio = img.naturalHeight / img.naturalWidth;
    img.style.maxHeight = `${Math.min(500, containerWidth * ratio)}px`;
  }
};

// 图片加载成功处理
const handleImageLoad = (img) => {
  pendingImages.delete(img);
  img.setAttribute("data-processed", "true");
  img.classList.add("loaded");
  img.style.opacity = "1";
  img.removeEventListener("load", handleImageLoad);
  img.removeEventListener("error", handleImageError);
};

// 图片加载失败处理
const handleImageError = (img) => {
  pendingImages.delete(img);
  img.setAttribute("data-processed", "true");
  img.classList.add("load-error");
  img.style.maxHeight = "200px";
  img.removeEventListener("load", handleImageLoad);
  img.removeEventListener("error", handleImageError);
};

// 监听Markdown内容变化
watch(
  () => props.content,
  async (content) => {
    if (!content) {
      vnodeTree.value = null;
      return;
    }

    try {
      // 处理Markdown到hast再到VNode的转换

      const hast = await processor.run(processor.parse(content));
      vnodeTree.value = hastToVNode(hast);

      // 等待DOM更新后处理图片
      nextTick(processNewImages);
    } catch (error) {
      console.error('Markdown processing error:', error);
      // 显示错误信息
      vnodeTree.value = h("div", { class: "markdown-error" }, [
        h("p", "Markdown渲染出错"),
        h("pre", { class: "error-details" }, error.message)
      ]);
    }
  },
  { immediate: true }
);


</script>

<style lang="css" scoped>
.markdown {
  line-height: 1.8;
  word-break: break-word;
  color: #333;
}

.markdown img {
  /* 渐进式加载样式 */
  opacity: 0;
  transition: opacity 0.3s ease-in-out;
  max-width: 100%;
  height: auto;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.markdown img.loaded {
  opacity: 1;
}

.markdown img.load-error {
  opacity: 0.6;
  border: 2px dashed #ff4d4f;
}

.markdown a {
  color: #4285f4;
  text-decoration: none;
  transition: color 0.2s;
}

.markdown a:hover {
  color: #2962ff;
  text-decoration: underline;
}

.markdown h1,
.markdown h2,
.markdown h3 {
  margin-top: 1.5em;
  margin-bottom: 0.8em;
  line-height: 1.2;
}

.markdown p {
  margin-bottom: 1em;
}

.markdown ul,
.markdown ol {
  margin-left: 1.5em;
  margin-bottom: 1em;
}

.markdown blockquote {
  margin: 1em 0;
  padding: 0 1em;
  border-left: 4px solid #eee;
  color: #666;
}

.markdown pre {
  background-color: #f8f9fa;
  border-radius: 4px;
  padding: 1em;
  overflow-x: auto;
  margin: 1em 0;
  font-size: 0.9em;
  line-height: 1.5;
}

.markdown .code-block {
  position: relative;
  background-color: #f8f9fa;
  border: 1px solid #e1e4e8;
  border-radius: 6px;
  margin: 1em 0;
}

.markdown .code-block::before {
  content: attr(data-language);
  position: absolute;
  top: 0;
  right: 1em;
  padding: 0.25em 0.5em;
  font-size: 0.75em;
  color: #666;
  background-color: #e1e4e8;
  border-radius: 0 6px 0 6px;
}

.markdown code {
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  background-color: #f1f3f4;
  padding: 0.2em 0.4em;
  border-radius: 3px;
  font-size: 0.9em;
}

.markdown .inline-code {
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  background-color: #f1f3f4;
  padding: 0.2em 0.4em;
  border-radius: 3px;
  font-size: 0.9em;
}

.markdown table {
  width: 100%;
  border-collapse: collapse;
  margin: 1em 0;
  min-width: 100%;
  table-layout: auto;
}

/* 表格容器，支持横向滚动 */
.markdown .table-container {
  width: 100%;
  overflow-x: auto;
  margin: 1em 0;
  border-radius: 4px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.markdown .table-container table {
  margin: 0;
  min-width: 600px;
  /* 设置最小宽度，确保内容不会被压缩 */
}

.markdown th,
.markdown td {
  padding: 0.5em 0.8em;
  border: 1px solid #eee;
  text-align: left;
}

.markdown th {
  background-color: #f8f9fa;
  font-weight: 600;
}

/* 数学公式样式 */
.markdown .math-block {
  text-align: center;
  margin: 1em 0;
  padding: 1em;
  background-color: #f8f9fa;
  border-radius: 4px;
  overflow-x: auto;
}

.markdown .math-formula {
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  background-color: #f1f3f4;
  padding: 0.5em;
  border-radius: 4px;
  font-size: 0.9em;
  color: #d73a49;
}

.markdown .inline-math {
  font-size: 0.9em;
}

/* Mermaid图表样式 */
.markdown .mermaid-chart {
  text-align: center;
  margin: 1em 0;
  padding: 1em;
  background-color: #f8f9fa;
  border-radius: 4px;
}

/* 图表加载动画样式 */
.chart-loading-container {
  border: 1px solid #e1e4e8;
  transition: all 0.3s ease-in-out;
  opacity: 1;
}

.chart-loading {
  text-align: center;
}

.loading-spinner {
  width: 40px;
  height: 40px;
  border: 3px solid #e1e4e8;
  border-top: 3px solid #4285f4;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin: 0 auto 16px;
}

.loading-text {
  color: #666;
  font-size: 14px;
  font-weight: 500;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }

  100% {
    transform: rotate(360deg);
  }
}

/* 图表容器过渡动画 */
.markdown :deep(.echart-container) {
  transition: opacity 0.3s ease-in-out;
  opacity: 1;
}

/* 代码块到图表的平滑过渡 */
.markdown pre:has(code.language-echart),
.markdown pre:has(code.language-chart) {
  transition: all 0.3s ease-in-out;
}

/* 错误提示样式 */
.markdown .markdown-error {
  color: #ff4d4f;
  background-color: #fff2f0;
  border: 1px solid #ffccc7;
  padding: 1em;
  border-radius: 4px;
  margin: 1em 0;
}

.markdown .error-details {
  background-color: #fff;
  border: 1px solid #ffccc7;
  padding: 0.5em;
  border-radius: 4px;
  font-size: 0.9em;
  margin-top: 0.5em;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .markdown {
    font-size: 0.9em;
  }

  .markdown pre {
    font-size: 0.8em;
  }

  .markdown .math-block {
    font-size: 0.8em;
  }
}
</style>
