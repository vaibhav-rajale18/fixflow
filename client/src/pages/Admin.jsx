import StatusBadge from '../components/StatusBadge'
import { useEffect, useState } from 'react'
import { Users, Wrench, Clock3, ClipboardList, CircleCheck, RefreshCw } from 'lucide-react'
import { api } from '../services/api'
import { categories, errorMessage } from '../services/jobs'
import { Rating } from '../components/Rating'

const metrics = [
  ['totalUsers','Total users',Users],
  ['totalWorkers','Total workers',Wrench],
  ['pendingWorkers','Pending KYC workers',Clock3],
  ['openJobs','Open jobs',ClipboardList],
  ['completedJobs','Completed jobs',CircleCheck]
]
const statuses = ['OPEN','ASSIGNED','ON_THE_WAY','IN_PROGRESS','COMPLETED','CANCELLED']
const label = status => status.toLowerCase().replaceAll('_',' ')

function Pager({ data, setPage }) {
  if (!data || data.pages < 2) return null
  return <footer className="flex items-center justify-between pt-4 text-sm">
    <button disabled={data.page === 1} onClick={() => setPage(data.page - 1)}>Previous</button>
    <span>Page {data.page} of {data.pages}</span>
    <button disabled={data.page >= data.pages} onClick={() => setPage(data.page + 1)}>Next</button>
  </footer>
}

function useAdminData(path, version) {
  const [result,setResult] = useState({})
  useEffect(() => {
    const controller = new AbortController()
    api.get('/admin/' + path, { signal:controller.signal }).then(({data}) => {
      if (!controller.signal.aborted) setResult({ path, data })
    }).catch(err => {
      if (!controller.signal.aborted) setResult({ path, error:errorMessage(err) })
    })
    return () => controller.abort()
  },[path,version])
  return result.path === path ? result : {}
}

function Table({ result, headings, rows, empty }) {
  if (result.error) return <p role="alert">{result.error}</p>
  if (!result.data) return <div className="skeleton" role="status"><span className="sr-only">Loading records…</span></div>
  if (!rows.length) return <p className="empty">{empty}</p>
  return <div className="overflow-x-auto">
    <table className="w-full text-left text-sm admin-table">
      <thead className="bg-slate-50 text-slate-600"><tr>{headings.map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows}</tbody>
    </table>
  </div>
}

export default function Admin({ notify }) {
  const [version,setVersion] = useState(0)
  const [workerPage,setWorkerPage] = useState(1)
  const [jobPage,setJobPage] = useState(1)
  const [status,setStatus] = useState('')
  const [busy,setBusy] = useState(false)
  const overview = useAdminData('stats',version)
  const workers = useAdminData('workers?page=' + workerPage,version)
  const jobs = useAdminData('jobs?page=' + jobPage + (status ? '&status=' + status : ''),version)
  const refresh = () => setVersion(n => n + 1)

  async function change(worker,verificationStatus) {
    if (verificationStatus === 'suspended' && !window.confirm('Suspend ' + worker.name + ' and disconnect their session?')) return
    setBusy(true)
    try {
      await api.patch('/admin/workers/' + worker._id + '/verification',{ verificationStatus })
      refresh()
      notify(worker.name + ' · ' + verificationStatus)
    } catch (err) { notify(errorMessage(err)) }
    finally { setBusy(false) }
  }

  return <div className="space-y-6">
    <div className="flex items-center justify-between">
      <h2 className="text-xl font-bold">Marketplace overview</h2>
      <button className="flex items-center gap-2" onClick={refresh}><RefreshCw size={16}/> Refresh</button>
    </div>
    {overview.error ? <p role="alert">{overview.error}</p> :
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 [&>article:last-child]:col-span-2 lg:[&>article:last-child]:col-span-1">
        {metrics.map(([key,title,Icon]) =>
          <article key={key} className={'panel md:px-4 ' + (key === 'pendingWorkers' ? 'bg-amber-50 border-amber-200' : '')}>
            <div className="flex items-center justify-between mb-2">
              <strong className="text-2xl sm:text-3xl tabular-nums">{overview.data?.stats[key] ?? '…'}</strong>
              <Icon className={key === 'pendingWorkers' ? 'text-amber-700' : 'text-teal-700'} size={22}/>
            </div>
            <p className="text-sm text-slate-600">{title}</p>
          </article>)}
      </section>}
    <section className="panel">
      <h2 className="text-xl font-bold mb-5">Worker verification {busy && <RefreshCw aria-label="Updating worker" size={17} className="inline motion-safe:animate-spin"/>}</h2>
      <Table result={workers} headings={['Worker','Skills','Rating','Status','Actions']} empty="No registered workers."
        rows={workers.data?.workers.map(worker => <tr key={worker._id}>
          <td data-label="Worker"><div className="min-w-0"><strong>{worker.name}</strong><p className="text-slate-600">{worker.email}</p></div></td>
          <td data-label="Skills">{worker.serviceCategory.map(skill => categories[skill] || skill).join(', ')}</td>
          <td data-label="Rating"><Rating worker={worker}/></td>
          <td data-label="Status"><StatusBadge status={worker.verificationStatus}/></td>
          <td data-label="Actions"><div className="flex gap-2">
            {worker.verificationStatus !== 'verified' && <button className="text-teal-800 px-3 py-2 rounded-lg bg-teal-50 hover:bg-teal-100" disabled={busy} onClick={() => change(worker,'verified')}>Verify</button>}
            {worker.verificationStatus !== 'suspended' && <button className="text-red-800 px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100" disabled={busy} onClick={() => change(worker,'suspended')}>Suspend</button>}
          </div></td>
        </tr>)}/>
      <Pager data={workers.data} setPage={setWorkerPage}/>
    </section>
    <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h2 className="text-xl font-bold">All jobs</h2>
        <select aria-label="Job status" className="capitalize border border-slate-300 p-2 rounded-lg text-sm" value={status}
          onChange={e => { setStatus(e.target.value); setJobPage(1) }}>
          <option value="">All statuses</option>
          {statuses.map(value => <option value={value} key={value}>{label(value)}</option>)}
        </select>
      </div>
      <Table result={jobs} headings={['Issue','Customer','Worker','Status','Posted']} empty="No jobs match this view."
        rows={jobs.data?.jobs.map(job => <tr key={job._id}>
          <td data-label="Issue"><div className="min-w-0"><strong>{job.title}</strong><p className="text-slate-600">{categories[job.category]}</p></div></td>
          <td data-label="Customer">{job.customer?.name || 'Unavailable'}</td>
          <td data-label="Worker">{job.worker?.name || 'Unassigned'}</td>
          <td data-label="Status"><StatusBadge status={job.status}/></td>
          <td data-label="Posted">{new Date(job.createdAt).toLocaleDateString()}</td>
        </tr>)}/>
      <Pager data={jobs.data} setPage={setJobPage}/>
    </section>
  </div>
}
