import { ClipboardList, RefreshCw } from 'lucide-react'
import JobCard from './JobCard'

export default function JobList({ title, feed, children, empty }) {
  return <section className="space-y-4 min-w-0">
    <div className="flex justify-between gap-3 items-center">
      <h2 className="text-xl font-bold">{title}</h2>
      <button className="flex gap-2 items-center text-teal-800 rounded-lg p-2 hover:bg-teal-50" onClick={feed.refresh}>
        <RefreshCw size={15} className={feed.loading ? 'motion-safe:animate-spin' : ''}/>Refresh
      </button>
    </div>
    {feed.loading ? <div role="status" className="space-y-4">
      <span className="sr-only">Loading jobs…</span>
      <div className="skeleton"/><div className="skeleton"/>
    </div> : feed.error ? <p role="alert">{feed.error}</p> :
      feed.jobs.length ? feed.jobs.map(job => <JobCard key={job._id} job={job}>{children?.(job)}</JobCard>)
        : <div className="empty"><ClipboardList className="text-teal-700"/>{empty}</div>}
  </section>
}
