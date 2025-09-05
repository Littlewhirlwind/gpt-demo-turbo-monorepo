<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  name: string
  size?: number
}>()

const iconStyle = computed(() => ({
  fontSize: `${props.size || 20}px`,
  width: `${props.size || 20}px`,
  height: `${props.size || 20}px`,
}))
</script>

<template>
  <ElIcon :style="iconStyle">
    <component :is="name" />
  </ElIcon>
</template>

<style scoped>
.el-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
</style>
