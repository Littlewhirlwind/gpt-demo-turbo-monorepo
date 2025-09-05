export const searchProps = {
  /**
   * 是否在详情页聊天界面
   */
  detailPage: {
    type: Boolean,
    default: false,
    required: false,
  },

  /**
   * 新页面
   */
  newPage: {
    type: Boolean,
    default: false,
    required: false,
  },

  /**
   * placeholder
   */
  placeholder: {
    type: String,
    default: '请输入您的问题或任务',
    required: false,
  },

  /**
   * 搜索框类型
   * 1: 智能体应用广场 联网搜索|知识库搜索
   * 2: 搜索范围： 全网|新闻|网站偏好
   *    时间范围： 时间不限|最近一天|最近一周|最近一月|最近一年
   */
  type: {
    type: String,
    default: '1',
    required: false,
  },
  /**
   * 是否打印中
   */
  printStatus: {
    type: Boolean,
    default: false,
    required: false,
  },

  /**
   * 是否有联网搜索
   */
  enableSearch: {
    type: Boolean,
    default: true,
    required: false,
  },

  /**
   * 是否有上传文件
   */
  isFile: {
    type: Boolean,
    default: true,
    required: false,
  },
  /**
   * 知识库ID，支持多个
   */
  kbId: {
    type: Array,
    default: () => [],
    required: false,
  },

  /**
   * 智能体聊天页面
   */
  agentChat: {
    type: Boolean,
    default: false,
    required: false,
  },

  /**
   * 输入框行数
   */
  autosize: {
    type: Object,
    default: () => ({
      minRows: 1,
      maxRows: 6,
    }),
    required: false,
  },
}
