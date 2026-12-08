import { useState } from 'react'
import { supabase, friendlyError } from '../lib/supabase'
import { Screen, Button, Field, ErrorText, GiftBadge } from '../components/ui'

// Two ways in:
//   EMAIL: type email -> tap the sign-in link we email you
//   NAME + PIN: pick a username and a 6-digit PIN (handy for kids / grandparents without email)
export default function SignIn() {
  const [method, setMethod] = useState('pin')

  return (
    <Screen className="justify-center pb-8">
      <div className="flex flex-col items-center gap-3 text-center">
        <GiftBadge size={80} />
        <h1 className="font-display text-[34px] leading-tight font-bold">Secret Santa</h1>
        <p className="max-w-xs text-muted">Draw names, share wishlists and keep the surprise, all on your phone.</p>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-sand p-1" role="tablist" aria-label="Sign-in method">
        {[
          { id: 'pin', label: 'Name + PIN' },
          { id: 'email', label: 'Email link' },
        ].map((m) => (
          <button
            key={m.id}
            role="tab"
            aria-selected={method === m.id}
            onClick={() => setMethod(m.id)}
            className={`min-h-12 rounded-xl text-[16px] ${method === m.id ? 'bg-paper font-extrabold shadow-sm' : 'font-bold text-muted'}`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {method === 'email' ? <EmailSignIn /> : <PinSignIn />}
    </Screen>
  )
}

function EmailSignIn() {
  const [step, setStep] = useState('email') // 'email' | 'sent'
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function sendLink(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true,
        // Come back to the page they started on (e.g. a /join/CODE link)
        emailRedirectTo: window.location.href,
      },
    })
    setLoading(false)
    if (error) return setError(friendlyError(error))
    setStep('sent')
  }

  if (step === 'email') {
    return (
      <form onSubmit={sendLink} className="flex flex-col gap-4">
        <Field id="email" label="Your email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" required
          value={email} onChange={(e) => setEmail(e.target.value)} hint="We'll email you a sign-in link. No password needed." />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" loading={loading}>Email me a link</Button>
      </form>
    )
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-line bg-paper p-6 text-center">
      <span className="text-5xl" aria-hidden="true">📬</span>
      <p className="text-lg font-extrabold">Check your email</p>
      <p className="text-muted">
        We sent a sign-in link to <b className="text-ink">{email}</b>. Open it <b className="text-ink">on this phone</b> to sign in.
        It can take a minute, so check spam too.
      </p>
      <Button variant="ghost" onClick={() => setStep('email')}>Use a different email</Button>
    </div>
  )
}

// Behind the scenes, "name + PIN" is a normal Supabase account whose email is
// made up from the username (e.g. jose.tan@pin.secretsanta.app) and whose password is the PIN.
// No email is ever sent to that address.
const PIN_DOMAIN = 'pin.secretsanta.app'
const toUsername = (name) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '')

function PinSignIn() {
  const [mode, setMode] = useState('new') // 'new' | 'back'
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const username = toUsername(name)

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (username.length < 2) return setError('Please use at least 2 letters for your name.')
    if (!/^\d{6}$/.test(pin)) return setError('Your PIN must be exactly 6 digits.')
    const email = `${username}@${PIN_DOMAIN}`
    setLoading(true)

    if (mode === 'new') {
      if (pin !== pin2) {
        setLoading(false)
        return setError("The two PINs don't match.")
      }
      const { error } = await supabase.auth.signUp({ email, password: pin, options: { data: { display_name: name.trim() } } })
      setLoading(false)
      if (error?.message?.toLowerCase().includes('already')) {
        return setError(`"${username}" is already taken. If it's you, tap "I've been here before". Otherwise add your surname.`)
      }
      if (error) setError(friendlyError(error))
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password: pin })
      setLoading(false)
      if (error) setError('That name and PIN don\'t match. Check for typos, or ask the host for help.')
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex gap-2">
        {[
          { id: 'new', label: "I'm new" },
          { id: 'back', label: "I've been here before" },
        ].map((m) => (
          <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => { setMode(m.id); setError('') }}
            className={`min-h-11 rounded-full border-2 px-4 text-[15px] ${mode === m.id ? 'border-pine bg-pine-soft font-extrabold text-pine' : 'border-line bg-paper font-bold text-muted'}`}>
            {m.label}
          </button>
        ))}
      </div>
      <Field id="username" label="Your name" autoComplete="username" autoCapitalize="words" placeholder="e.g. Jose Tan" required maxLength={40}
        value={name} onChange={(e) => setName(e.target.value)}
        hint={username ? `Your sign-in name: ${username}` : 'Use the same name every time you sign in.'} />
      <Field id="pin" label={mode === 'new' ? 'Choose a 6-digit PIN' : 'Your 6-digit PIN'} type="password" inputMode="numeric" pattern="[0-9]*" maxLength={6}
        autoComplete={mode === 'new' ? 'new-password' : 'current-password'} required value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} className="tracking-[0.4em]" />
      {mode === 'new' && (
        <Field id="pin2" label="Type the PIN again" type="password" inputMode="numeric" pattern="[0-9]*" maxLength={6} autoComplete="new-password" required
          value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} className="tracking-[0.4em]"
          hint="Don't use your bank PIN! Write it down somewhere safe." />
      )}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" loading={loading}>{mode === 'new' ? 'Create my account' : 'Sign in'}</Button>
    </form>
  )
}
