import { ElMessageBox } from 'element-plus'

const client_id = '135a2744e54117ca843e5b164b4714fd'

function toAuthLogin(redirectUri?: string) {
  const redirect_uri = redirectUri || window.location.href
  return ElMessageBox.confirm('去登录', '提示', {
    confirmButtonText: '使用认证中心登录',
    type: 'info',
    showCancelButton: false,
  }).then(() => {
    const path = import.meta.env.VITE_LOGIN_OAUTH2
    window.open(
      `${path}/login?client_id=${client_id}&redirect_uri=${encodeURIComponent(redirect_uri)}`,
      '_self',
    )
  })
}

export function useAuthLogin() {
  return { toAuthLogin }
}
