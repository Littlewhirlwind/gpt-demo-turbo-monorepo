const modules = import.meta.glob<{ default: any }>('./modules/**/*.ts', { eager: true })
const routes: any = []

// 加入到路由集合中
Object.keys(modules).forEach((key) => {
  const mod = modules[key].default || {}
  const modList = Array.isArray(mod) ? [...mod] : [mod]
  routes.push(...modList)
})

export { routes }
