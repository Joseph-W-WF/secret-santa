import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase, friendlyError } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useGroup } from '../../context/GroupContext'
import { useToast } from '../../context/ToastContext'
import { useUnread } from '../../hooks/useUnread'
import { daysUntil, prettyDate, money, store, GIFT_STATUSES } from '../../lib/helpers'
import { Screen, Button, Chip, Card, Sheet, ErrorText } from '../../components/ui'
import { FestiveToggles } from '../../components/Festive'
import GroupNav from '../../components/GroupNav'
import { shareInvite } from './Members'
import GroupDetailsForm from '../../components/GroupDetailsForm'

// The main group screen. Everyone sees the simple member view;
// the host also gets a "Host" panel with the stage, progress and tools.
export default function GroupHome() {
  const g = useGroup()
  const { profile } = useAuth()
  const { group, isHost, myAssignment, santaThreadId } = g
  const unread = useUnread([
    { id: myAssignment?.id, myRole: 'santa' },
    { id: santaThreadId, myRole: 'giftee' },
  ])

  return (
    <>
      <Screen withNav>
        <div className="flex items-start justify-between gap-3 pt-1">
          <Link to="/" className="flex min-h-11 items-center gap-1 text-[15px] font-bold text-muted">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            All groups
          </Link>
          <FestiveToggles />
        </div>

        <div className="-mt-2 flex flex-col gap-1">
          {isHost ? (
            <span className="self-start rounded-full bg-pine px-3 py-1 text-xs font-extrabold tracking-wide text-white">YOU'RE THE HOST</span>
          ) : (
            <p className="font-semibold text-muted">Hi {profile?.display_name} {profile?.avatar_emoji}</p>
          )}
          <h1 className="font-display text-[32px] leading-tight font-bold">{group.emoji} {group.name}</h1>
        </div>

        <InfoChips />
        <Reminder unreadTotal={unread.total} />

        {isHost && <HostPanel />}
        <MemberContent unread={unread} />
      </Screen>
      <GroupNav unread={unread.total} />
    </>
  )
}

// Days left, budget and date. The host gets an Edit button right here,
// so changing the budget or dates doesn't mean digging into Settings.
function InfoChips() {
  const { group, isHost } = useGroup()
  const [editing, setEditing] = useState(false)
  const days = daysUntil(group.exchange_date)
  const hasDetails = group.exchange_date || money(group.budget)
  return (
    <div className="flex flex-wrap items-center gap-2">
      {days !== null && days > 0 && <Chip tone="pine">{days} {days === 1 ? 'day' : 'days'} to go</Chip>}
      {days === 0 && <Chip tone="berry">It's exchange day! 🎉</Chip>}
      {money(group.budget) && <Chip tone="gold">{money(group.budget)} budget</Chip>}
      {group.exchange_date && <Chip>{prettyDate(group.exchange_date)}</Chip>}
      {isHost && (
        <button
          onClick={() => setEditing(true)}
          className="flex min-h-11 items-center gap-1.5 rounded-full border-2 border-dashed border-line px-3.5 text-[15px] font-extrabold text-berry"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M14 6l4 4" />
          </svg>
          {hasDetails ? 'Edit' : 'Add date & budget'}
        </button>
      )}
      {isHost && (
        <Sheet open={editing} onClose={() => setEditing(false)} title="Edit group details">
          <GroupDetailsForm onSaved={() => setEditing(false)} />
          <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
        </Sheet>
      )}
    </div>
  )
}

// One friendly nudge at a time, based on dates and progress.
function Reminder({ unreadTotal }) {
  const { group, myAssignment, isHost, members } = useGroup()
  const toExchange = daysUntil(group.exchange_date)
  const toDraw = daysUntil(group.draw_date)
  let text = null

  if (unreadTotal > 0) text = `💬 You have ${unreadTotal} new message${unreadTotal > 1 ? 's' : ''}. Open Chat to read.`
  else if (group.status === 'open' && isHost && toDraw !== null && toDraw <= 0) text = members.length >= 3 ? '🎲 Today is draw day. Tap "Draw names" when everyone has joined.' : '👋 You need at least 3 people before you can draw names.'
  else if (group.status === 'open' && toDraw === 1) text = '⏰ Names will be drawn tomorrow. Add a few ideas to your wishlist!'
  else if (group.status === 'drawn' && myAssignment?.gift_status === 'not_started' && toExchange !== null && toExchange <= 5 && toExchange >= 0) text = `🛍️ Only ${toExchange} ${toExchange === 1 ? 'day' : 'days'} left. Time to get your gift!`
  else if (group.status === 'drawn' && toExchange === 0 && myAssignment?.gift_status !== 'ready') text = "🎁 It's exchange day! Don't forget your gift."

  if (!text) return null
  return <p className="rounded-2xl bg-gold-soft px-4 py-3 font-bold text-gold-ink">{text}</p>
}

// ---------------------------------------------------------------- HOST

const STAGES = [
  { id: 'open', label: 'Joining' },
  { id: 'drawn', label: 'Names drawn' },
  { id: 'exchange', label: 'Exchange' },
  { id: 'revealed', label: 'Big reveal' },
]

function HostPanel() {
  const { group, members, progress, reload } = useGroup()
  const [sheet, setSheet] = useState(null) // 'draw' | 'reveal'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const toast = useToast()

  const isExchangeDay = group.status === 'drawn' && daysUntil(group.exchange_date) !== null && daysUntil(group.exchange_date) <= 0
  const current = group.status === 'revealed' ? 3 : isExchangeDay ? 2 : group.status === 'drawn' ? 1 : 0
  const pct = progress.total ? Math.round((progress.ready / progress.total) * 100) : 0

  async function run(fn, successMsg) {
    setBusy(true)
    setError('')
    const { error } = await supabase.rpc(fn, { p_group: group.id })
    setBusy(false)
    if (error) return setError(friendlyError(error))
    setSheet(null)
    toast(successMsg)
    reload()
  }

  return (
    <Card className="flex flex-col gap-4">
      <ol className="grid grid-cols-4 gap-1.5" aria-label="Group stage">
        {STAGES.map((s, i) => (
          <li key={s.id} className="flex flex-col gap-1.5" aria-current={i === current ? 'step' : undefined}>
            <span className={`h-1.5 rounded-full ${i < current ? 'bg-pine' : i === current ? 'bg-berry' : 'bg-sand'}`} />
            <span className={`text-xs ${i < current ? 'font-bold text-pine' : i === current ? 'font-extrabold text-berry' : 'font-semibold text-muted'}`}>{s.label}</span>
          </li>
        ))}
      </ol>

      {group.status !== 'open' && (
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-[15px] font-bold">
            <span>Gifts ready</span>
            <span className="text-pine">{progress.ready} of {progress.total}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-sand">
            <div className="h-2 rounded-full bg-pine transition-all" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-sm text-muted">Totals only. Pairings stay secret, even from you.</span>
        </div>
      )}

      {group.status === 'open' && (
        <Button onClick={() => setSheet('draw')} disabled={members.length < 3}>
          {members.length < 3 ? `Need ${3 - members.length} more to draw` : `Draw names (${members.length} people)`}
        </Button>
      )}
      {group.status === 'drawn' && <Button onClick={() => setSheet('reveal')}>Unlock big reveal</Button>}
      {group.status === 'revealed' && <p className="text-center font-extrabold text-pine">Everyone can now see who their Santa was 🎉</p>}

      <div className="grid grid-cols-2 gap-2.5">
        <HostTool to="members" title="Members" sub={`${members.length} joined`} icon={<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5" /><path d="M16 4.8a3.5 3.5 0 010 6.4M18 14.8c1.8.7 3 2.4 3.5 5.2" /></>} />
        <HostTool to="rules" title="Draw rules" sub="Keep pairs apart" icon={<><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></>} />
        <button onClick={() => shareInvite(group, toast)} className="flex flex-col items-start gap-1.5 rounded-2xl border border-line bg-cream p-3.5 text-left">
          <ToolIcon><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" /></ToolIcon>
          <span className="font-extrabold">Invite</span>
          <span className="text-sm font-bold tracking-[0.15em] text-muted">{group.join_code}</span>
        </button>
        <HostTool to="settings" title="Settings" sub="Dates, budget, delete" icon={<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></>} />
      </div>

      <Sheet open={sheet === 'draw'} onClose={() => setSheet(null)} title="Draw names?">
        <p>Everyone in <b>{group.name}</b> ({members.length} people) will get someone to buy for. Nobody, not even you, can see the full list.</p>
        <p className="text-muted">People can't join after the draw. If someone joins late, you can redo it in Settings.</p>
        <ErrorText>{error}</ErrorText>
        <Button loading={busy} onClick={() => run('run_draw', 'Names drawn! 🎲 Everyone can unwrap theirs now.')}>Yes, draw names</Button>
        <Button variant="secondary" onClick={() => setSheet(null)}>Not yet</Button>
      </Sheet>

      <Sheet open={sheet === 'reveal'} onClose={() => setSheet(null)} title="Unlock the big reveal?">
        <p>Everyone will find out who their Secret Santa was. Best done after gifts are opened!</p>
        <p className="font-bold">{progress.ready} of {progress.total} gifts are marked ready.</p>
        <ErrorText>{error}</ErrorText>
        <Button loading={busy} onClick={() => run('unlock_reveal', 'Big reveal unlocked! 🎉')}>Yes, reveal everyone's Santa</Button>
        <Button variant="secondary" onClick={() => setSheet(null)}>Not yet</Button>
      </Sheet>
    </Card>
  )
}

function ToolIcon({ children }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2E5B45" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

function HostTool({ to, title, sub, icon }) {
  return (
    <Link to={to} className="flex flex-col items-start gap-1.5 rounded-2xl border border-line bg-cream p-3.5">
      <ToolIcon>{icon}</ToolIcon>
      <span className="font-extrabold">{title}</span>
      <span className="text-sm text-muted">{sub}</span>
    </Link>
  )
}

// ---------------------------------------------------------------- MEMBER

function MemberContent({ unread }) {
  const { group, giftee, myAssignment, mySanta, members, isHost } = useGroup()
  const toast = useToast()

  if (group.status === 'open') {
    return (
      <>
        <Card className="flex flex-col items-center gap-2 text-center">
          <span className="text-5xl" aria-hidden="true">🎲</span>
          <p className="text-lg font-extrabold">Waiting for names to be drawn</p>
          <p className="text-muted">
            {members.length} {members.length === 1 ? 'person has' : 'people have'} joined.{' '}
            {isHost ? 'Draw names when everyone is in.' : 'The host will draw names soon.'}
          </p>
        </Card>
        <Link to="wishlist" className="flex min-h-14 items-center justify-center rounded-2xl bg-berry text-[17px] font-extrabold text-white">
          Add to my wishlist
        </Link>
        {!isHost && (
          <Button variant="secondary" onClick={() => shareInvite(group, toast)}>Invite someone ({group.join_code})</Button>
        )}
        {!isHost && <LeaveGroup />}
      </>
    )
  }

  const seen = store.get(`revealSeen:${myAssignment?.id}`, false)

  return (
    <>
      {group.status === 'revealed' && mySanta && <SantaRevealCard />}

      {giftee && !seen ? (
        <Link
          to="reveal"
          className="relative flex flex-col items-center gap-2 overflow-hidden rounded-[28px] bg-berry px-6 py-8 text-center text-white"
          style={{ animation: 'wiggle .5s ease-in-out 2' }}
        >
          <span className="text-6xl" aria-hidden="true">🎁</span>
          <span className="font-display text-3xl font-bold">Names are drawn!</span>
          <span className="text-berry-soft">Tap to unwrap who you're buying for</span>
        </Link>
      ) : giftee ? (
        <GifteeCard compact={isHost} unread={unread.counts[myAssignment.id] ?? 0} />
      ) : null}

      {myAssignment && seen && <GiftStatus />}
      {!isHost && <SantaMessageNudge count={unread.total - (unread.counts[myAssignment?.id] ?? 0)} />}
    </>
  )
}

function GifteeCard({ compact, unread }) {
  const { giftee } = useGroup()

  if (compact) {
    return (
      <Link to="giftee" className="flex min-h-16 items-center justify-between rounded-2xl bg-berry px-5 py-3.5 text-white">
        <span className="flex flex-col">
          <span className="text-sm font-bold text-berry-soft">You're Secret Santa for</span>
          <span className="font-display text-2xl font-bold">{giftee.emoji} {giftee.name}</span>
        </span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" aria-hidden="true"><path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </Link>
    )
  }

  return (
    <div className="relative flex flex-col gap-2 overflow-hidden rounded-[28px] bg-berry px-6 py-7 text-white">
      <span aria-hidden="true" className="absolute inset-y-0 right-10 w-[18px] bg-gold" />
      <svg aria-hidden="true" className="absolute top-4 right-4" width="64" height="38" viewBox="0 0 56 34" fill="none" stroke="#F3C766" strokeWidth="3" strokeLinejoin="round">
        <path d="M28 17 C18 2 6 6 10 14 C13 20 22 19 28 17 Z" /><path d="M28 17 C38 2 50 6 46 14 C43 20 34 19 28 17 Z" />
      </svg>
      <span className="font-bold text-berry-soft">You're Secret Santa for</span>
      <span className="pr-20 font-display text-[42px] leading-none font-bold">{giftee.name}</span>
      <span className="text-3xl" aria-hidden="true">{giftee.emoji}</span>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Link to="giftee" className="flex min-h-13 items-center justify-center rounded-2xl bg-cream font-extrabold text-berry-dark">See wishlist</Link>
        <Link to="chat?with=giftee" className="relative flex min-h-13 items-center justify-center rounded-2xl bg-berry-dark font-extrabold text-white">
          Ask {giftee.name.split(' ')[0]}
          {unread > 0 && <span className="absolute -top-1.5 -right-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-gold px-1.5 text-xs text-ink">{unread}</span>}
        </Link>
      </div>
    </div>
  )
}

function GiftStatus() {
  const { myAssignment, reload } = useGroup()
  const [status, setStatus] = useState(myAssignment.gift_status)
  const toast = useToast()

  async function pick(id) {
    const previous = status
    setStatus(id) // update the screen straight away (optimistic UI)
    navigator.vibrate?.(15)
    const { error } = await supabase.from('assignments').update({ gift_status: id }).eq('id', myAssignment.id)
    if (error) {
      setStatus(previous)
      toast("Couldn't save. Check your connection.")
    } else {
      if (id === 'ready') toast('Nice! Your gift is ready 🎁')
      reload()
    }
  }

  return (
    <section className="flex flex-col gap-2.5" aria-labelledby="gift-status">
      <h2 id="gift-status" className="font-extrabold">How's your gift going?</h2>
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-labelledby="gift-status">
        {GIFT_STATUSES.map((s) => (
          <button
            key={s.id}
            role="radio"
            aria-checked={status === s.id}
            onClick={() => pick(s.id)}
            className={`min-h-12 rounded-2xl border-2 px-1 text-[15px] transition ${
              status === s.id ? 'border-pine bg-pine font-extrabold text-white' : 'border-line bg-paper font-bold'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
    </section>
  )
}

function SantaMessageNudge({ count }) {
  if (count <= 0) return null
  return (
    <Link to="chat?with=santa" className="flex items-center gap-3.5 rounded-2xl border border-line bg-paper p-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-pine-soft text-xl" aria-hidden="true">🎅</span>
      <span className="flex flex-col">
        <span className="font-extrabold">Your Santa sent {count === 1 ? 'a message' : `${count} messages`}</span>
        <span className="text-sm text-muted">Tap to reply. They can't see who you are either!</span>
      </span>
    </Link>
  )
}

function SantaRevealCard() {
  const { group, mySanta } = useGroup()
  const seen = store.get(`santaSeen:${group.id}`, false)
  if (!seen) {
    return (
      <Link to="reveal?who=santa" className="flex flex-col items-center gap-1 rounded-[28px] bg-pine px-6 py-7 text-center text-white" style={{ animation: 'wiggle .5s ease-in-out 2' }}>
        <span className="text-5xl" aria-hidden="true">🎅</span>
        <span className="font-display text-3xl font-bold">Big reveal time!</span>
        <span className="text-pine-soft">Tap to find out who your Secret Santa was</span>
      </Link>
    )
  }
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-pine px-5 py-4 text-white">
      <span className="text-4xl" aria-hidden="true">{mySanta.emoji}</span>
      <span className="flex flex-col">
        <span className="text-sm font-bold text-pine-soft">Your Secret Santa was</span>
        <span className="font-display text-2xl font-bold">{mySanta.name}</span>
      </span>
    </div>
  )
}

function LeaveGroup() {
  const { group } = useGroup()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function leave() {
    const { error } = await supabase.from('group_members').delete().eq('group_id', group.id).eq('user_id', user.id)
    if (error) return setError(friendlyError(error))
    navigate('/', { replace: true })
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="min-h-11 self-center text-[15px] font-bold text-muted underline underline-offset-4">
        Leave this group
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Leave this group?">
        <p>You'll be removed from <b>{group.name}</b>. You can join again with the code before names are drawn.</p>
        <ErrorText>{error}</ErrorText>
        <Button onClick={leave}>Leave group</Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>Stay</Button>
      </Sheet>
    </>
  )
}
