import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import { Screen, Button, Field, ErrorText, Title } from '../components/ui'

const GROUP_EMOJIS = ['🎁', '🎄', '⛄', '🏠', '👨‍👩‍👧‍👦', '🎉']

export default function CreateGroup() {
  const [form, setForm] = useState({ name: '', emoji: '🎁', budget: '', drawDate: '', exchangeDate: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  // One helper updates any field: update('name')(event)
  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function create(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { data, error } = await supabase.rpc('create_group', {
      p_name: form.name,
      p_emoji: form.emoji,
      p_budget: form.budget ? Number(form.budget) : null,
      p_draw_date: form.drawDate || null,
      p_exchange_date: form.exchangeDate || null,
    })
    setLoading(false)
    if (error) return setError(friendlyError(error))
    navigate(`/group/${data.id}`, { replace: true })
  }

  return (
    <Screen>
      <Link to="/" className="min-h-11 self-start pt-2 text-[15px] font-bold text-muted">← Back</Link>
      <Title kicker="You'll be the host">Create a group</Title>

      <form onSubmit={create} className="flex flex-col gap-5 pb-4">
        <Field id="name" label="Group name" placeholder="e.g. Family Christmas" maxLength={60} required
          value={form.name} onChange={update('name')} />

        <fieldset>
          <legend className="mb-2 text-[15px] font-bold">Group icon</legend>
          <div className="grid grid-cols-6 gap-2">
            {GROUP_EMOJIS.map((em) => (
              <button key={em} type="button" aria-label={`Icon ${em}`} aria-pressed={form.emoji === em}
                onClick={() => setForm({ ...form, emoji: em })}
                className={`flex h-13 items-center justify-center rounded-2xl border-2 text-2xl ${
                  form.emoji === em ? 'border-pine bg-pine-soft' : 'border-line bg-paper'
                }`}>
                {em}
              </button>
            ))}
          </div>
        </fieldset>

        <Field id="budget" label="Gift budget ($)" type="number" inputMode="decimal" min="0" step="1"
          placeholder="30" value={form.budget} onChange={update('budget')} hint="Optional" />

        <div className="grid grid-cols-2 gap-3">
          <Field id="draw" label="Draw names on" type="date" value={form.drawDate} onChange={update('drawDate')} />
          <Field id="exchange" label="Exchange day" type="date" value={form.exchangeDate} onChange={update('exchangeDate')} />
        </div>

        <ErrorText>{error}</ErrorText>
        <Button type="submit" loading={loading} disabled={!form.name.trim()}>Create group</Button>
      </form>
    </Screen>
  )
}
