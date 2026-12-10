import { useState } from 'react'
import { supabase, friendlyError } from '../lib/supabase'
import { useGroup } from '../context/GroupContext'
import { useToast } from '../context/ToastContext'
import { Button, Field, ErrorText } from './ui'

const GROUP_EMOJIS = ['🎁', '🎄', '⛄', '🏠', '👨‍👩‍👧‍👦', '🎉']

// Host only: edit the group's name, icon, budget and dates.
// Used on the Settings page and in the "Edit details" sheet on the group home.
export default function GroupDetailsForm({ onSaved }) {
  const { group, reload } = useGroup()
  const [form, setForm] = useState({
    name: group.name,
    emoji: group.emoji,
    budget: group.budget ?? '',
    draw_date: group.draw_date ?? '',
    exchange_date: group.exchange_date ?? '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const toast = useToast()
  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const unchanged =
    form.name === group.name &&
    form.emoji === group.emoji &&
    String(form.budget) === String(group.budget ?? '') &&
    form.draw_date === (group.draw_date ?? '') &&
    form.exchange_date === (group.exchange_date ?? '')

  async function save(e) {
    e.preventDefault()
    setError('')
    if (form.budget !== '' && Number(form.budget) < 0) return setError("The budget can't be negative.")
    if (form.draw_date && form.exchange_date && form.draw_date > form.exchange_date) {
      return setError('The draw date should be on or before the exchange day.')
    }
    setSaving(true)
    const { error } = await supabase
      .from('groups')
      .update({
        name: form.name.trim(),
        emoji: form.emoji,
        budget: form.budget === '' ? null : Number(form.budget),
        draw_date: form.draw_date || null,
        exchange_date: form.exchange_date || null,
      })
      .eq('id', group.id)
    setSaving(false)
    if (error) return setError(friendlyError(error))
    toast('Saved ✓ Everyone in the group will see the new details.')
    reload()
    onSaved?.()
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <Field id="name" label="Group name" required maxLength={60} value={form.name} onChange={update('name')} />

      <fieldset>
        <legend className="mb-2 text-[15px] font-bold">Group icon</legend>
        <div className="grid grid-cols-6 gap-2">
          {GROUP_EMOJIS.map((em) => (
            <button key={em} type="button" aria-label={`Icon ${em}`} aria-pressed={form.emoji === em}
              onClick={() => setForm({ ...form, emoji: em })}
              className={`flex h-12 items-center justify-center rounded-2xl border-2 text-2xl ${
                form.emoji === em ? 'border-pine bg-pine-soft' : 'border-line bg-paper'
              }`}>
              {em}
            </button>
          ))}
        </div>
      </fieldset>

      <Field id="budget" label="Gift budget ($)" type="number" inputMode="decimal" min="0" step="1" placeholder="e.g. 30"
        value={form.budget} onChange={update('budget')} hint="Leave empty for no budget." />
      <div className="grid grid-cols-2 gap-3">
        <Field id="draw" label="Draw names on" type="date" value={form.draw_date} onChange={update('draw_date')} />
        <Field id="exchange" label="Exchange day" type="date" value={form.exchange_date} onChange={update('exchange_date')} />
      </div>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" variant="green" loading={saving} disabled={unchanged || !form.name.trim()}>
        {unchanged ? 'No changes yet' : 'Save changes'}
      </Button>
    </form>
  )
}
