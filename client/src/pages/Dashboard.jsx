import Admin from './Admin'
import { useEffect, useState } from 'react'
import { useSocket } from '../context/SocketContext'
import Brand from '../components/Brand'
import { useAuth } from '../context/AuthContext'
import Customer from './Customer'
import Worker from './Worker'

export default function Dashboard() {
  const { user, authenticate } = useAuth()
  const { socket, online } = useSocket()
  useEffect(() => {
    const accepted = ({ title }) => setToast({ message: 'Worker accepted “' + title + '”.' })
    const updated = ({ title, status }) => setToast({ message: title + ' · ' + status.toLowerCase().replaceAll('_',' ') })
    socket.on('job:accepted', accepted)
    socket.on('job:statusUpdated', updated)
    return () => {
      socket.off('job:accepted', accepted)
      socket.off('job:statusUpdated', updated)
    }
  }, [socket])
  const [toast,setToast] = useState(null)
  const notify = message => setToast({ message })
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(timer)
  }, [toast])
  return <main className="min-h-dvh bg-[#f6f9f8] pb-12">
    <header className="bg-white border-b border-teal-900/10">
      <div className="max-w-6xl mx-auto px-4 py-3 sm:p-5 flex items-center justify-between">
        <Brand />
        <span className="ml-auto mr-2 sm:mr-5 flex items-center gap-2 text-xs font-medium">
          <span className={'size-2 rounded-full ' + (online ? 'bg-emerald-500' : 'bg-amber-500')}/>
          {online ? 'Live' : 'Offline'}
        </span>
        <button className="rounded-lg border border-slate-200 px-2.5 py-2 hover:bg-slate-50" onClick={() => authenticate('logout').catch(() => notify('Sign out failed. Try again.'))}>Sign out</button>
      </div>
    </header>
    <div className="max-w-6xl mx-auto px-4 sm:px-5">
      <div className="my-6 sm:my-9">
        <p className="text-xs font-bold uppercase tracking-widest text-teal-700 mb-2">{user.role} dashboard</p>
        <h1 className="wrap-anywhere">Welcome, {user.name}</h1>
      </div>
      {user.role === 'customer' && <Customer notify={notify}/>}
      {user.role === 'worker' && <Worker user={user} notify={notify}/>}
      {user.role === 'admin' && <Admin notify={notify}/>}
    </div>
    {toast && <div role="status" className="pointer-events-none fixed z-50 top-4 sm:top-auto sm:bottom-5 text-sm font-medium wrap-anywhere text-center left-1/2 -translate-x-1/2 rounded-xl bg-teal-950 text-white px-5 py-3.5 shadow-xl w-max max-w-[90vw] sm:max-w-md">{toast.message}</div>}
  </main>
}
