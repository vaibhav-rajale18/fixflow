import axios from 'axios'

const options = { baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api', withCredentials: true }
const auth = axios.create(options)
export const api = axios.create(options)
let accessToken, pending, generation = 0
const events = new EventTarget()

export function subscribe(callback) {
  const listener = e => callback(e.detail)
  events.addEventListener('session', listener)
  return () => events.removeEventListener('session', listener)
}
function setSession(data) {
  generation++
  accessToken = data?.accessToken
  events.dispatchEvent(new CustomEvent('session', { detail: data?.user ?? null }))
}
export async function authenticate(action, fields) {
  const { data } = await auth.post('/auth/' + action, fields)
  setSession(data)
}
export function refresh() {
  if (!pending) {
    const current = generation
    // Tabs share a single rotating cookie. Let the browser apply each replacement in order.
    const exchange = () => auth.post('/auth/refresh')
    const request = navigator.locks ? navigator.locks.request('fixflow-refresh', exchange) : exchange()
    pending = request.then(({ data }) => {
      if (current === generation) setSession(data)
    }).catch(error => {
      if (current === generation) setSession(null)
      throw error
    }).finally(() => { pending = null })
  }
  return pending
}
api.interceptors.request.use(config => {
  if (accessToken) config.headers.Authorization = 'Bearer ' + accessToken
  return config
})
api.interceptors.response.use(undefined, async error => {
  const { config, response } = error
  if (response?.status !== 401 || config.retried || !accessToken) throw error
  config.retried = true
  await refresh()
  if (!accessToken) throw error
  return api(config)
})
export const getAccessToken = () => accessToken
