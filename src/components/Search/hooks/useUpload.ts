import { delFile, delFileByTaskId, uploadMsgMultipleFileApi } from '@/api/modules/upload'
import { generateUUID } from '@/utils/uuid'
import type { UploadFile, UploadStatus } from 'element-plus'

export function useUpload() {
  const fileList = ref<UploadFile[]>([])
  const pendingFiles = ref<File[]>([])
  const batchId = generateUUID()
  const uploadTimer = ref<NodeJS.Timeout | null>(null)

  const MAX_FILE_SIZE_MB = 100
  const MAX_FILE_COUNT = 3
  const DELAY = 500

  // === 工具函数 ===
  const formatSize = (size = 0) => {
    if (size < 1024) return `${size} B`
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
    return `${(size / 1024 / 1024).toFixed(1)} MB`
  }

  const findFileIndex = (uid: string) => fileList.value.findIndex((file) => file.uid === uid)

  const updateFileStatus = (uid: string, status: UploadStatus, percentage = 0) => {
    const index = findFileIndex(uid)
    if (index !== -1) {
      fileList.value[index].status = status
      fileList.value[index].percentage = percentage
    }
  }

  const buildUploadFile = (file: File): UploadFile => ({
    name: file.name,
    uid: (file as any).uid || generateUUID(),
    status: 'ready',
    percentage: 0,
    size: file.size,
  })

  // === 上传前 ===
  const beforeUpload = (file: File) => {
    const isValid = file.size / 1024 / 1024 < MAX_FILE_SIZE_MB
    if (!isValid) ElMessage.error(`文件大小不能超过 ${MAX_FILE_SIZE_MB}MB`)
    return isValid
  }

  const handleExceed = (files: File[], existing: UploadFile[]) => {
    ElMessage.warning(
      `当前限制选择 ${MAX_FILE_COUNT} 个文件，本次选择了 ${files.length} 个文件，共选择了 ${files.length + existing.length} 个文件`,
    )
  }

  const beforeRemove = (file: UploadFile) => ElMessageBox.confirm(`确定移除 ${file.name}？`)

  const handlePreview = (file: UploadFile) => {
    const url = (file.response as any)?.url || (file as any).url || file.name
    if (url?.includes('batch')) {
      // 预留：构造实际预览地址
      console.log('batch 预览:', url)
    } else {
      window.open(url, '_blank')
    }
  }

  // === 删除文件 ===
  const handleRemove = async (file: UploadFile) => {
    const index = findFileIndex(file.uid)
    if (index === -1) return

    // 优先使用 task_id 删除文件
    const taskId = (file as any).task_id || (file.response as any)?.task_id
    if (taskId) {
      try {
        await delFileByTaskId(taskId)
        ElMessage.success(`文件 ${file.name} 删除成功`)

        // 清除当前文件的 task_id
        delete (file as any).task_id
        if (file.response) {
          delete (file.response as any).task_id
        }
      } catch (error) {
        ElMessage.error(`删除失败: ${(error as any).message || '未知错误'}`)
        return // 删除失败时不移除文件列表中的项
      }
    } else {
      // 回退到使用 batch_id 删除（兼容旧版本）
      const fileId =
        (file as any).batch_id || (file.response as any)?.batch_id || (file.response as any)?.url
      if (fileId) {
        try {
          await delFile(fileId)
          ElMessage.success(`文件 ${file.name} 删除成功`)
        } catch (error) {
          ElMessage.error(`删除失败: ${(error as any).message || '未知错误'}`)
          return // 删除失败时不移除文件列表中的项
        }
      }
    }

    // 只有删除成功后才从列表中移除
    fileList.value.splice(index, 1)
    console.log('==', fileList.value)

    pendingFiles.value = pendingFiles.value.filter((f) => (f as any).uid !== file.uid)
    if (!pendingFiles.value.length && uploadTimer.value) {
      clearTimeout(uploadTimer.value)
      uploadTimer.value = null
    }
  }

  // === 自定义上传 ===
  const customUpload = ({ file, onSuccess, onError }: any) => {
    try {
      const uid = file.uid
      if (findFileIndex(uid) === -1) {
        fileList.value.push(buildUploadFile(file))
      }
      pendingFiles.value.push(file)
      if (uploadTimer.value) clearTimeout(uploadTimer.value)

      uploadTimer.value = setTimeout(() => {
        batchUpload()
      }, DELAY)

      onSuccess({ message: '文件加入上传队列' })
    } catch (error) {
      onError(error)
    }
  }

  // === 批量上传 ===
  const batchUpload = async () => {
    if (!pendingFiles.value.length) return
    const enable_search = localStorage.getItem('use_web') || 'false'
    pendingFiles.value.forEach((file) => {
      updateFileStatus((file as any).uid, 'uploading')
    })

    const form = new FormData()
    pendingFiles.value.forEach((file) => form.append('files', file))
    form.append('enable_search', enable_search)
    form.append('batch_id', batchId)

    try {
      const res = await uploadMsgMultipleFileApi(form as any)
      const { batch_id, task_ids, ...rest } = res || {}
      console.log('res', res)

      // 按文件上传顺序分配对应的task_id
      let taskIndex = 0
      fileList.value.forEach((file) => {
        if (pendingFiles.value.some((p) => (p as any).uid === file.uid)) {
          file.status = 'success'
          file.percentage = 100
          file.response = { batch_id, task_ids, ...rest }
          ;(file as any).batch_id = batch_id
          // 为每个文件分配对应索引的task_id
          ;(file as any).task_id = task_ids && task_ids[taskIndex] ? task_ids[taskIndex] : null
          file.url = batch_id
          taskIndex++
        }
      })
      console.log('====', fileList.value)

      pendingFiles.value = []
    } catch (error) {
      ElMessage.error(`上传失败: ${(error as any).message || '未知错误'}`)
      pendingFiles.value.forEach((file) => updateFileStatus((file as any).uid, 'error'))
    }
  }

  // === 上传成功回调 ===
  const handleSuccess = (response: any, file: UploadFile) => {
    console.log('上传成功:', response, file)
  }

  // === 上传失败回调 ===
  const handleError = (error: any, file: UploadFile) => {
    console.error('上传失败:', error, file)
    ElMessage.error(`文件 ${file.name} 上传失败`)
  }

  // === 辅助函数 ===
  const clearAllTaskIds = () => {
    fileList.value.forEach((file) => {
      delete (file as any).task_id
      if (file.response) delete (file.response as any).task_id
    })
  }

  const getAllValidTaskIds = () => {
    const ids: string[] = []
    fileList.value.forEach((file) => {
      const taskId = (file as any).task_id || (file.response as any)?.task_id
      if (taskId) ids.push(taskId)
    })
    return ids
  }

  const debugFileList = () => {
    console.table(fileList.value)
    console.log('Pending:', pendingFiles.value)
    return {
      files: fileList.value,
      pending: pendingFiles.value,
      taskIds: getAllValidTaskIds(),
    }
  }

  return {
    fileList,
    pendingFiles,
    beforeUpload,
    beforeRemove,
    handleExceed,
    handlePreview,
    handleRemove,
    handleSuccess,
    handleError,
    customUpload,
    batchUpload,
    clearAllTaskIds,
    getAllValidTaskIds,
    formatSize,
    debugFileList,
  }
}
