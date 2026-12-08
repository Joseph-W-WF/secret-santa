import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { Screen, Title, Spinner } from '../components/ui'

function daysUntil(dateString) {
  if (!dateString) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(dateString + 'T00:00:00')
  return Math.round((target - today) / 86400000)
}

// Home: a list of my groups, plus "Create" and "Join" buttons.
export default function Home() {
  const { profile, signOut } = useAuth()
  const [groups, setGroups] = useState(null) // null = still loading

  useEffect(() => {
    // RLS means this only ever returns groups I'm a member of.
    supabase
      .from('groups')
      .select('id, name, emoji, budget, exchange_date, status, host_id')
      .order('created_at', { ascending: false })
      .then(({ data }) => setGroups(data ?? []))
  }, [])

  return (
    <Screen>
      <div className="flex items-center justify-between">
        <Title kicker={`Hi ${profile?.display_name ?? ''} ${profile?.avatar_emoji ?? ''}`}>Your groups</Title>
        <button onClick={signOut} className="min-h-11 px-2 text-[15px] font-bold text-muted">Sign out</button>
      </div>

      {groups === null && <Spinner />}

      {groups?.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-line bg-paper px-6 py-10 text-center">
          <span className="text-5xl" aria-hidden="true">🎁</span>
          <p className="text-lg font-extrabold">No groups yet</p>
          <p className="text-muted">Join with a code from the host, or start your own group.</p>
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {groups?.map((g) => {
          const days = daysUntil(g.exchange_date)
          return (
            <li key={g.id}>
              <Link
                to={`/group/${g.id}`}
                className="flex items-center gap-4 rounded-3xl border border-line bg-paper p-4 active:bg-sand"
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-cream text-3xl" aria-hidden="true">
                  {g.emoji}
                </span>
                <span className="flex flex-1 flex-col">
                  <span className="font-display text-xl font-bold">{g.name}</span>
                  <span className="text-[15px] text-muted">
                    {g.host_id === profile?.id ? 'You host · ' : ''}
                    {days !== null && days >= 0 ? `${days} days to go` : 'No date set'}
                  </span>
                </span>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="text-muted" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </li>
          )
        })}
      </ul>

      {/* Main actions sit at the bottom, where thumbs reach */}
      <div className="mt-auto grid grid-cols-2 gap-3 pt-4">
        <Link to="/join" className="flex min-h-14 items-center justify-center rounded-2xl bg-pine text-[17px] font-extrabold text-white">
          Join a group
        </Link>
        <Link to="/create" className="flex min-h-14 items-center justify-center rounded-2xl bg-berry text-[17px] font-extrabold text-white">
          Create group
        </Link>
      </div>
    </Screen>
  )
}
