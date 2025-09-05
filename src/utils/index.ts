import appStore from '@/stores'

export function debounce<F extends (...args: any[]) => any>(
  func: F,
  delay: number,
): (...args: Parameters<F>) => void {
  let timeoutId: ReturnType<typeof setTimeout>
  return function (...args: Parameters<F>) {
    if (timeoutId) {
      clearTimeout(timeoutId)
    }
    timeoutId = setTimeout(() => {
      func(...args)
    }, delay)
  }
}

// 设置面包屑
export function setBreadcrumb() {
  return appStore.breadcrumb.setBreadcrumb
}

// 获取
export function getBreadcrumbList() {
  const { getBreadcrumb } = appStore.breadcrumb
  const breadcrumbState = getBreadcrumb()
  if (typeof window !== 'undefined') {
    return breadcrumbState || localStorage.getItem('breadcrumb')
  }
  return breadcrumbState || null
}

// 用户信息
export function setUserInfo(data: any) {
  return appStore.userInfo.setUserData(data)
}

// 获取
export function getUserInfo() {
  const userinfo = appStore.userInfo.getUserData()
  if (typeof window !== 'undefined') {
    return userinfo || localStorage.getItem('userInfo')
  }
  return userinfo || null
}

export function generateUniqueId(): string {
  const timestamp = Date.now() // 当前时间戳
  const randomNum = Math.floor(Math.random() * 1000000) // 生成一个随机数
  return `${timestamp}${randomNum}` // 拼接成唯一 ID
}

//设置agent数据
export function setAgent(data: any) {
  return appStore.agentData.setAgentData(data)
}

// 获取
export function getAgent() {
  const { getAgentData } = appStore.agentData
  const agent = getAgentData()
  if (typeof window !== 'undefined') {
    return agent || localStorage.getItem('agent-data')
  }
  return agent || null
}
