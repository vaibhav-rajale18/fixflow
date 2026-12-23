import { useState } from 'react'
import { LocateFixed } from 'lucide-react'

export default function LocationFields({ initial, onLocate }) {
  const [position, setPosition] = useState({ lng: initial?.[0] ?? '', lat: initial?.[1] ?? '' })
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  function locate() {
    function fallback() {
      setBusy(false)
      setError('Location unavailable. Enter your coordinates below.')
    }
    if (!navigator.geolocation) return fallback()
    setBusy(true)
    setError('')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const next = { lng: coords.longitude, lat: coords.latitude }
      setPosition(next)
      setBusy(false)
      onLocate?.(next)
    }, fallback, { timeout: 10000 })
  }
  return <div className="space-y-3">
    <button className="flex gap-2 items-center text-teal-800" type="button" onClick={locate} disabled={busy}>
      <LocateFixed size={17} className={busy ? "motion-safe:animate-spin" : ""}/>{busy ? 'Locating…' : 'Use My Current Location'}
    </button>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <div className="grid grid-cols-2 gap-3">
      {['lng','lat'].map(key => {
        const limit = key === 'lng' ? 180 : 90
        return <label key={key}>{key === 'lng' ? 'Longitude' : 'Latitude'}
          <input className="control" type="number" step="any" required name={key} min={-limit} max={limit}
            placeholder={key === 'lng' ? '72.8777' : '19.0760'} value={position[key]}
            onChange={e => setPosition({ ...position, [key]:e.target.value })}/>
        </label>
      })}
    </div>
  </div>
}
