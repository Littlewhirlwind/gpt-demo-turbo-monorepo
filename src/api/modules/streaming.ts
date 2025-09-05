import { ContentTypeEnum } from '@/enums/http-enum'

/**
 * 流式回答接口
 * @param requestData 请求数据
 * @param abortController 取消控制器
 * @returns Promise<Response>
 */
export async function streamAnswerApi(
  requestData: any,
  abortController?: AbortController,
): Promise<Response> {
  // 使用相对路径，通过Vite代理转发
  const url = '/api/api/generate_report'

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': ContentTypeEnum.JSON,
    },
    body: JSON.stringify(requestData),
    signal: abortController?.signal,
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  return response
}

/**
 * 知识库查询流式接口
 * @param requestData 请求数据
 * @param headers 请求头（包含认证信息）
 * @param abortController 取消控制器
 * @returns Promise<Response>
 */
export async function kbQueryApi(
  requestData: any,
  headers: Record<string, string>,
  abortController?: AbortController,
): Promise<Response> {
  // 使用相对路径，通过Vite代理转发
  const url = '/api/api/v1/query/'

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': ContentTypeEnum.JSON,
      ...headers,
    },
    body: JSON.stringify(requestData),
    signal: abortController?.signal,
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  return response
}

/**
 * 处理流式响应的工具函数
 * @param response fetch响应对象
 * @param onChunk 处理每个数据块的回调函数
 * @param onComplete 流结束时的回调函数
 * @param onError 错误处理回调函数
 */
export async function processStreamResponse(
  response: Response,
  onChunk: (chunk: string) => void,
  onComplete?: () => void,
  onError?: (error: Error) => void,
): Promise<void> {
  const reader = response.body?.getReader()
  if (!reader) {
    throw new Error('Failed to get response reader')
  }

  const decoder = new TextDecoder()

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      const chunk = decoder.decode(value)
      onChunk(chunk)
    }
    onComplete?.()
  } catch (error) {
    onError?.(error instanceof Error ? error : new Error('Unknown error'))
    throw error
  } finally {
    reader.releaseLock()
  }
}

/**
 * Dify 聊天接口
 * @param requestData 请求数据
 * @param headers 请求头（包含认证信息）
 * @param abortController 取消控制器
 * @returns Promise<Response>
 */
export async function difyChatApi(
  requestData: any,
  headers: Record<string, string>,
  abortController?: AbortController,
): Promise<Response> {
  // 使用相对路径，通过Vite代理转发
  const url = '/api/api/v1/dify/chat/messages'

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': ContentTypeEnum.JSON,
      ...headers,
    },
    body: JSON.stringify(requestData),
    signal: abortController?.signal,
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  return response
}

/**
 * Dify 工作流接口
 * @param requestData 请求数据
 * @param headers 请求头（包含认证信息）
 * @param abortController 取消控制器
 * @returns Promise<Response>
 */
export async function difyWorkflowApi(
  requestData: any,
  headers: Record<string, string>,
  abortController?: AbortController,
): Promise<Response> {
  // 使用相对路径，通过Vite代理转发
  const url = '/api/api/v1/dify/workflow/run'

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': ContentTypeEnum.JSON,
      ...headers,
    },
    body: JSON.stringify(requestData),
    signal: abortController?.signal,
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  return response
}

/**
 * 处理聊天流式响应的工具函数（支持多种平台）
 * @param response fetch响应对象
 * @param platformCategory 平台类型
 * @param onChunk 处理每个数据块的回调函数
 * @param onConversationId 处理会话ID的回调函数
 * @param onComplete 流结束时的回调函数
 * @param onError 错误处理回调函数
 */
export async function processChatStreamResponse(
  response: Response,
  platformCategory: string,
  onChunk: (chunk: string) => void,
  onConversationId?: (conversationId: string) => void,
  onComplete?: () => void,
  onError?: (error: Error) => void,
): Promise<void> {
  const reader = response.body?.getReader()
  if (!reader) {
    throw new Error('Failed to get response reader')
  }

  const decoder = new TextDecoder()
  let accumulatedResult = ''
  let hasReceivedContent = false

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      const chunk = decoder.decode(value)
      const lines = chunk.split('\n')

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const jsonStr = line.slice(6)
          if (jsonStr === '[DONE]') continue

          try {
            const dataObj = JSON.parse(jsonStr)

            if (platformCategory === 'dify工作流') {
              if (dataObj.data?.text) {
                if (!hasReceivedContent) {
                  hasReceivedContent = true
                }
                accumulatedResult += dataObj.data.text
              }
            } else if (platformCategory === 'dify') {
              // 处理conversation_id，可能在dataObj根级别或data级别
              if (onConversationId && (dataObj.conversation_id || dataObj.data?.conversation_id)) {
                const convId = dataObj.conversation_id || dataObj.data?.conversation_id
                onConversationId(convId)
              }
              if (dataObj.data?.answer) {
                if (!hasReceivedContent) {
                  hasReceivedContent = true
                }
                accumulatedResult += dataObj.data.answer
              }
            } else {
              // 默认shenneng平台处理
              if (dataObj.content) {
                if (!hasReceivedContent) {
                  hasReceivedContent = true
                }
                accumulatedResult += dataObj.content
              }
            }

            if (accumulatedResult) {
              onChunk(accumulatedResult)
            }
          } catch (error) {
            console.error('Error parsing JSON:', error)
          }
        }
      }
    }
    onComplete?.()
  } catch (error) {
    onError?.(error instanceof Error ? error : new Error('Unknown error'))
    throw error
  } finally {
    reader.releaseLock()
  }
}
