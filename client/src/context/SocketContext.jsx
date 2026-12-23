import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { io } from 'socket.io-client'
import { api, getAccessToken, refresh } from '../services/api'
import { useAuth } from './AuthContext'

const SocketContext = createContext(null)
export const useSocket = () => useContext(SocketContext)

export function SocketProvider({ children }) {
  const { user, setUser } = useAuth()
  const [online,setOnline] = useState(false)
  const socket = useMemo(() => user?._id ? io(new URL(api.defaults.baseURL, location.origin).origin, {
    autoConnect: false,
    auth: done => done({ token: getAccessToken() })
  }) : null, [user?._id])

  useEffect(() => {
    if (!socket) return
    let active = true
    async function renew() {
      try {
        await refresh()
        if (active && getAccessToken()) socket.connect()
      } catch { /* AuthContext handles an expired refresh session. */ }
    }
    let profileRequest
    async function loadProfile() {
      profileRequest?.abort()
      const controller = new AbortController()
      profileRequest = controller
      try {
        const { data } = await api.get('/auth/me', { signal: controller.signal })
        if (active && !controller.signal.aborted) setUser(data.user)
      } catch (err) {
        if (active && err.response?.status === 403) setUser(null)
      }
    }
    socket.on('profile:changed', loadProfile)
    socket.on('connect', () => {
      setOnline(true)
      if (user.role === 'worker') loadProfile()
    })
    socket.on('disconnect', reason => {
      setOnline(false)
      if (reason === 'io server disconnect') renew()
    })
    socket.on('connect_error', error => {
      if (error.message === 'Unauthorized') renew()
    })
    socket.connect()
    return () => {
      active = false
      profileRequest?.abort()
      socket.off()
      socket.disconnect()
      setOnline(false)
    }
  }, [socket])
  return <SocketContext.Provider value={{ socket, online }}>{children}</SocketContext.Provider>
}
