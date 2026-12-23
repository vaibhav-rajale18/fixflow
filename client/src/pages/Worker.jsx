import StatusBadge from '../components/StatusBadge'
import { Rating } from '../components/Rating'
import { useEffect, useRef, useState } from 'react'
import { api } from '../services/api'
import { errorMessage } from '../services/jobs'
import { useJobs } from '../services/useJobs'
import JobList from '../components/JobList'
import LocationFields from '../components/LocationFields'

const radii = [3,5,10,25]
const actions = {
  OPEN:['Accept Job','ASSIGNED'],
  ASSIGNED:['On my way','ON_THE_WAY'],
  ON_THE_WAY:['Start job','IN_PROGRESS'],
  IN_PROGRESS:['Complete job','COMPLETED']
}

function OtpDialog({ job, close, submit, busy, error }) {
  const dialog = useRef()
  useEffect(() => { dialog.current.showModal() }, [])
  return <dialog ref={dialog} onCancel={close} aria-label="Confirm start OTP" className="panel m-auto shadow-2xl w-96 max-w-[90vw] backdrop:bg-teal-950/40">
    <form className="grid gap-4" onSubmit={e => {
      e.preventDefault()
      submit(job,new FormData(e.currentTarget).get('otp'))
    }}>
      <h2 className="font-bold text-xl">Start job</h2>
      <p>Ask the customer for the four-digit start OTP.</p>
      <label>Start OTP<input autoFocus required name="otp" className="control tracking-widest" inputMode="numeric" pattern="[0-9]{4}" maxLength={4}/></label>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <button aria-busy={busy} disabled={busy} className="primary">Verify and start</button>
      <button disabled={busy} type="button" onClick={close}>Cancel</button>
    </form>
  </dialog>
}

export default function Worker({ user, notify }) {
  const coords = user.location?.coordinates
  const [center,setCenter] = useState(coords && { lng:coords[0],lat:coords[1] })
  const [radius,setRadius] = useState(2)
  const [active,setActive] = useState(false)
  const [modal,setModal] = useState(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const nearby = center && '/jobs/nearby?' + new URLSearchParams({ ...center, radiusKm:radii[radius] })
  const feed = useJobs(active ? '/jobs/my-jobs' : nearby)
  const visible = active ? feed.jobs.filter(job => ['ASSIGNED','ON_THE_WAY','IN_PROGRESS'].includes(job.status)) : feed.jobs

  async function update(job,startOtp) {
    const accepting = job.status === 'OPEN'
    const status = actions[job.status][1]
    if (status === 'IN_PROGRESS' && !startOtp) {
      setError('')
      return setModal(job)
    }
    setBusy(true)
    try {
      await api.patch('/jobs/' + job._id + (accepting ? '/accept' : '/status'), { status, startOtp })
      setModal(null)
      if (accepting) setActive(true)
      feed.refresh()
      notify(accepting ? 'Job accepted.' : status === 'COMPLETED' ? 'Job completed.' : 'Status updated.')
    } catch (e) {
      if (modal && e.response?.status === 400) setError(errorMessage(e))
      else {
        setModal(null)
        notify(errorMessage(e))
        if (e.response?.status === 409) feed.refresh()
      }
    } finally { setBusy(false) }
  }
  return <>
    <section className="panel mb-6 flex flex-wrap items-center justify-between gap-4">
      <div><h2 className="font-bold">Worker profile</h2>
        <p className="capitalize text-sm text-slate-600">{user.serviceCategory.join(", ").replaceAll("_"," ")}</p>
      </div>
      <Rating worker={user}/>
      <StatusBadge status={user.verificationStatus}/>
      {user.verificationStatus !== "verified" && <p className="basis-full text-amber-800 text-sm">Browse jobs while your account is pending. An admin must verify your profile before you can accept work.</p>}
    </section>
    <nav aria-label="Job views" className="grid grid-cols-2 gap-1 mb-6 rounded-2xl bg-slate-200/70 p-1 sm:w-fit">
      {['Nearby Open Jobs','Active Jobs'].map((name,i) =>
        <button key={name} disabled={busy} className="rounded-xl px-2 sm:px-5 py-3 aria-pressed:bg-teal-800 aria-pressed:text-white"
          aria-pressed={active === Boolean(i)} onClick={() => setActive(Boolean(i))}>{name}</button>)}
    </nav>
    <div className="grid lg:grid-cols-[1fr_2fr] gap-7 items-start">
      <aside className="panel space-y-5" hidden={active}>
        <form className="space-y-4" onSubmit={e => {
          e.preventDefault()
          setCenter(Object.fromEntries(new FormData(e.currentTarget)))
        }}>
          <h2 className="text-xl font-bold">Search location</h2>
          <LocationFields initial={coords} onLocate={setCenter}/>
          <button className="primary w-full">Search nearby</button>
        </form>
        <label className="block">Search radius · {radii[radius]} km
          <input type="range" className="w-full accent-teal-800 mt-4" min="0" max="3" step="1" value={radius}
            aria-valuetext={radii[radius] + ' km'} onChange={e => setRadius(Number(e.target.value))}/>
          <span className="flex justify-between text-xs text-slate-600">{radii.map((r,index) => <span key={r} className={index === radius ? "text-teal-800 font-bold" : "font-medium"}>{r} km</span>)}</span>
        </label>
      </aside>
      {active && <aside className="panel text-sm">Verification status · {user.verificationStatus}
        <p className="mt-3">Ask for the start OTP when you arrive at the service address.</p></aside>}
      {!active && !center ? <p className="empty">Choose your location to find jobs that match your skills.</p> :
        <JobList title={active ? 'Your assignments' : 'Matching jobs'} feed={{ ...feed, jobs:visible }}
          empty={active ? 'You have no active jobs.' : 'No nearby jobs found in this radius. Try a larger search area.'}>
          {job => actions[job.status] && <button aria-busy={busy && !modal} disabled={busy || (job.status === 'OPEN' && user.verificationStatus !== 'verified')} className="primary" onClick={() => update(job)}>{actions[job.status][0]}</button>}
        </JobList>}
    </div>
    {modal && <OtpDialog job={modal} busy={busy} error={error} close={() => setModal(null)} submit={update}/>}
  </>
}
