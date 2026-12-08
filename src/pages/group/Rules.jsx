import { useEffect, useState } from 'react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useGroup } from '../../context/GroupContext'
import { useToast } from '../../context/ToastContext'
import { Screen, Title, BackLink, Button, ErrorText, Card } from '../../components/ui'

// Host only: pairs of people who must not draw each other (e.g. couples).
export default function Rules() {
  const { group, members, isHost } = useGroup()
  const [rules, setRules] = useState([])
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [error, setError] = useState('')
  const toast = useToast()
  const nameOf = (id) => members.find((m) => m.id === id)?.name ?? 'Someone who left'
  const locked = group.status !== 'open'

  async function load() {
    const { data } = await supabase.from('exclusions').select('*').eq('group_id', group.id)
    setRules(data ?? [])
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group.id])

  async function add(e) {
    e.preventDefault()
    setError('')
    const exists = rules.some((r) => (r.user_a === a && r.user_b === b) || (r.user_a === b && r.user_b === a))
    if (exists) return setError('That pair is already kept apart.')
    const { error } = await supabase.from('exclusions').insert({ group_id: group.id, user_a: a, user_b: b })
    if (error) return setError(friendlyError(error))
    setA('')
    setB('')
    load()
  }

  async function remove(rule) {
    setRules(rules.filter((r) => r.id !== rule.id))
    await supabase.from('exclusions').delete().eq('id', rule.id)
    toast('Rule removed')
  }

  if (!isHost) return null

  const select = 'min-h-13 w-full rounded-2xl border-2 border-line bg-paper px-3 text-[17px] font-semibold'

  return (
    <Screen className="pb-8">
      <BackLink to={`/group/${group.id}`}>{group.name}</BackLink>
      <Title kicker="Host tools">Draw rules</Title>
      <p className="text-muted">Pick two people who shouldn't buy for each other, like couples or siblings who already swap gifts. It works both ways.</p>

      {!locked && (
        <Card>
          <form onSubmit={add} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[15px] font-bold">Keep apart</span>
              <select className={select} value={a} onChange={(e) => setA(e.target.value)} required>
                <option value="">Choose person…</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.emoji} {m.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[15px] font-bold">and</span>
              <select className={select} value={b} onChange={(e) => setB(e.target.value)} required>
                <option value="">Choose person…</option>
                {members.filter((m) => m.id !== a).map((m) => <option key={m.id} value={m.id}>{m.emoji} {m.name}</option>)}
              </select>
            </label>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" disabled={!a || !b}>Add rule</Button>
          </form>
        </Card>
      )}

      {locked && <p className="rounded-2xl bg-sand px-4 py-3 font-semibold">Names are already drawn, so rules are locked. Redo the draw in Settings to change them.</p>}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-extrabold">{rules.length === 0 ? 'No rules yet' : `${rules.length} ${rules.length === 1 ? 'pair' : 'pairs'} kept apart`}</h2>
        <ul className="flex flex-col gap-2">
          {rules.map((r) => (
            <li key={r.id} className="flex min-h-14 items-center gap-3 rounded-2xl bg-paper px-4">
              <span className="flex-1 font-bold">{nameOf(r.user_a)} <span className="text-muted">↔</span> {nameOf(r.user_b)}</span>
              {!locked && <button onClick={() => remove(r)} className="min-h-11 px-2 font-bold text-berry">Remove</button>}
            </li>
          ))}
        </ul>
      </section>
    </Screen>
  )
}
