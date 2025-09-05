export default {
  plugins: {
    'postcss-px-to-viewport': {
      unitToConvert: 'px',
      viewportWidth: 1920, // 设计稿宽度
      viewportUnit: 'vw',
      fontViewportUnit: 'vw',
      unitPrecision: 5,
      propList: ['*'],
      selectorBlackList: ['ignore-'], // 忽略某些类
      minPixelValue: 1,
      mediaQuery: true,
      replace: true,
      exclude: [],
    },
  },
}
