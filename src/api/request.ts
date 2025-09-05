import axios from 'axios'
import { ElMessage } from 'element-plus'
import { STORAGE_AUTHORIZE_KEY, useAuthorization } from '@/composables/authorization'
import { ContentTypeEnum, RequestEnum } from '@/enums/http-enum'
import { router } from '@/router'
import type {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios'

interface ResponseBody<T = any> {
  code: number
  data?: T
  message: string
}

interface RequestConfigExtra {
  token?: boolean
  customDev?: boolean
  loading?: boolean
  oauth?: boolean
}

interface AxiosOptions<T> {
  url: string
  params?: T
  data?: T
  instance?: AxiosInstance
}

function createAxiosInstance(baseURL: string): AxiosInstance {
  const instance = axios.create({
    baseURL,
    timeout: 200000,
    headers: { 'Content-Type': ContentTypeEnum.JSON },
  })

  instance.interceptors.request.use(requestHandler as any)
  instance.interceptors.response.use(responseHandler, errorHandler)

  return instance
}

function requestHandler(config: InternalAxiosRequestConfig & RequestConfigExtra) {
  const token = useAuthorization()
  // const { toAuthLogin } = useAuthLogin()

  // 动态开发代理支持
  if (
    import.meta.env.DEV &&
    config.customDev &&
    config.baseURL === import.meta.env.VITE_APP_BASE_API &&
    import.meta.env.VITE_APP_BASE_API_DEV
  ) {
    config.baseURL = import.meta.env.VITE_APP_BASE_API_DEV
  }
  // const code = new URLSearchParams(window.location.search).get('code')
  // if (!token.value && config.token !== false && !code && !config.oauth) {
  //   await toAuthLogin()
  //   return
  // }

  if (token.value && config.token !== false) {
    config.headers.set(STORAGE_AUTHORIZE_KEY, `Bearer ${token.value}`)
  }

  // 多语言扩展点
  // config.headers.set("Accept-Language", locale.value ?? "zh-CN");

  return config
}

function responseHandler(response: AxiosResponse): any {
  return response.data
}

function errorHandler(error: AxiosError): Promise<any> {
  const token = useAuthorization()
  // const { toAuthLogin } = useAuthLogin()

  if (error.response) {
    const { data, status, statusText } = error.response as AxiosResponse<ResponseBody>
    const msg = data?.message ? data.message : statusText

    ElMessage.error(msg)

    // if (status === 401) {
    //   token.value = null
    //   const code = new URLSearchParams(window.location.search).get('code')
    //   if (!token.value && !code) {
    //     await toAuthLogin()
    //     return
    //   }
    //   return Promise.reject()
    // }
    if (status === 401) {
      token.value = null
      router.push({
        path: '/login',
        query: {
          redirect: router.currentRoute.value.fullPath,
        },
      })
    }
  }

  return Promise.reject(error)
}

// 创建多个服务实例
const instance = createAxiosInstance(import.meta.env.VITE_APP_BASE_API ?? '/')
const apiInstance = createAxiosInstance(import.meta.env.VITE_ADMIN ?? '/')
const reportInstance = createAxiosInstance(import.meta.env.VITE_REPORT ?? '/')
const testInstance = createAxiosInstance('/test')

function createRequestMethods(instance: AxiosInstance) {
  const request = <R = any, T = any>(
    method: RequestEnum,
    url: string,
    data?: T,
    config?: AxiosRequestConfig & RequestConfigExtra,
  ): Promise<ResponseBody<R>> => {
    const options = {
      url,
      method,
      ...(method === RequestEnum.GET ? { params: data } : { data }),
      ...config,
      instance,
    }
    return instancePromise<R, T>(options)
  }

  return {
    get: <R = any, T = any>(
      url: string,
      params?: T,
      config?: AxiosRequestConfig & RequestConfigExtra,
    ) => request<R, T>(RequestEnum.GET, url, params, config),
    post: <R = any, T = any>(
      url: string,
      data?: T,
      config?: AxiosRequestConfig & RequestConfigExtra,
    ) => request<R, T>(RequestEnum.POST, url, data, config),
    put: <R = any, T = any>(
      url: string,
      data?: T,
      config?: AxiosRequestConfig & RequestConfigExtra,
    ) => request<R, T>(RequestEnum.PUT, url, data, config),
    delete: <R = any, T = any>(
      url: string,
      data?: T,
      config?: AxiosRequestConfig & RequestConfigExtra,
    ) => request<R, T>(RequestEnum.DELETE, url, data, config),
    patch: <R = any, T = any>(
      url: string,
      data?: T,
      config?: AxiosRequestConfig & RequestConfigExtra,
    ) => request<R, T>(RequestEnum.PATCH, url, data, config),
    update: <R = any, T = any>(
      url: string,
      data?: T,
      config?: AxiosRequestConfig & RequestConfigExtra,
    ) => request<R, T>(RequestEnum.UPDATE, url, data, config),
    postUpload<T>(
      url: string,
      params: FormData,
      onUploadProgress?: (progressEvent: any) => void,
    ): Promise<T> {
      return instance.post(url, params, {
        headers: {
          'Content-Type': ContentTypeEnum.FORM_DATA, // 设置为文件上传的 Content-Type
        },
        onUploadProgress, // 上传进度回调
      })
    },
  }
}

function instancePromise<R = any, T = any>(
  options: AxiosOptions<T> & RequestConfigExtra,
): Promise<ResponseBody<R>> {
  const { loading, instance: customInstance } = options
  const target = customInstance ?? instance

  return new Promise((resolve, reject) => {
    target
      .request(options)
      .then((res) => resolve(res as any))
      .catch((error) => reject(error))
      .finally(() => {
        if (loading) {
          // axiosLoading.closeLoading();
        }
      })
  })
}

// 导出各服务
export const request = createRequestMethods(instance)
export const apiRequest = createRequestMethods(apiInstance)
export const reportRequest = createRequestMethods(reportInstance)
export const testRequest = createRequestMethods(testInstance)

// 保留向后兼容函数
export const useGet = request.get
export const usePost = request.post
export const usePut = request.put
export const useDelete = request.delete
export const usePatch = request.patch
export const useUpdate = request.update
