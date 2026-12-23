import { createContext, useContext, useEffect, useState } from 'react'
import { authenticate, refresh, subscribe } from '../services/api'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined)
  useEffect(() => {
    const unsubscribe = subscribe(setUser)
    refresh().catch(() => {})
    return unsubscribe
  }, [])
  return <AuthContext.Provider value={{ user, authenticate, setUser }}>
    {user === undefined ? <p role="status" className="min-h-dvh flex items-center justify-center gap-3 font-medium"><span className="size-5 rounded-full border-2 border-teal-700 border-r-transparent motion-safe:animate-spin"/>Loading FixFlow…</p> : children}
  </AuthContext.Provider>
}
