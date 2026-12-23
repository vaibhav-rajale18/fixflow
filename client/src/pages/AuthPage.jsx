import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, UserRound, BriefcaseBusiness, Eye, EyeOff, Mail, LockKeyhole, Phone } from 'lucide-react'
import Brand from '../components/Brand'
import Neighborhood from '../components/Neighborhood'
import { useAuth } from '../context/AuthContext'
import { categories as skills } from '../services/jobs'

function Field({ title, icon: Icon, children, ...props }) {
  return <div>
    <label htmlFor={props.name}>{title}</label>
    <div className="field"><Icon size={18} /><input required id={props.name} {...props} />{children}</div>
  </div>
}
export default function AuthPage({ register }) {
  const { authenticate } = useAuth()
  const [role, setRole] = useState('customer')
  const [visible, show] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const serviceCategory = data.getAll('skill')
    data.delete('skill')
    if (register && role === 'worker' && !serviceCategory.length) return setError('Select at least one skill.')
    setBusy(true)
    setError('')
    try {
      await authenticate(register ? 'register' : 'login', { ...Object.fromEntries(data), role, serviceCategory })
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to connect. Please try again.')
      setBusy(false)
    }
  }
  return <main className="min-h-dvh grid lg:grid-cols-2 p-3 lg:p-5">
    <aside className="hidden lg:flex flex-col overflow-hidden rounded-[32px] bg-[#d9f1e9]">
      <div className="p-[8%] pb-0"><Brand />
        <h2 className="mt-[14%] text-[clamp(40px,4.4vw,76px)] font-bold leading-[1.07] tracking-[-.055em]">Home services,<br/>right next door.</h2>
        <p className="mt-5 text-lg max-w-sm text-teal-950/75">Connect with local professionals for everyday repairs and home care.</p>
      </div>
      <Neighborhood />
    </aside>
    <section className="flex flex-col justify-center min-w-0 px-2 sm:px-10 py-6 sm:py-9">
      <form className="w-full max-w-[420px] mx-auto" onSubmit={submit}>
        <div className="lg:hidden mb-8"><Brand /></div>
        <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mt-2 mb-7 text-slate-600">{register ? 'Join FixFlow as a customer or worker.' : 'Sign in to your FixFlow account.'}</p>
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 mb-6">
          {[['customer', UserRound], ['worker', BriefcaseBusiness]].map(([value, Icon]) =>
            <button type="button" key={value} aria-pressed={value === role} onClick={() => {setRole(value); setError('')}}
              className="flex justify-center items-center gap-2 py-3 capitalize rounded-lg text-slate-600 aria-pressed:bg-white aria-pressed:shadow-sm aria-pressed:text-teal-800">
              <Icon size={17}/>{value}</button>)}
        </div>
        <div className="space-y-4">
          {register && <Field title="Full name" icon={UserRound} name="name" autoComplete="name" placeholder="Your full name" />}
          <Field title="Email address" icon={Mail} name="email" type="email" autoComplete="email" placeholder="you@example.com" />
          {register && <Field title="Phone number" icon={Phone} name="phone" type="tel" pattern="[+]?([0-9]{7,15})" autoComplete="tel" placeholder="7–15 digits, no spaces" />}
          <Field title="Password" icon={LockKeyhole} name="password" type={visible ? 'text' : 'password'}
            autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined}
            placeholder={register ? 'At least 8 characters' : 'Enter your password'}>
            <button type="button" className="p-2 -mr-2 hover:text-teal-800" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => show(!visible)}>
              {visible ? <EyeOff size={19}/> : <Eye size={19}/>}</button>
          </Field>
          {register && role === 'worker' && <fieldset className="grid grid-cols-2 gap-2"><legend className="mb-2">Your skills</legend>
            {Object.entries(skills).map(([value,label]) => <label key={value} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5 cursor-pointer has-checked:bg-teal-50 has-checked:border-teal-700">
              <input type="checkbox" name="skill" value={value} className="accent-teal-800 size-4 shrink-0"/>{label}</label>)}
          </fieldset>}
          {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}
        </div>
        <button aria-busy={busy} disabled={busy} className="mt-7 w-full flex justify-center items-center gap-2 bg-teal-800 hover:bg-teal-900 text-white rounded-xl py-4 disabled:opacity-60">
          {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} {!busy && <ArrowRight size={18}/>}</button>
        <p className="text-sm text-center mt-6 text-slate-600">{register ? 'Already have an account?' : 'New to FixFlow?'}{' '}
          <Link className="text-teal-800 font-bold hover:underline" to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
      </form>
    </section>
  </main>
}
