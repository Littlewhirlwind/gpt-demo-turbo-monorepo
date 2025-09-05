import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'

/**
 * Base64 工具函数集
 */
export const base64Utils = {
  /**
   * 编码文本为 Base64
   * @param {string} text - 原始文本
   * @returns {string} Base64 字符串
   */
  encode(text: string) {
    try {
      // 先压缩再编码，极大缩短长度
      return compressToEncodedURIComponent(text)
    } catch (error) {
      console.error('Base64URL encode error:', error)
      return ''
    }
  },

  /**
   * 解码 Base64 为原始文本
   * @param {string} base64 - Base64 字符串
   * @returns {string} 原始文本
   */
  decode(base64: string) {
    try {
      // 先解码再解压
      return decompressFromEncodedURIComponent(base64) || ''
    } catch (error) {
      console.error('Base64URL decode error:', error)
      return ''
    }
  },

  /**
   * 将文件转换为 Base64 字符串
   * @param {File} file - 文件对象
   * @returns {Promise<string>} 纯 Base64 字符串（不含 Data URL 前缀）
   */
  // fileToBase64(file: File) {
  //   return new Promise((resolve, reject) => {
  //     const reader = new FileReader()
  //     reader.onload = (e) => {
  //       resolve(e.target?.result?.split(',')[1]) // 提取纯 Base64
  //     }
  //     reader.onerror = (error) => reject(error)
  //     reader.readAsDataURL(file)
  //   })
  // },

  /**
   * 从 Data URL 中提取 Base64
   * @param {string} dataURL - Data URL（如：data:image/png;base64,ABC123...）
   * @returns {string} 纯 Base64 字符串
   */
  dataURLToBase64(dataURL: string) {
    return dataURL.split(',')[1]
  },
}
