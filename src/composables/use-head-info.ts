import { computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthorization } from '@/composables/authorization'
import { useAuthLogin } from '@/composables/use-auth-login'
import { getUserInfo } from '@/utils'

function glykb(url: string) {
  window.open(url)
}

export function useHeadInfo() {
  const router = useRouter()
  const token = useAuthorization()
  const userInfo = computed<any>(() => {
    const info = getUserInfo()
    return info
  })

  function quitOut() {
    ElMessageBox.confirm('确认退出登录？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning',
      dangerouslyUseHTMLString: true,
    })
      .then(() => {
        ElMessage.success('退出登录成功')
        token.value = ''
        localStorage.removeItem('Authorization')
        localStorage.removeItem('userinfo')
        router.replace({ name: 'login' })
      })
      .catch(() => {
        // 取消删除
      })
  }

  // watch(
  //   () => token.value,
  //   async (val) => {
  //     const { toAuthLogin } = useAuthLogin()
  //     if (!val) {
  //       await toAuthLogin()
  //     }
  //   },
  //   { immediate: true },
  // )

  return {
    userInfo,
    quitOut,
    glykb,
  }
}
