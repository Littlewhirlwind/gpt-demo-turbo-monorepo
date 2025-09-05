import { ContentTypeEnum } from '@/enums/http-enum'
import { useDelete, usePost } from '../request'

/**
 * 上传文件
 * params: {
 *   file: File; // 文件对象
 */
export function uploadFileApi(params?: any) {
  return usePost('/api/v1/chat/upload', params, {
    headers: {
      'Content-Type': ContentTypeEnum.FORM_DATA, // 设置为文件上传的 Content-Type
    },
  })
}

/**
 * msg上传文件
 * @param params - 上传参数
 * @param params.file - 文件内容
 * @param params.enable_search - 是否启用搜索
 * @param params.batch_id - 文件ID
 */
export interface UploadMsgFileParams {
  file: string // 文件内容
  enable_search?: boolean // 是否启用搜索
  batch_id?: string // 文件ID，逗号分隔
  urls?: string[]
}
export function uploadMsgFileApi(params: UploadMsgFileParams) {
  return usePost('/api/v1/shenneng/upload_and_process', params, {
    headers: {
      'Content-Type': ContentTypeEnum.FORM_DATA,
    },
  })
}

/**
 * msg上传文件
 * @param params - 上传参数
 * @param params.file - 文件内容
 * @param params.enable_search - 是否启用搜索
 * @param params.batch_id - 文件ID
 */
export interface UploadMsgMulFileParams {
  files: string // 文件内容
  enable_search?: boolean // 是否启用搜索
  batch_id?: string // 文件ID，逗号分隔
}
export function uploadMsgMultipleFileApi(params: UploadMsgMulFileParams) {
  return usePost('/api/v1/shenneng/upload_and_process_multiple', params, {
    headers: {
      'Content-Type': ContentTypeEnum.FORM_DATA,
    },
  })
}

/**
 * 删除文件
 */
export function delFile(fileId: string) {
  return useDelete(`/api/v1/shenneng/files/${fileId}`)
}

/**
 * 根据task_id删除文件
 * @param taskId - 任务ID
 */
export function delFileByTaskId(taskId: string) {
  return useDelete(`/api/v1/shenneng/files/${taskId}`)
}

/**
 * 根据task_id删除文件
 * @param taskId - 任务ID
 */
export function audioToWord(params: any) {
  return usePost(`/api/v1/shenneng/asr_audio`, params, {
    headers: {
      'Content-Type': ContentTypeEnum.FORM_DATA,
    },
  })
}
