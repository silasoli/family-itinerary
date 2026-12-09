import Axios, { type AxiosError } from 'axios'

import { notifyUnauthorized } from './token-store'

const api = Axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_BASE_URL,
  // Without a limit, a request lost on a weak signal spins forever. The day's
  // PDF is built inside the request, so this leaves it room.
  timeout: 30_000,
})

// On these routes a 401 means a wrong or expired code, which the form shows.
// Anywhere else it means the session is gone.
const LOGIN_PATHS = ['/session/otp', '/session/login']

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const url = error.config?.url ?? ''

    if (error.response?.status === 401 && !LOGIN_PATHS.includes(url)) {
      notifyUnauthorized()
    }

    return Promise.reject(error)
  },
)

export function setAuthToken(token: string | null) {
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`
  } else {
    delete api.defaults.headers.common['Authorization']
  }
}

export default api
