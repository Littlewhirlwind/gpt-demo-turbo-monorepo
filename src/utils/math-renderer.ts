// MathJax 数学公式渲染器
// 使用 MathJax 替代 KaTeX 以获得更好的兼容性

// 全局声明 MathJax
declare global {
  interface Window {
    MathJax: any
  }
}

// MathJax 配置
const mathJaxConfig = {
  tex: {
    inlineMath: [
      ['$', '$'],
      [String.raw`\(`, String.raw`\)`],
    ],
    displayMath: [
      ['$$', '$$'],
      [String.raw`\[`, String.raw`\]`],
    ],
    processEscapes: true,
    processEnvironments: true,
    // 向量和数学符号的宏定义
    macros: {
      // 向量符号
      vec: [String.raw`\overrightarrow{#1}`, 1],
      bvec: [String.raw`\boldsymbol{#1}`, 1],
      vect: [String.raw`\vec{#1}`, 1],

      // 常用向量运算
      norm: [String.raw`\left\|#1\right\|`, 1],
      abs: [String.raw`\left|#1\right|`, 1],
      dotprod: String.raw`\cdot`,
      crossprod: String.raw`\times`,

      // 常用向量
      vzero: String.raw`\vec{0}`,
      vone: String.raw`\vec{1}`,
      vi: String.raw`\vec{i}`,
      vj: String.raw`\vec{j}`,
      vk: String.raw`\vec{k}`,

      // 数学空间
      R: String.raw`\mathbb{R}`,
      C: String.raw`\mathbb{C}`,
      N: String.raw`\mathbb{N}`,
      Z: String.raw`\mathbb{Z}`,
      Q: String.raw`\mathbb{Q}`,

      // 其他常用符号
      grad: String.raw`\nabla`,
      div: String.raw`\nabla \cdot`,
      curl: String.raw`\nabla \times`,
      laplacian: String.raw`\nabla^2`,
    },
  },
  svg: {
    fontCache: 'global',
  },
  options: {
    enableMenu: false,
    skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'],
    ignoreHtmlClass: 'no-math',
  },
}

// 初始化 MathJax
let mathJaxLoaded = false
let mathJaxPromise: Promise<void> | null = null

function loadMathJax(): Promise<void> {
  if (mathJaxLoaded) {
    return Promise.resolve()
  }

  if (mathJaxPromise) {
    return mathJaxPromise
  }

  mathJaxPromise = new Promise((resolve, reject) => {
    // 如果已经加载了 MathJax，直接返回
    if (window.MathJax && window.MathJax.typesetPromise) {
      mathJaxLoaded = true
      resolve()
      return
    }

    // 设置 MathJax 配置
    window.MathJax = mathJaxConfig

    // 动态加载 MathJax
    const script = document.createElement('script')
    script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js'
    script.async = true

    script.addEventListener('load', () => {
      mathJaxLoaded = true
      resolve()
    })

    script.addEventListener('error', () => {
      console.error('Failed to load MathJax')
      reject(new Error('Failed to load MathJax'))
    })

    document.head.append(script)
  })

  return mathJaxPromise
}

// 渲染数学公式的通用函数
async function renderMath(tex: string, isDisplay = false): Promise<string> {
  try {
    await loadMathJax()

    // 确保 MathJax 已完全加载
    if (!window.MathJax || !window.MathJax.tex2svg) {
      throw new Error('MathJax not properly loaded')
    }

    // 使用 MathJax 渲染公式
    const result = window.MathJax.tex2svg(tex, {
      display: isDisplay,
      em: 16,
      ex: 8,
      containerWidth: 1200,
    })

    // 返回 SVG HTML
    return result.outerHTML
  } catch (error) {
    console.error('Error rendering math with MathJax:', error)
    const errorMsg = `Math Error: ${tex}`
    return isDisplay
      ? `<div style="color: red; padding: 0.5em; border: 1px solid red; border-radius: 4px;">${errorMsg}</div>`
      : `<span style="color: red; background-color: #fee; padding: 0.2em; border-radius: 2px;">${errorMsg}</span>`
  }
}

// 渲染行内数学公式
export async function renderInlineMath(tex: string): Promise<string> {
  return await renderMath(tex, false)
}

// 渲染块级数学公式
export async function renderDisplayMath(tex: string): Promise<string> {
  return await renderMath(tex, true)
}

// 渲染向量公式（现在使用 MathJax，不需要特殊处理）
export async function renderVectorMath(tex: string, isDisplay = false): Promise<string> {
  return await renderMath(tex, isDisplay)
}

// 检查是否包含向量符号
function hasVectorSymbols(tex: string): boolean {
  return /\\(?:vec|bvec|vect|vzero|vone|vi|vj|vk|grad|div|curl)\b/.test(tex)
}

// 同步版本的数学公式处理（用于即时渲染）
function renderMathSync(tex: string, isDisplay = false): string {
  const placeholder = isDisplay
    ? `<div class="math-display math-loading" data-tex="${encodeURIComponent(tex)}">Loading math: ${tex}</div>`
    : `<span class="math-inline math-loading" data-tex="${encodeURIComponent(tex)}">Loading: ${tex}</span>`

  // 异步渲染并替换占位符
  renderMath(tex, isDisplay)
    .then((html) => {
      const elements = document.querySelectorAll(`[data-tex="${encodeURIComponent(tex)}"]`)
      elements.forEach((el) => {
        el.outerHTML = html
      })
    })
    .catch((error) => {
      console.error('Failed to render math:', error)
      const elements = document.querySelectorAll(`[data-tex="${encodeURIComponent(tex)}"]`)
      elements.forEach((el) => {
        const errorMsg = `Math Error: ${tex}`
        el.outerHTML = isDisplay
          ? `<div style="color: red;">${errorMsg}</div>`
          : `<span style="color: red;">${errorMsg}</span>`
      })
    })

  return placeholder
}

// 处理markdown中的数学公式
export function processMathInMarkdown(text: string): string {
  // 处理块级数学公式 $$...$$ 和 \[...\]
  text = text.replaceAll(/\$\$([\s\S]*?)\$\$/g, (match, tex) => {
    const trimmedTex = tex.trim()
    const className = hasVectorSymbols(trimmedTex) ? 'math-display math-vector' : 'math-display'
    return `<div class="${className}">${renderMathSync(trimmedTex, true)}</div>`
  })

  text = text.replaceAll(/\\\[([\s\S]*?)\\\]/g, (match, tex) => {
    const trimmedTex = tex.trim()
    const className = hasVectorSymbols(trimmedTex) ? 'math-display math-vector' : 'math-display'
    return `<div class="${className}">${renderMathSync(trimmedTex, true)}</div>`
  })

  // 处理行内数学公式 $...$ 和 \(...\)
  text = text.replaceAll(/\$([^$\n]+)\$/g, (match, tex) => {
    const trimmedTex = tex.trim()
    const className = hasVectorSymbols(trimmedTex) ? 'math-inline math-vector' : 'math-inline'
    return `<span class="${className}">${renderMathSync(trimmedTex, false)}</span>`
  })

  text = text.replaceAll(/\\\((.+?)\\\)/g, (match, tex) => {
    const trimmedTex = tex.trim()
    const className = hasVectorSymbols(trimmedTex) ? 'math-inline math-vector' : 'math-inline'
    return `<span class="${className}">${renderMathSync(trimmedTex, false)}</span>`
  })

  return text
}

// 预加载 MathJax（可选，用于提升性能）
export function preloadMathJax(): Promise<void> {
  return loadMathJax()
}

// 手动渲染页面中的数学公式（用于动态内容）
export async function typesetMath(element?: HTMLElement): Promise<void> {
  try {
    await loadMathJax()
    if (window.MathJax && window.MathJax.typesetPromise) {
      await window.MathJax.typesetPromise([element || document.body])
    }
  } catch (error) {
    console.error('Error typesetting math:', error)
  }
}
