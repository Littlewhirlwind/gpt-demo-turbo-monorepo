<script setup lang="ts">
import { Check, Close, Loading } from '@element-plus/icons-vue'
import WaveSurfer from 'wavesurfer.js'
import RecordPlugin from 'wavesurfer.js/dist/plugins/record.esm.js'
import { audioToWord } from '@/api/modules/upload'
import type { WaveSurferOptions } from 'wavesurfer.js'

const containerRef = ref<HTMLDivElement | null>(null)
let waveSurfer: WaveSurfer | null = null
let record: ReturnType<typeof RecordPlugin.create> | null = null

const isRecording = ref(false)
const recording = defineModel({ type: Boolean, default: false })
const isProcessing = ref(false) // 添加处理状态
const recordedAudioUrl = ref<string>('') // 添加录制音频的URL

// 定义 emit 事件
const emit = defineEmits<{
  audioText: [text: string]
}>()

onMounted(() => {
  const options: WaveSurferOptions = {
    container: containerRef.value!,
    height: 50,
    waveColor: '#F28E2C',
    progressColor: '#F28E2C',
    barGap: 2,
    barWidth: 3,
    barHeight: 30,
    barRadius: 6,
    cursorWidth: 0,
    minPxPerSec: 1,
    duration: 80,
  }

  waveSurfer = WaveSurfer.create(options)

  // ✅ 使用 registerPlugin 并获取返回值，移除不存在的 scroll 属性
  record = waveSurfer.registerPlugin(
    RecordPlugin.create({
      renderRecordedAudio: false,
      continuousWaveform: false,
    }),
  )

  record.on('record-end', (blob: Blob) => {
    const url = URL.createObjectURL(blob)
    console.log('录制音频 URL:', url)
    // 保存录制音频URL用于播放
    recordedAudioUrl.value = url
    // 存储 blob 用于后续上传
    if (stop.value) return
    uploadAudioBlob(blob)
  })
})

onBeforeUnmount(() => {
  waveSurfer?.destroy()
  // 清理音频URL避免内存泄漏
  if (recordedAudioUrl.value) {
    URL.revokeObjectURL(recordedAudioUrl.value)
  }
})

const handleStartRecording = async () => {
  stop.value = false
  if (record) {
    try {
      await record.startRecording()
      isRecording.value = true
    } catch (error: any) {
      const msg = error?.message || '录音启动失败，请检查麦克风权限或设备。'
      ElMessage.error(msg)
    }
  }
}

const handleStopRecording = async () => {
  if (record) {
    await record.stopRecording()
    isRecording.value = false
  }
}

// 上传音频数据并获取文字
async function uploadAudioBlob(audioBlob: Blob) {
  try {
    // 基本检查：确保音频数据不为空
    if (audioBlob.size === 0) {
      ElMessage.warning('录音数据为空，请重新录音')
      closeVoice()
      return
    }

    console.log('上传音频数据:', audioBlob.size, 'bytes,', audioBlob.type)

    const formData = new FormData()
    formData.append('audio', audioBlob, 'recording.webm')

    const response = await audioToWord(formData)

    // 根据ResponseBody结构访问返回的文字数据
    const text = response?.data?.text || response?.data || ''

    if (text) {
      console.log('语音转文字成功:', text)
      // 通过 emit 将文字传递给父组件
      emit('audioText', text)
      ElMessage.success('语音转文字成功')
    } else {
      ElMessage.warning('未识别到语音内容，请重新录音')
    }
  } catch (error: any) {
    ElMessage.error(`语音转文字失败: ${error.message || '未知错误'}`)
    console.error('音频转文字失败:', error)
  } finally {
    // 无论成功失败，接口调用完成后都关闭录音界面
    closeVoice()
    isProcessing.value = false
  }
}

//关闭录音
function closeVoice() {
  handleStopRecording()
  recording.value = false
  // 清理音频URL
  if (recordedAudioUrl.value) {
    URL.revokeObjectURL(recordedAudioUrl.value)
    recordedAudioUrl.value = ''
  }
}

// 处理关闭按钮点击事件（直接关闭，不上传）
const stop = ref(false)
function handleClose() {
  stop.value = true
  closeVoice()
  isProcessing.value = false
}

// 处理确认按钮点击事件
function handleConfirm() {
  if (isProcessing.value) return

  isProcessing.value = true

  // 停止录音，音频上传和界面关闭会在 uploadAudioBlob 中处理
  handleStopRecording()
}

defineExpose({ handleStartRecording, handleStopRecording })
</script>

<template>
  <div class="audio-wave-form">
    <!-- <div class="audio-info">
      <audio v-if="recordedAudioUrl" :src="recordedAudioUrl" controls class="audio-player"></audio>
    </div> -->
    <div ref="containerRef" class="waveform-container"></div>
    <div class="opers">
      <el-button circle text :disabled="isProcessing" @click="handleClose">
        <el-icon><Close /></el-icon>
      </el-button>
      <el-button circle text :disabled="isProcessing" @click="handleConfirm">
        <el-icon :class="{ spinning: isProcessing }">
          <Loading v-if="isProcessing" />
          <Check v-else />
        </el-icon>
      </el-button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.audio-wave-form {
  display: flex;
  flex-direction: column;
  height: 100%;
  justify-content: space-between;
  padding: 20px 20px 10px 20px;
  box-sizing: border-box;

  .audio-info {
    margin-bottom: 15px;

    .audio-player {
      width: 100%;
      height: 30px;
    }
  }

  .waveform-container {
    width: 100%;
    height: 50px;
    overflow: hidden;
    position: relative;
  }
  .opers {
    display: flex;
    justify-content: flex-end;
    align-items: center;
  }
}

// 添加转动动画
.spinning {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
