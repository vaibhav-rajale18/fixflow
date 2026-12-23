const colors = {
  OPEN: 'bg-sky-50 text-sky-800',
  ASSIGNED: 'bg-indigo-50 text-indigo-800',
  ON_THE_WAY: 'bg-amber-50 text-amber-900',
  IN_PROGRESS: 'bg-purple-50 text-purple-800',
  COMPLETED: 'bg-emerald-50 text-emerald-800',
  CANCELLED: 'bg-slate-100 text-slate-700',
  pending: 'bg-amber-50 text-amber-900',
  verified: 'bg-emerald-50 text-emerald-800',
  suspended: 'bg-red-50 text-red-800'
}

export default function StatusBadge({ status }) {
  return <span className={'badge ' + colors[status]}>
    <span className="size-1.5 rounded-full bg-current"/>{status.replaceAll('_',' ')}
  </span>
}
