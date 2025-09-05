import messages from '@intlify/unplugin-vue-i18n/messages'
import { useLocalStorage } from '@vueuse/core'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'

import { registerStore } from '@/stores'
import App from './App.vue'
import { router } from './router'
// main.ts
import { initTheme } from './utils/theme'
import 'virtual:uno.css'
import '@/styles/index.scss'
import 'element-plus/theme-chalk/src/message.scss'
import 'element-plus/theme-chalk/src/message-box.scss'
import '@unocss/reset/normalize.css'
import '@/styles/theme.scss'
import '@/assets/css/main.scss'

const app = createApp(App)
const pinia = createPinia()
pinia.use(piniaPluginPersistedstate)
app.use(pinia)
app.use(router)

registerStore()
app.use(
  createI18n({
    legacy: false,
    locale: unref(useLocalStorage('locale', 'zh')),
    messages,
  }),
)

app.mount('#app')
initTheme()
