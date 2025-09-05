<script setup lang="ts">
import { Close, Document, Promotion, VideoPause, VideoPlay } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  createConversationApi,
  generateAnswerApi,
  type GenerateAnswerParams,
} from '@/api/modules/chat'
import { uploadFileApi } from '@/api/modules/upload'
import appStore from '@/stores'
import { searchParams } from '@/stores/search-content'
import eventBus from '@/utils/event-bus'
import { generateUUID } from '@/utils/uuid'
import type { SearchParamsType } from '@/types/business'
import { useUpload } from '../hooks/useUpload'
import AudioWaveform from './AudioWaveform.vue'
import { searchProps } from './props'
import type { UploadFile, UploadStatus } from 'element-plus'

defineOptions({
  name: 'ChatSearch',
})

const props = defineProps(searchProps)
const emit = defineEmits(['sendMsg', 'stopOutput'])
const loading = defineModel('loading', { type: Boolean, default: false, required: false })
const chatValue = ref('2025年深圳能源资源综合开发有限公司的信息？以及该公司环保板块的应收账款周转率是多少？')
// const router = useRouter()
const recordingTimeout = ref<number | null>(null)
const useWeb = localStorage.getItem('use_web')
const router = useRouter()
const route = useRoute()
const formData = reactive({
  use_web: useWeb ? JSON.parse(useWeb) : false,
  file_path: [] as string[],
}) as SearchParamsType
const audioWaveformRef = ref()

const {
  fileList,
  beforeUpload,
  formatSize,
  handlePreview,
  handleRemove,
  beforeRemove,
  handleExceed,
  handleSuccess,
  handleError,
  customUpload,
  getAllValidTaskIds,
} = useUpload()

// 判断是否有输入内容（文本或文件）
const hasInput = computed(() => {
  return chatValue.value.trim().length > 0
})

// 检查是否所有文件都上传完成
const allFilesUploaded = computed(() => {
  if (fileList.value.length === 0) return true
  return fileList.value.every(
    (file) => file.status !== 'uploading' && (!file.percentage || file.percentage >= 100),
  )
})

/**
 * 发送消息
 */
async function sendMessage() {
  if (loading.value) {
    return
  }
  let params = {
    query: chatValue.value.trim().replaceAll(/[\r\n]+/g, ' '),
    id: generateUUID()
  } as any
  if (!props.detailPage) {
    // 保存参数到store，供聊天页面使用
    const searchStore = searchParams()
    searchStore.setContent(params)
    eventBus.emit('conversation-created')
    router.push({
      path: `/chat`,
    })
  } else {
    emit('sendMsg', params)
  }
  chatValue.value = ''
}

// 联网搜索
function onlineSearch() {
  formData.use_web = +!formData.use_web
  localStorage.setItem('use_web', JSON.stringify(formData.use_web))
}

// 组件销毁时清理
onBeforeUnmount(() => {
  if (recordingTimeout.value) {
    clearTimeout(recordingTimeout.value)
  }
})

// 监听文件列表变化
watch(
  () => fileList.value,
  (_newFiles) => {
    formData.file_path = _newFiles?.map((item) => item.url) as string[]
  },
  { deep: true },
)

/**
 * 开始录音
 */
const recording = ref(false)
async function play() {
  recording.value = true
  await nextTick()
  audioWaveformRef.value?.handleStartRecording()
}

/**
 * 停止录制
 */
function stopRecorder() {
  audioWaveformRef.value?.handleStopRecording()
  recording.value = false
}

/**
 * 处理回车键事件
 */
function handleEnterKey() {
  // 如果正在加载中，则不处理回车键
  if (loading.value) {
    return
  }
  sendMessage()
}

/**
 * 处理音频转文字的结果
 */
function handleAudioText(text: string) {
  // 将语音转换的文字拼接到输入框中
  if (text.trim()) {
    chatValue.value = chatValue.value ? `${chatValue.value} ${text}` : text
  }
}
</script>

<template>
  <div class="input-container">
    <ElForm :model="formData">
      <ElFormItem v-if="fileList.length > 0">
        <div class="upload-progress-container">
          <div class="file-list-card">
            <div v-for="file in fileList" :key="file.uid" class="file-card">
              <ElButton v-if="file.status !== 'uploading' && (!file.percentage || file.percentage >= 100)" circle link
                class="del-file" type="primary" @click="handleRemove(file)">
                <ElIcon>
                  <Close />
                </ElIcon>
              </ElButton>
              <div class="file-icon">
                <ElIcon>
                  <Document style="transform: scale(1.5)" />
                </ElIcon>
                <template v-if="file.status === 'uploading' || (file.percentage && file.percentage < 100)">
                  <span class="file-progress">{{ Math.round(file.percentage || 0) }}%</span>
                </template>
              </div>
              <div class="file-info">
                <div class="file-name">
                  {{ file.name }}
                </div>
                <div class="file-meta">
                  <span>文件</span>
                  <span>{{ formatSize(file.size) }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ElFormItem>
      <el-form-item>
        <ElInput v-model="chatValue" resize="none" type="textarea" :autosize="autosize" :placeholder="placeholder"
          class="custom-input-textarea" @keypress.enter.prevent="handleEnterKey" />
      </el-form-item>
      <div class="input-oper-fn">
        <ElRow>
          <!-- <template v-if="!kbId?.length">
            <ElUpload
              v-if="isFile"
              v-model:file-list="fileList"
              class="upload-demo"
              :http-request="customUpload"
              multiple
              :before-upload="beforeUpload"
              :on-preview="handlePreview"
              :on-remove="handleRemove"
              :before-remove="beforeRemove"
              :on-success="handleSuccess"
              :on-error="handleError"
              :limit="3"
              :on-exceed="handleExceed"
              :show-file-list="false"
            >
              <el-button class="up-icon" round>
                <span circle class="upload-btn"> + </span> 上传文档
              </el-button>
            </ElUpload>

            <ElButton
              v-if="enableSearch"
              :round="true"
              :type="formData.use_web ? 'primary' : ''"
              class="ml-3"
              @click="onlineSearch"
            >
              联网搜索
            </ElButton>
          </template> -->
        </ElRow>
        <ElRow class="action-buttons">
          <!-- 暂停输出按钮 - 正在输出时显示 -->
          <ElButton v-if="loading" type="warning" circle @click="emit('stopOutput')">
            <ElIcon style="transform: scale(1.2)">
              <svg t="1746783672476" class="icon" viewBox="0 0 1024 1024" version="1.1"
                xmlns="http://www.w3.org/2000/svg" p-id="13565" width="32" height="32">
                <path
                  d="M512 936a424.1 424.1 0 0 1-165.05-814.66 424.1 424.1 0 0 1 330.1 781.33A421.38 421.38 0 0 1 512 936z m0-768c-189.68 0-344 154.32-344 344s154.32 344 344 344 344-154.32 344-344-154.32-344-344-344z"
                  fill="#ffffff" p-id="13566" />
                <path
                  d="M349.75 349.75m57.15 0l210.2 0q57.15 0 57.15 57.15l0 210.2q0 57.15-57.15 57.15l-210.2 0q-57.15 0-57.15-57.15l0-210.2q0-57.15 57.15-57.15Z"
                  fill="#ffffff" p-id="13567" />
              </svg>
            </ElIcon>
          </ElButton>
          <!-- 语音按钮 - 不在加载状态时显示 -->
          <!-- <ElButton v-if="!loading" circle @click="play">
            <img class="h5 w5" src="@/assets/images/voice-icon.png" alt="" />
          </ElButton> -->

          <!-- 发送按钮 - 有输入内容且不在录音状态且不在加载状态时显示 -->
          <ElButton v-if="!recording && !loading" :disabled="!hasInput || !allFilesUploaded" type="warning" circle
            :icon="Promotion" @click="sendMessage" />
        </ElRow>
      </div>
    </ElForm>
    <div v-if="recording" class="voice-box">
      <AudioWaveform ref="audioWaveformRef" v-model="recording" @audio-text="handleAudioText" />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './index.scss';
</style>
