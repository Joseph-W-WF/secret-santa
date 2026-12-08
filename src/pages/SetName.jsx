import { useState } from 'react'
import { supabase, friendlyError } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { Screen, Button, Field, ErrorText, Title } from '../components/ui'

const EMOJIS = ['🎄', '⛄', '🦌', '🎅', '🍪', '🌟', '🧦', '🔔']

// Shown once after first sign-in, so everyone has a name in the group.
export default function SetName() {
  const { user, profile, refreshProfile } = useAuth()
  const [name, setName] = useState(profile?.display_name ?? '')
  const [emoji, setEmoji] = useState(profile?.avatar_emoji ?? '🎄')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function save(e) {
    e.preventDefault()
    setLoading(true)
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: name.trim(), avatar_emoji: emoji })
      .eq('id', user.id)
    setLoading(false)
    if (error) return setError(friendlyError(error))
    refreshProfile()
  }

  return (
    <Screen className="justify-center">
      <Title kicker="Welcome!">What should we call you?</Title>
      <form onSubmit={save} className="flex flex-col gap-5">
        <Field
          id="name"
          label="Your name"
          autoComplete="given-name"
          maxLength={40}
          placeholder="e.g. Jose"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          hint="This is what your family and friends will see."
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[15px] font-bold">Pick your icon</legend>
          <div className="grid grid-cols-4 gap-3">
            {EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                aria-label={`Icon ${em}`}
                aria-pressed={emoji === em}
                onClick={() => setEmoji(em)}
                className={`flex h-16 items-center justify-center rounded-2xl border-2 text-3xl transition ${
                  emoji === em ? 'border-pine bg-pine-soft' : 'border-line bg-paper'
                }`}
              >
                {em}
              </button>
            ))}
          </div>
        </fieldset>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" loading={loading} disabled={!name.trim()}>Continue</Button>
      </form>
    </Screen>
  )
}
