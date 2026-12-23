import { Star } from 'lucide-react'

export function Rating({ worker }) {
  const count = worker.totalReviews || 0
  return <span className="inline-flex items-center gap-1.5 text-sm">
    <Star size={16} className={count ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}/>
    {count ? <><strong>{worker.averageRating.toFixed(1)}</strong> · {count} {count === 1 ? 'review' : 'reviews'}</> : 'No reviews yet'}
  </span>
}

export function Stars({ rating, onChange }) {
  return <div className="flex gap-1" aria-label={rating + ' out of 5 stars'}>
    {[1,2,3,4,5].map(value => {
      const star = <Star size={onChange ? 25 : 17} className={value <= rating ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}/>
      return onChange ? <button type="button" key={value} className="py-2 px-1" aria-pressed={rating === value}
        aria-label={value + (value === 1 ? ' star' : ' stars')} onClick={() => onChange(value)}>{star}</button>
        : <span key={value}>{star}</span>
    })}
  </div>
}
