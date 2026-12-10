import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase, friendlyError } from '../../lib/supabase'
import { useGroup } from '../../context/GroupContext'
import { useToast } from '../../context/ToastContext'
import { Screen, Title, BackLink, Button, Field, ErrorText, Card, Sheet } from '../../components/ui'
import GroupDetailsForm from '../../components/GroupDetailsForm'

// Host only: edit details (name, icon, budget, dates), redo the draw, delete the group (2 steps).
export default function Settings() {
  const { group, isHost, reload } = useGroup()
  const [error, setError] = useState('')
  const [sheet, setSheet] = useState(null) // 'redo' | 'delete1' | 'delete2'
  const [typed, setTyped] = useState('')
  const toast = useToast()
  const navigate = useNavigate()

  if (!isHost) return null

  async function redo() {
    const { error } = await supabase.rpc('undo_draw', { p_group: group.id })
    if (error) return setError(friendlyError(error))
    setSheet(null)
    toast('Draw undone. New people can join, then draw again.')
    reload()
  }

  async function del() {
    const { error } = await supabase.rpc('delete_group', { p_group: group.id, p_typed_name: typed })
    if (error) return setError(friendlyError(error))
    toast(`"${group.name}" was deleted`)
    navigate('/', { replace: true })
  }

  const nameMatches = typed.trim().toLowerCase() === group.name.trim().toLowerCase()

  return (
    <Screen>
      <BackLink to={`/group/${group.id}`}>{group.name}</BackLink>
      <Title kicker="Host tools">Settings</Title>

      <Card>
        <h2 className="mb-4 text-lg font-extrabold">Group details</h2>
        <GroupDetailsForm />
      </Card>

      {!sheet && <ErrorText>{error}</ErrorText>}

      {group.status === 'drawn' && (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-extrabold">Redo the draw</h2>
          <p className="text-muted">Use this if someone joined late or a rule was missed. Everyone's current pairing and chats will be cleared.</p>
          <Button variant="secondary" onClick={() => { setError(''); setSheet('redo') }}>Redo the draw…</Button>
        </Card>
      )}

      <Card className="flex flex-col gap-3 border-berry-soft">
        <h2 className="text-lg font-extrabold text-berry-dark">Delete group</h2>
        <p className="text-muted">Removes the group for everyone, with all wishlists, pairings and chats.</p>
        <Button variant="secondary" className="border-berry-soft text-berry-dark" onClick={() => { setTyped(''); setError(''); setSheet('delete1') }}>
          Delete this group…
        </Button>
      </Card>

      <Sheet open={sheet === 'redo'} onClose={() => setSheet(null)} title="Redo the draw?">
        <p>All pairings and chats will be cleared and the group goes back to "Joining". You'll need to draw names again.</p>
        <ErrorText>{error}</ErrorText>
        <Button onClick={redo}>Yes, clear and redo</Button>
        <Button variant="secondary" onClick={() => setSheet(null)}>Cancel</Button>
      </Sheet>

      {/* Delete: step 1 explains what will be lost */}
      <Sheet open={sheet === 'delete1'} onClose={() => setSheet(null)} title="Delete for everyone?">
        <ul className="flex list-disc flex-col gap-1 pl-5">
          <li>Everyone loses access to <b>{group.name}</b></li>
          <li>All wishlists, pairings and chats are deleted</li>
          <li><b>This can't be undone</b></li>
        </ul>
        <Button onClick={() => setSheet('delete2')}>Continue</Button>
        <Button variant="secondary" onClick={() => setSheet(null)}>Keep the group</Button>
      </Sheet>

      {/* Delete: step 2 needs the exact name typed */}
      <Sheet open={sheet === 'delete2'} onClose={() => setSheet(null)} title="Type the group name to confirm">
        <Field id="confirm-name" label={`Type "${group.name}"`} autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <ErrorText>{error}</ErrorText>
        <Button disabled={!nameMatches} onClick={del}>Delete forever</Button>
        <Button variant="secondary" onClick={() => setSheet(null)}>Cancel</Button>
      </Sheet>
    </Screen>
  )
}
