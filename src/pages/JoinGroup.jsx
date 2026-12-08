import { useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import { Screen, Button, Field, ErrorText, Title } from '../components/ui'

// Works two ways: type a code, or open a share link like /join/XMS7K2
export default function JoinGroup() {
  const { code: codeFromLink } = useParams()
  const [code, setCode] = useState(codeFromLink ?? '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function join(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { data: groupId, error } = await supabase.rpc('join_group', { p_code: code })
    setLoading(false)
    if (error) return setError(friendlyError(error))
    navigate(`/group/${groupId}`, { replace: true })
  }

  return (
    <Screen>
      <Link to="/" className="min-h-11 self-start pt-2 text-[15px] font-bold text-muted">← Back</Link>
      <Title kicker="Got a code from the host?">Join a group</Title>
      <form onSubmit={join} className="flex flex-col gap-4">
        <Field
          id="code"
          label="Group code"
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={6}
          placeholder="XMS7K2"
          required
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          className="text-center text-2xl font-extrabold tracking-[0.3em]"
        />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" variant="green" loading={loading} disabled={code.length !== 6}>Join group</Button>
      </form>
    </Screen>
  )
}
