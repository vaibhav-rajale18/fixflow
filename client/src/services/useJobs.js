import { useState, useEffect } from 'react'
import { api } from './api'
import { errorMessage } from './jobs'
import { useSocket } from '../context/SocketContext'

export function useJobs(path) {
  const { socket, online } = useSocket()
  const [jobs,setJobs] = useState([])
  const [error,setError] = useState('')
  const [loading,setLoading] = useState(false)
  const [version,setVersion] = useState(0)
  useEffect(() => {
    if (!path) return
    const nearby = path.startsWith('/jobs/nearby')
    let pending
    async function load() {
      pending?.abort()
      const controller = new AbortController()
      pending = controller
      try {
        const { data } = await api.get(path, { signal:controller.signal })
        if (!controller.signal.aborted) {
          setJobs(data.jobs)
          setError('')
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(errorMessage(e))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    function remove({ jobId }) {
      setJobs(current => current.filter(job => job._id !== jobId))
      load()
    }
    const handlers = nearby
      ? { 'job:removed': remove, 'job:posted': load }
      : { 'job:accepted': load, 'job:statusUpdated': load }
    handlers['jobs:ready'] = load
    for (const [event,handler] of Object.entries(handlers)) socket.on(event,handler)
    load()
    const timer = !online && setInterval(load,15000)
    return () => {
      pending?.abort()
      clearInterval(timer)
      for (const [event,handler] of Object.entries(handlers)) socket.off(event,handler)
    }
  }, [path,version,socket,online])
  useEffect(() => {
    setJobs([])
    setLoading(Boolean(path))
  }, [path])
  return { jobs,error,loading,refresh:() => setVersion(n => n + 1) }
}
