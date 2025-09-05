<script setup lang="ts">
import { Header } from "@repo/ui"
import logo from "@repo/assets/svg/logo.svg"
import Left from "./components/Left.vue"

const router = useRouter()
</script>

<template>
  <div class="layout">
    <Header :logo @handle-title="router.push('/')" />
    <main class="main">
      <Left />
      <div class="layout-container">
        <router-view></router-view>
      </div>
    </main>
  </div>
</template>

<style scoped lang="scss">
.layout {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;

  .main {
    flex: 1;
    overflow: hidden;
    display: flex;

    .layout-container {
      flex: 1;
      box-sizing: border-box;
      background-color: #f1f0f0;
      overflow: hidden;
    }
  }
}

:deep(.logo-and-title) {
  font-family: PangMenZhengDao;
}
</style>
