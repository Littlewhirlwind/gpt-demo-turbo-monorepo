export const useClipboard = () => {
  /**
   * 复制文本到剪贴板
   * @param text 要复制的文本
   * @param successMessage 成功提示消息
   * @param errorMessage 错误提示消息
   */
  const copyToClipboard = async (
    text: string,
    successMessage = '复制成功',
    errorMessage = '复制失败，请手动复制',
  ): Promise<boolean> => {
    try {
      // 尝试使用现代 Clipboard API
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
        ElMessage.success(successMessage)
        return true
      } else {
        // 如果不支持现代 API，使用备用方法
        return await fallbackCopyTextToClipboard(text, successMessage, errorMessage)
      }
    } catch (error) {
      console.error('复制失败:', error)
      ElMessage.error(errorMessage)
      return false
    }
  }

  /**
   * 备用复制方法 - 使用现代 API 的 Promise 包装
   */
  const fallbackCopyTextToClipboard = (
    text: string,
    successMessage: string,
    errorMessage: string,
  ): Promise<boolean> => {
    return new Promise((resolve) => {
      const textArea = document.createElement('textarea')
      textArea.value = text
      textArea.style.position = 'fixed'
      textArea.style.left = '-999999px'
      textArea.style.top = '-999999px'
      textArea.style.opacity = '0'
      document.body.append(textArea)

      try {
        textArea.focus()
        textArea.select()

        // 使用现代 API 如果可用
        if (navigator.clipboard) {
          navigator.clipboard
            .writeText(text)
            .then(() => {
              ElMessage.success(successMessage)
              resolve(true)
            })
            .catch(() => {
              // 如果现代 API 失败，尝试传统方法
              const successful = document.execCommand('copy')
              if (successful) {
                ElMessage.success(successMessage)
                resolve(true)
              } else {
                ElMessage.error(errorMessage)
                resolve(false)
              }
            })
        } else {
          // 最后的备用方案
          const successful = document.execCommand('copy')
          if (successful) {
            ElMessage.success(successMessage)
            resolve(true)
          } else {
            ElMessage.error(errorMessage)
            resolve(false)
          }
        }
      } catch {
        ElMessage.error(errorMessage)
        resolve(false)
      } finally {
        textArea.remove()
      }
    })
  }

  return {
    copyToClipboard,
  }
}
