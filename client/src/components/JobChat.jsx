import { useEffect, useRef, useState } from 'react'
import { MessageCircle, Send, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import { api } from '../services/api'

function merge(previous, incoming) {
  const messages = new Map(previous.map(m => [m._id,m]))
  for (const message of incoming) messages.set(message._id,message)
  return [...messages.values()].sort((a,b) => a.createdAt.localeCompare(b.createdAt) || a._id.localeCompare(b._id))
}

export default function JobChat({ job }) {
  const { user } = useAuth()
  const { socket, online } = useSocket()
  const [open,setOpen] = useState(false)
  const [unread,setUnread] = useState(0)
  const [messages,setMessages] = useState([])
  const [draft,setDraft] = useState('')
  const [sending,setSending] = useState(false)
  const [typing,setTyping] = useState(false)
  const [error,setError] = useState('')
  const [retry,setRetry] = useState(0)
  const dialog = useRef()
  const end = useRef()
  const lastTyped = useRef(0)
  const jobId = job._id
  const peer = user.role === 'worker' ? 'Customer' : 'Worker'

  useEffect(() => {
    let timer
    function incoming(message) {
      if (message.job !== jobId) return
      setMessages(current => merge(current,[message]))
      if (message.sender !== user._id) {
        setTyping(false)
        if (!open) setUnread(n => n + 1)
      }
    }
    function indicator(event) {
      if (event.jobId !== jobId || !open || event.sender === user._id) return
      clearTimeout(timer)
      setTyping(event.typing)
      timer = setTimeout(() => setTyping(false),2500)
    }
    socket.on('chat:message',incoming)
    socket.on('chat:typing',indicator)
    return () => {
      clearTimeout(timer)
      socket.off('chat:message',incoming)
      socket.off('chat:typing',indicator)
    }
  }, [socket,user._id,jobId,open])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    async function sync() {
      setError('')
      try {
        if (online) {
          const result = await socket.timeout(6000).emitWithAck('chat:joinRoom',{ jobId })
          if (!result.ok) throw new Error(result.error)
        }
        // Merge history with messages delivered while the request was in flight.
        const { data } = await api.get('/messages/' + jobId,{ signal:controller.signal })
        if (!controller.signal.aborted) setMessages(current => merge(current,data.messages))
      } catch {
        if (!controller.signal.aborted) setError('Could not load chat.')
      }
    }
    sync()
    return () => {
      controller.abort()
      if (socket.connected) socket.volatile.emit('chat:typing',{ jobId,typing:false })
      setTyping(false)
    }
  }, [open,online,socket,jobId,retry])

  useEffect(() => {
    if (open) end.current?.scrollIntoView({ block:'end' })
  }, [messages,open,typing])

  function edit(event) {
    const text = event.target.value
    setDraft(text)
    if (online && (!text.trim() || Date.now() - lastTyped.current > 800)) {
      socket.volatile.emit('chat:typing',{ jobId,typing:Boolean(text.trim()) })
      lastTyped.current = Date.now()
    }
  }
  async function send(event) {
    event.preventDefault()
    if (!draft.trim() || sending || !socket.connected) return
    setSending(true)
    setError('')
    try {
      const result = await socket.timeout(8000).emitWithAck('chat:sendMessage',{ jobId,text:draft })
      if (!result.ok) return setError(result.error)
      setMessages(current => merge(current,[result.message]))
      setDraft('')
      lastTyped.current = 0
    } catch {
      setError('Delivery uncertain. Check history before resending.')
    } finally { setSending(false) }
  }

  return <>
    <button className="flex w-full justify-center items-center gap-2 rounded-xl border border-teal-700/30 py-2.5 text-teal-800 hover:bg-teal-50"
      onClick={() => { setOpen(true); setUnread(0); dialog.current.showModal() }}>
      <MessageCircle size={17}/>Chat with {peer.toLowerCase()}
      {unread > 0 && <span className="rounded-full bg-teal-800 text-white px-2">{unread}</span>}
    </button>
    <dialog ref={dialog} onClose={() => setOpen(false)} aria-label="Job chat"
      className="m-auto overflow-hidden rounded-3xl w-[min(94vw,440px)] bg-white shadow-2xl text-teal-950 backdrop:bg-teal-950/50">
      <div className="flex flex-col h-[min(86dvh,590px)]">
        <header className="border-b border-slate-200 px-5 py-4 flex gap-4 items-center justify-between">
          <div className="min-w-0">
            <h3 className="font-bold text-lg">{peer} chat</h3>
            <p className="text-sm text-slate-600 truncate">{job.title}</p>
          </div>
          <button className="p-2 rounded-full bg-slate-100 hover:bg-slate-200" aria-label="Close chat" onClick={() => dialog.current.close()}><X size={20}/></button>
        </header>
        <div role="log" className="bg-slate-50 flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3">
          {!messages.length && <p className="empty">Discuss arrival and service details here.</p>}
          {messages.map(message => <div key={message._id} className={'w-fit max-w-[86%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed wrap-anywhere shadow-xs ' +
            (message.sender === user._id ? 'ml-auto bg-teal-800 text-white rounded-br-sm' : 'bg-white border border-slate-200 rounded-bl-sm')}>
            <p className="whitespace-pre-wrap">{message.text}</p>
            <time className="block text-right text-[11px] opacity-90 mt-1">{new Date(message.createdAt).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}</time>
          </div>)}
          {typing && <p className="text-sm text-teal-700">{peer} is typing…</p>}
          <div ref={end}/>
        </div>
        {!online && <p className="text-sm px-4 pt-2">Reconnecting…</p>}
        {error && <p role="alert" className="text-sm p-3 text-red-700">{error} <button onClick={() => setRetry(n => n + 1)}>Reload</button></p>}
        <form onSubmit={send} className="flex p-3 gap-2 items-center border-t border-slate-200">
          <input autoFocus aria-label="Message" placeholder="Write a message…" className="flex-1 min-w-0 rounded-xl border border-slate-300 px-3 py-2.5 placeholder:text-slate-500"
            maxLength={2000} value={draft} onChange={edit} readOnly={sending}/>
          <button aria-label="Send message" className="primary grid place-items-center size-11 p-0" disabled={!draft.trim() || !online || sending}>{sending ? <span className="size-4 rounded-full border-2 border-white border-r-transparent motion-safe:animate-spin"/> : <Send size={17}/>}</button>
        </form>
      </div>
    </dialog>
  </>
}
