import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useGroup } from '../../context/GroupContext'
import { markSeen, useUnread } from '../../hooks/useUnread'
import { Screen, Title, NAV_CLEARANCE } from '../../components/ui'
import GroupNav from '../../components/GroupNav'

// Two anonymous chats:
//   "My giftee" = me (as Santa) talking to the person I'm buying for
//   "My Santa"  = me talking to my mystery Santa
export default function Chat() {
  const { group, giftee, myAssignment, santaThreadId } = useGroup()
  const [params, setParams] = useSearchParams()
  const tab = params.get('with') === 'santa' ? 'santa' : 'giftee'
  const unread = useUnread([
    { id: myAssignment?.id, myRole: 'santa' },
    { id: santaThreadId, myRole: 'giftee' },
  ])

  if (group.status === 'open') {
    return (
      <>
        <Screen withNav>
          <Title kicker={`${group.emoji} ${group.name}`}>Chat</Title>
          <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-line bg-paper px-6 py-10 text-center">
            <span className="text-5xl" aria-hidden="true">🤫</span>
            <p className="text-lg font-extrabold">Chat opens after the draw</p>
            <p className="text-muted">Then you can secretly ask your giftee questions, and your Santa can ask you.</p>
          </div>
        </Screen>
        <GroupNav />
      </>
    )
  }

  const threadId = tab === 'giftee' ? myAssignment?.id : santaThreadId
  const myRole = tab === 'giftee' ? 'santa' : 'giftee'

  return (
    <>
      <div className="safe-top relative z-10 mx-auto flex h-full w-full max-w-md flex-col px-5" style={{ paddingBottom: NAV_CLEARANCE }}>
        <h1 className="font-display text-[32px] font-bold">Chat</h1>
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-2xl bg-sand p-1" role="tablist">
          {[
            { id: 'giftee', label: giftee ? `🎁 ${giftee.name.split(' ')[0]}` : 'My giftee', count: unread.counts[myAssignment?.id] },
            { id: 'santa', label: '🎅 My Santa', count: unread.counts[santaThreadId] },
          ].map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setParams({ with: t.id }, { replace: true })}
              className={`relative min-h-12 rounded-xl text-[16px] ${tab === t.id ? 'bg-paper font-extrabold shadow-sm' : 'font-bold text-muted'}`}
            >
              {t.label}
              {t.count > 0 && tab !== t.id && (
                <span className="absolute top-1 right-2 h-2.5 w-2.5 rounded-full bg-berry" aria-label="new messages" />
              )}
            </button>
          ))}
        </div>
        <p className="mt-2 text-center text-sm text-muted">
          {tab === 'giftee'
            ? `${giftee?.name ?? 'They'} sees you as "Your Santa". They don't know it's you.`
            : 'You don\'t know who your Santa is, and they can\'t see your messages to anyone else.'}
        </p>
        {threadId ? <Thread key={threadId} threadId={threadId} myRole={myRole} onSeen={unread.refresh} /> : null}
      </div>
      <GroupNav />
    </>
  )
}

function Thread({ threadId, myRole, onSeen }) {
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const bottom = useRef(null)
  const theirName = myRole === 'santa' ? 'Them' : 'Your Santa'

  useEffect(() => {
    supabase
      .from('messages')
      .select('*')
      .eq('assignment_id', threadId)
      .order('created_at')
      .then(({ data }) => setMessages(data ?? []))

    // Live updates: new messages appear instantly
    const channel = supabase
      .channel(`thread-${threadId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `assignment_id=eq.${threadId}` }, (payload) => {
        setMessages((prev) => (prev.some((m) => m.id === payload.new.id) ? prev : [...prev, payload.new]))
      })
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [threadId])

  useEffect(() => {
    markSeen(threadId)
    onSeen?.()
    bottom.current?.scrollIntoView({ behavior: 'smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length, threadId])

  async function send(e) {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setSending(true)
    const { data, error } = await supabase
      .from('messages')
      .insert({ assignment_id: threadId, sender_role: myRole, body })
      .select()
      .single()
    setSending(false)
    if (!error) {
      setText('')
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]))
    }
  }

  return (
    <>
      <div className="mt-3 flex flex-1 flex-col gap-2 overflow-y-auto pb-3" aria-live="polite">
        {messages.length === 0 && (
          <p className="mt-10 text-center text-muted">
            {myRole === 'santa' ? 'Ask a sneaky question, like "What size are you?" 🤫' : 'No messages yet. You can say hi to your Santa!'}
          </p>
        )}
        {messages.map((m) => {
          const mine = m.sender_role === myRole
          return (
            <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
              {!mine && <span className="mb-0.5 ml-2 text-xs font-bold text-muted">{theirName}</span>}
              <p className={`max-w-[80%] rounded-3xl px-4 py-2.5 text-[17px] break-words ${mine ? 'rounded-br-lg bg-berry text-white' : 'rounded-bl-lg border border-line bg-paper'}`}>
                {m.body}
              </p>
            </div>
          )
        })}
        <div ref={bottom} />
      </div>
      <form onSubmit={send} className="flex gap-2 pb-3">
        <label htmlFor="msg" className="sr-only">Message</label>
        <input
          id="msg"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={1000}
          placeholder="Type a message…"
          autoComplete="off"
          className="min-h-13 flex-1 rounded-2xl border-2 border-line bg-paper px-4 text-[17px] outline-none focus:border-berry"
        />
        <button type="submit" disabled={sending || !text.trim()} aria-label="Send" className="flex h-13 w-13 items-center justify-center rounded-2xl bg-berry text-white disabled:opacity-40">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </form>
    </>
  )
}
