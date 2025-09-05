import { REDIRECT_PATH } from '../redirect'
import type { RouteRecordRaw } from 'vue-router'
import Layout from '@/layout/index.vue'
/**
 * 页面路由配置
 * @description 上、左、右
 * @module pages
 */
export const defaultPages = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/home/index.vue'),
    meta: { title: '深能AI智能助手' },
  },
  {
    path: '/chat',
    name: 'chat',
    component: () => import('@/views/chat/index.vue'),
    meta: { title: '深能AI智能助手' },
  },
  {
    path: '/demo',
    name: 'demo',
    component: () => import('@/views/demo/index.vue'),
    meta: { title: '深能AI智能助手' },
  },
]

//routes
const menuPages = [
  {
    path: '/',
    name: '',
    redirect: REDIRECT_PATH,
    component: Layout,
    children: defaultPages,
  },
]
export default menuPages as RouteRecordRaw[]
