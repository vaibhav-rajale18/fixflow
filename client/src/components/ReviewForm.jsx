import { useState } from 'react'
import { Stars } from './Rating'
import { api } from '../services/api'
import { errorMessage } from '../services/jobs'

export default function ReviewForm({ job, refresh, notify }) {
  const [rating,setRating] = useState(0)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    const comment = new FormData(event.currentTarget).get('comment')
    setBusy(true)
    setError('')
    try {
      await api.post('/reviews',{ jobId:job._id, rating, comment })
      notify('Thank you for reviewing your service.')
      refresh()
    } catch (err) {
      if (err.response?.status === 409) refresh()
      setError(errorMessage(err))
      setBusy(false)
    }
  }
  if (job.review) return <section className="basis-full space-y-2 text-sm">
    <strong>Your review</strong>
    <Stars rating={job.review.rating}/>
    <p className="whitespace-pre-wrap">{job.review.comment}</p>
  </section>
  return <form className="basis-full space-y-2" onSubmit={submit}>
    <fieldset disabled={busy}>
      <legend>How was your service?</legend>
      <Stars rating={rating} onChange={setRating}/>
      <textarea name="comment" className="control" maxLength={1000} aria-label="Review comment" placeholder="Share your experience (optional)"/>
    </fieldset>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <button aria-busy={busy} disabled={!rating || busy} className="primary">Submit review</button>
  </form>
}
