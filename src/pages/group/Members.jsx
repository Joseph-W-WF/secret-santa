import { useState } from 'react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useGroup } from '../../context/GroupContext'
import { useToast } from '../../context/ToastContext'
import { Screen, Title, BackLink, Button, Card, Sheet, ErrorText } from '../../components/ui'

// Opens the phone's share sheet (WhatsApp, Telegram...). Falls back to copying the link.
// eslint-disable-next-line react-refresh/only-export-components
export async function shareInvite(group, toast) {
  const url = `${window.location.origin}/join/${group.join_code}`
  const text = `Join "${group.name}" on our Secret Santa app 🎁 Code: ${group.join_code}`
  if (navigator.share) {
    try {
      await navigator.share({ title: group.name, text, url })
    } catch {
      /* user closed the share sheet */
    }
    return
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`)
    toast?.('Invite link copied! Paste it in your chat.')
  } catch {
    toast?.(`Code: ${group.join_code}`)
  }
}

export default function Members() {
  const { group, members, isHost, reload } = useGroup()
  const toast = useToast()
  const [removing, setRemoving] = useState(null)
  const [error, setError] = useState('')

  async function remove() {
    const { error } = await supabase.from('group_members').delete().eq('group_id', group.id).eq('user_id', removing.id)
    if (error) return setError(friendlyError(error))
    toast(`${removing.name} was removed`)
    setRemoving(null)
    reload()
  }

  return (
    <Screen className="pb-8">
      <BackLink to={`/group/${group.id}`}>{group.name}</BackLink>
      <Title kicker={`${members.length} joined`}>Members</Title>

      <Card className="flex flex-col items-center gap-3 text-center">
        <span className="font-bold text-muted">Invite code</span>
        <span className="text-4xl font-extrabold tracking-[0.3em]">{group.join_code}</span>
        <Button variant="green" className="w-full" onClick={() => shareInvite(group, toast)}>Share invite link</Button>
      </Card>

      <ul className="flex flex-col gap-2">
        {members.map((m) => (
          <li key={m.id} className="flex min-h-16 items-center gap-3 rounded-2xl bg-paper px-4">
            <span className="text-2xl" aria-hidden="true">{m.emoji}</span>
            <span className="flex-1 font-bold">{m.name}</span>
            {m.id === group.host_id ? (
              <span className="rounded-full bg-pine-soft px-3 py-1 text-sm font-extrabold text-pine">Host</span>
            ) : (
              isHost && group.status === 'open' && (
                <button onClick={() => setRemoving(m)} className="min-h-11 px-2 text-[15px] font-bold text-berry">Remove</button>
              )
            )}
          </li>
        ))}
      </ul>
      {group.status !== 'open' && isHost && (
        <p className="text-sm text-muted">Names are drawn, so members can't be removed. To change the list, redo the draw in Settings.</p>
      )}

      <Sheet open={!!removing} onClose={() => setRemoving(null)} title={`Remove ${removing?.name}?`}>
        <p>They'll be taken out of the group. They can rejoin with the code before names are drawn.</p>
        <ErrorText>{error}</ErrorText>
        <Button onClick={remove}>Remove</Button>
        <Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button>
      </Sheet>
    </Screen>
  )
}
