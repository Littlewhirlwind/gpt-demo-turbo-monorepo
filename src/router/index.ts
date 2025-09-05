import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useMetaTitle } from '@/composables/meta-title'
import { NProgress } from '@/config/nprogress'
import { routes } from './routes'

export const router = createRouter({
  history: createWebHistory(),
  routes: routes as RouteRecordRaw[],
  strict: true,
  scrollBehavior: () => ({ left: 0, top: 0 }),
})

router.beforeEach((to, from, next) => {
  // chat页面刷新逻辑
  const isChat = localStorage.getItem('isChat') === 'true'
  if (to.path === '/chat') {
    localStorage.setItem('isChat', 'true')
    if (isChat) {
      return next('/')
    }
  } else {
    localStorage.setItem('isChat', 'false')
  }

  // 原有的进度条逻辑
  if (!NProgress.isStarted()) {
    NProgress.start()
  }

  next()
})

router.afterEach((to) => {
  NProgress.done()
  useMetaTitle(to)
})
