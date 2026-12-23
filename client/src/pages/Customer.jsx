import ReviewForm from '../components/ReviewForm'
import { useState } from 'react'
import { api } from '../services/api'
import { categories, errorMessage } from '../services/jobs'
import { useJobs } from '../services/useJobs'
import JobList from '../components/JobList'
import LocationFields from '../components/LocationFields'

export default function Customer({ notify }) {
  const feed = useJobs('/jobs/my-jobs')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  async function post(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    if (!fields.get('image').name) fields.delete('image')
    setBusy(true)
    setError('')
    try {
      await api.post('/jobs', fields)
      form.reset()
      feed.refresh()
      notify('Issue posted. Nearby workers can now find it.')
    } catch (e) {
      setError(errorMessage(e))
    } finally { setBusy(false) }
  }
  return <div className="grid lg:grid-cols-[2fr_3fr] gap-6 lg:gap-8 items-start">
    <form className="panel grid grid-cols-1 gap-5" onSubmit={post}>
      <h2 className="text-xl font-bold">Post New Issue</h2>
      <label>Title<input required className="control" name="title" maxLength={120} placeholder="Leaking kitchen tap"/></label>
      <label>Description<textarea required className="control" name="description" maxLength={3000} placeholder="What needs fixing?" /></label>
      <label>Category<select className="control" required name="category" defaultValue="">
        <option disabled value="">Choose a service</option>
        {Object.entries(categories).map(([value,label]) => <option value={value} key={value}>{label}</option>)}
      </select></label>
      <div className="grid grid-cols-2 gap-3">
        <label>Urgency<select name="urgency" className="control" defaultValue="medium">
          <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
        </select></label>
        <label>Estimated price<input className="control" name="estimatedPrice" type="number" min="0" step=".01" required /></label>
      </div>
      <label>Address<input required className="control" name="address" maxLength={400} placeholder="Street, area and city"/></label>
      <LocationFields />
      <label>Optional photo · up to 5 MB<input className="control text-sm file:mr-3 file:font-semibold file:text-teal-800" type="file" name="image" accept="image/jpeg,image/png,image/webp"/></label>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <button className="primary" aria-busy={busy} disabled={busy}>{busy ? 'Posting…' : 'Post issue'}</button>
    </form>
    <JobList title="My posted jobs" feed={feed} empty="No issues posted yet. Use the form to request a service.">
      {job => job.status === "COMPLETED" && <ReviewForm job={job} refresh={feed.refresh} notify={notify}/>}
    </JobList>
  </div>
}
