import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import pluginVitest from '@vitest/eslint-plugin'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'

// To allow more languages other than `ts` in `.vue` files, uncomment the following lines:
// import { configureVueProject } from '@vue/eslint-config-typescript'
// configureVueProject({ scriptLangs: ['ts', 'tsx'] })
// More info at https://github.com/vuejs/eslint-config-typescript/#advanced-setup

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{ts,mts,tsx,vue}'],
  },

  globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/coverage/**']),

  pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,

  {
    ...pluginVitest.configs.recommended,
    files: ['src/**/__tests__/*'],
  },
  skipFormatting,
  {
    rules: {
      'vue/no-unused-vars': 'warn', // 未使用变量改为警告
      'no-duplicate-imports': 'off',
      // TypeScript 相关
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/ban-ts-comment': 'warn',

      // Vue 相关
      'vue/multi-word-component-names': 'off',
      'vue/no-mutating-props': 'error',
      'vue/no-unused-components': 'warn',
      'vue/no-template-shadow': 'warn',
      'vue/require-default-prop': 'off',
      'vue/script-setup-uses-vars': 'error',

      // 通用 JS/TS 规则
      'no-console': 'warn',
      'no-debugger': 'warn',
      'no-unused-vars': 'off', // 交给 @typescript-eslint 管
      'prefer-const': 'warn',
      eqeqeq: ['error', 'always'],
      'no-var': 'error',
      'object-shorthand': ['error', 'always'],

      // 风格类规则
      'comma-dangle': ['error', 'always-multiline'],
      semi: ['error', 'never'],
      quotes: ['error', 'single'],
      'perfectionist/sort-imports': 'off',
      'format/sort-package-json': 'off',
    },
  },
)
