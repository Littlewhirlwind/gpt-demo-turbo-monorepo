import { fileURLToPath, URL } from 'node:url'
import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'
import Vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import UnoCss from 'unocss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import ElementPlus from 'unplugin-element-plus/vite'
import IconsResolver from 'unplugin-icons/resolver'
import Icons from 'unplugin-icons/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import Components from 'unplugin-vue-components/vite'
import { defineConfig } from 'vite'
import Inspect from 'vite-plugin-inspect'
import { ViteMcp } from 'vite-plugin-mcp'
import { VitePWA } from 'vite-plugin-pwa'
import VueDevTools from 'vite-plugin-vue-devtools'
// https://vitejs.dev/config/
// "build": "run-p type-check \"build-only {@}\" --",
export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    port: 4001,
    open: false,
    proxy: {
      '/api': {
        // target: 'http://192.168.5.34:5008',
        // target: 'http://192.168.10.60:5008',
        target: 'http://192.168.5.83:5009',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    Vue({
      script: {
        propsDestructure: true,
        defineModel: true,
      },
      include: [/\.vue$/, /\.md$/],
    }),
    vueJsx(),
    VueDevTools(),
    AutoImport({
      imports: ['vue', 'vue-router', 'vue-i18n', '@vueuse/head', '@vueuse/core', 'pinia'],
      dts: 'src/types/auto-imports.d.ts',
      dirs: ['src/composables', 'src/stores'],
      resolvers: [ElementPlusResolver(), IconsResolver({ prefix: 'i' })],
      vueTemplate: true,
    }),
    ElementPlus({
      useSource: true,
      defaultLocale: 'zh-tw',
    }),
    Components({
      extensions: ['vue'],
      include: [/\.vue$/, /\.vue\?vue/],
      dts: 'src/types/components.d.ts',
      dirs: ['src/components'],
      directoryAsNamespace: true,
      exclude: [/[\\/]node_modules[\\/]/, /[\\/]\.git[\\/]/, /[\\/]\.nuxt[\\/]/],
      resolvers: [
        ElementPlusResolver({
          importStyle: 'sass',
        }),
        IconsResolver({ enabledCollections: ['ep'] }),
      ],
    }),
    Icons({
      autoInstall: true, // 自动安装图标库（首次使用图标时下载）
    }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico'],
      manifest: {
        name: '智能体广场',
        short_name: '智能体广场',
        theme_color: '#ffffff',
        icons: [
          {
            src: '/logo.svg',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/logo.svg',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/logo.svg',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
            },
          },
        ],
      },
    }),

    // https://github.com/antfu/vite-plugin-inspect
    // Visit http://localhost:3333/__inspect/ to see the inspector
    Inspect(),

    // https://github.com/webfansplz/vite-plugin-vue-devtools

    // https://github.com/unocss/unocss
    // see unocss.config.ts for config
    UnoCss(),

    // https://github.com/antfu/nuxt-mcp/tree/main/packages/vite-plugin-mcp
    ViteMcp(),

    VueI18nPlugin({
      runtimeOnly: true,
      compositionOnly: true,
      fullInstall: true,
      include: [`${fileURLToPath(new URL('./src/locales', import.meta.url))}/**`],
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
    extensions: [
      '.js',
      '.ts',
      '.jsx',
      '.tsx',
      '.json',
      '.d.ts', // 新增支持 .d.ts 文件缩写
    ],
  },
  css: {
    preprocessorOptions: {
      scss: {
        additionalData: `@use "@/styles/element/index.scss" as *;`,
        api: 'modern-compiler',
      },
    },
    postcss: './postcss.config.js',
  },
  // https://github.com/vitest-dev/vitest
  test: {
    environment: 'jsdom',
  },
  build: {
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      },
    },
    chunkSizeWarningLimit: 4096,
    rollupOptions: {
      output: {
        manualChunks: {
          vue: ['vue', 'vue-router', 'pinia', '@vueuse/core'],
          element: ['element-plus'],
          dayjs: ['dayjs'],
        },
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/chunks/[name].[hash].js',
        assetFileNames: 'assets/[name].[ext]',
      },
    },
    emptyOutDir: true,
  },
  assetsInclude: ['**/*.md'],
  optimizeDeps: {
    include: ['element-plus/es/components/**/style/index'],
    force: false, // 强制依赖预构建，而忽略之前已经缓存过的、已经优化过的依赖。
  },
})
