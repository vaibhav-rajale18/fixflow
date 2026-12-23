import StatusBadge from './StatusBadge'
import { Rating } from './Rating'
import JobChat from './JobChat'
import { MapPin } from 'lucide-react'
import { api } from '../services/api'
import { categories } from '../services/jobs'

const steps = ['OPEN','ASSIGNED','ON_THE_WAY','IN_PROGRESS','COMPLETED']
const labels = ['Posted','Assigned','En route','Started','Done']

function Timeline({ status }) {
  const progress = steps.indexOf(status)
  return <ol aria-label="Job progress" className="flex py-2 text-[11px] sm:text-xs">
    {steps.map((step,index) => <li key={step} aria-current={index === progress ? 'step' : undefined}
      className={'flex-1 text-center ' + (index <= progress ? 'text-teal-800 font-semibold' : 'text-slate-600')}>
      <div className="flex items-center mb-2" aria-hidden="true">
        <span className={'h-0.5 flex-1 ' + (!index ? '' : index <= progress ? 'bg-teal-700' : 'bg-slate-200')}/>
        <span className={'size-2.5 rounded-full ' + (index <= progress ? 'bg-teal-700' : 'bg-slate-200') + (index === progress ? ' ring-4 ring-teal-100' : '')}/>
        <span className={'h-0.5 flex-1 ' + (index === steps.length-1 ? '' : index < progress ? 'bg-teal-700' : 'bg-slate-200')}/>
      </div>
      {labels[index]}
    </li>)}
  </ol>
}

const urgency = { high:'bg-red-50 text-red-800', medium:'bg-amber-50 text-amber-800', low:'bg-sky-50 text-sky-800' }
export default function JobCard({ job, children }) {
  return <article className="panel space-y-4 wrap-anywhere">
    <div className="flex flex-wrap gap-2 items-center text-xs font-semibold">
      <span className="text-teal-800 mr-auto">{categories[job.category]}</span>
      <span className={'badge ' + urgency[job.urgency]}>{job.urgency} urgency</span>
      <StatusBadge status={job.status}/>
    </div>
    <div className="flex gap-3">
      <div className="flex-1 min-w-0">
        <h3 className="text-lg sm:text-xl font-bold">{job.title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 whitespace-pre-wrap">{job.description}</p>
      </div>
      {job.imageUrl && <a target="_blank" rel="noreferrer" href={new URL(job.imageUrl,api.defaults.baseURL).href}>
        <img className="size-20 object-cover rounded-xl" src={new URL(job.imageUrl,api.defaults.baseURL).href} alt="Issue photo"/>
      </a>}
    </div>
    <div className="flex items-center gap-2 text-sm text-slate-600">
      <MapPin size={16} className="shrink-0"/>{job.address ?? job.distanceKm.toFixed(2) + ' km away'}
    </div>
    {job.worker?.name && <div className="flex flex-wrap gap-3 items-center bg-slate-50 rounded-xl p-3 text-sm">
      <strong>{job.worker.name}</strong><Rating worker={job.worker}/>
    </div>}
    <div className="flex flex-wrap gap-3 items-center justify-between pt-3 border-t border-slate-100">
      <p className="text-sm">Estimated price <strong>{job.estimatedPrice.toLocaleString()}</strong></p>
      {children}
    </div>
    {job.address && steps.includes(job.status) && <Timeline status={job.status}/>}
    {['ASSIGNED','ON_THE_WAY','IN_PROGRESS'].includes(job.status) && <JobChat job={job}/>}
    {job.startOtp && <div className="rounded-xl border border-teal-100 bg-teal-50 p-4 text-sm">Start OTP
      <strong className="text-xl tracking-widest ml-3">{job.startOtp}</strong>
      <p className="mt-1 text-teal-900">Share only when the worker arrives and you’re ready to start.</p>
    </div>}
  </article>
}
