import { agentData } from './agent-data'
import { breadcrumb } from './breadcrumb'
import { counter } from './counter'
import { useKnowledgeBaseStore } from './knowledge-base'
import { searchParams } from './search-content'
import { userinfo } from './userinfo'

const appStore: any = {}

/**
 * 注册app状态库
 */
export function registerStore() {
  appStore.counter = counter()
  appStore.searchParams = searchParams()
  appStore.userInfo = userinfo()
  appStore.breadcrumb = breadcrumb()
  appStore.agentData = agentData()
  appStore.knowledgeBase = useKnowledgeBaseStore()
}

export default appStore
