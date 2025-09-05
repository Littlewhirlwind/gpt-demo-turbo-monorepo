<script setup lang="ts">
import zhCn from 'element-plus/es/locale/lang/zh-cn'

const size = 'default'
const zIndex = 2002
const messageMax = 3
</script>

<template>
  <ElConfigProvider :size="size" :z-index="zIndex" namespace="el" :locale="zhCn" :message="{ max: messageMax }">
    <RouterView />
  </ElConfigProvider>
</template>

<style lang="scss" scoped>
.header-top {
  height: 60px;
  position: sticky;
  top: 0;
  z-index: 2005;
}
</style>
