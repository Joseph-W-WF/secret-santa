import { useEffect, useState } from 'react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useGroup } from '../../context/GroupContext'
import { useToast } from '../../context/ToastContext'
import { safeUrl, shortHost } from '../../lib/helpers'
import { Screen, Title, Button, Field, ErrorText, Sheet, Spinner } from '../../components/ui'
import GroupNav from '../../components/GroupNav'
import StarRating from '../../components/StarRating'

const EMPTY = { title: '', link: '', note: '', priority: 3, is_dont: false }

// My own wishlist: add, edit, delete (with Undo).
export default function Wishlist() {
  const { group } = useGroup()
  const { user } = useAuth()
  const [items, setItems] = useState(null)
  const [editing, setEditing] = useState(null) // null | item (EMPTY = new)
  const toast = useToast()

  async function load() {
    const { data } = await supabase
      .from('wishlist_items')
      .select('*')
      .eq('group_id', group.id)
      .eq('user_id', user.id)
      .order('priority', { ascending: false })
      .order('created_at')
    setItems(data ?? [])
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group.id])

  async function remove(item) {
    setItems(items.filter((i) => i.id !== item.id)) // disappear straight away
    await supabase.from('wishlist_items').delete().eq('id', item.id)
    toast(`Removed "${item.title}"`, {
      label: 'Undo',
      onClick: async () => {
        const { id: _id, created_at: _c, ...rest } = item
        await supabase.from('wishlist_items').insert(rest)
        load()
      },
    })
  }

  // Tap a star to re-rate an item. The list doesn't jump around while you tap;
  // it re-sorts (most-wanted first) next time you open the page.
  async function rate(item, priority) {
    if (priority === item.priority) return
    const before = item.priority
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, priority } : i)))
    navigator.vibrate?.(10)
    const { error } = await supabase.from('wishlist_items').update({ priority }).eq('id', item.id)
    if (error) {
      setItems((list) => list.map((i) => (i.id === item.id ? { ...i, priority: before } : i)))
      toast("Couldn't save the stars. Check your connection.")
    }
  }

  const wants = items?.filter((i) => !i.is_dont) ?? []
  const donts = items?.filter((i) => i.is_dont) ?? []

  return (
    <>
      <Screen withNav>
        <Title kicker={`${group.emoji} ${group.name}`}>My wishlist</Title>
        <p className="-mt-2 text-muted">Your Secret Santa will see this. Tap the stars to show how much you want each one.</p>

        {items === null && <Spinner />}

        {items?.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-line bg-paper px-6 py-8 text-center">
            <span className="text-5xl" aria-hidden="true">📝</span>
            <p className="text-lg font-extrabold">Your wishlist is empty</p>
            <p className="text-muted">Add your first idea. Links, sizes and colours help a lot.</p>
          </div>
        )}

        {wants.length > 0 && <ItemList items={wants} onTap={setEditing} onDelete={remove} onRate={rate} />}

        {donts.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="font-extrabold text-berry-dark">Please don't get me</h2>
            <ItemList items={donts} onTap={setEditing} onDelete={remove} />
          </section>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Button onClick={() => setEditing({ ...EMPTY })}>+ Add idea</Button>
          <Button variant="secondary" onClick={() => setEditing({ ...EMPTY, is_dont: true })}>+ "Don't get"</Button>
        </div>
      </Screen>

      <ItemSheet
        item={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null)
          load()
        }}
      />
      <GroupNav />
    </>
  )
}

// Shared list used by my wishlist AND my giftee's wishlist.
export function ItemList({ items, onTap, onDelete, onRate }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((item) => {
        const url = safeUrl(item.link)
        return (
          <li key={item.id} className="flex items-start gap-3 rounded-2xl border border-line bg-paper p-4">
            <div className="flex flex-1 flex-col gap-1">
              {onTap ? (
                <button onClick={() => onTap(item)} className="text-left text-[17px] font-extrabold">{item.title}</button>
              ) : (
                <span className="text-[17px] font-extrabold">{item.title}</span>
              )}
              {!item.is_dont && (
                <StarRating
                  value={item.priority}
                  onChange={onRate ? (n) => onRate(item, n) : undefined}
                  label={`How much you want ${item.title}`}
                />
              )}
              {item.note && <span className="text-[15px] text-muted">{item.note}</span>}
              {url && (
                <a href={url} target="_blank" rel="noopener noreferrer" className="self-start text-[15px] font-bold text-berry underline underline-offset-4">
                  View on {shortHost(url)} ↗
                </a>
              )}
            </div>
            {onDelete && (
              <button onClick={() => onDelete(item)} aria-label={`Delete ${item.title}`} className="flex h-11 w-11 items-center justify-center rounded-xl text-muted active:bg-sand">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function ItemSheet({ item, onClose, onSaved }) {
  const { group } = useGroup()
  const { user } = useAuth()
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (item) {
      setForm({ ...EMPTY, ...item, link: item.link ?? '', note: item.note ?? '' })
      setError('')
    }
  }, [item])

  if (!item) return null
  const isNew = !item.id
  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function save(e) {
    e.preventDefault()
    if (form.link && !safeUrl(form.link)) return setError("That link doesn't look right.")
    setSaving(true)
    const row = {
      title: form.title.trim(),
      link: form.link.trim() || null,
      note: form.note.trim() || null,
      priority: form.priority,
      is_dont: form.is_dont,
    }
    const { error } = isNew
      ? await supabase.from('wishlist_items').insert({ ...row, group_id: group.id, user_id: user.id })
      : await supabase.from('wishlist_items').update(row).eq('id', item.id)
    setSaving(false)
    if (error) return setError(friendlyError(error))
    onSaved()
  }

  return (
    <Sheet open onClose={onClose} title={form.is_dont ? (isNew ? "Something you don't want" : 'Edit') : isNew ? 'Add an idea' : 'Edit idea'}>
      <form onSubmit={save} className="flex flex-col gap-4 pb-2">
        <Field id="title" label={form.is_dont ? 'Please not…' : 'What would you like?'} placeholder={form.is_dont ? 'e.g. More mugs 😅' : 'e.g. Fluffy socks'} required maxLength={120} value={form.title} onChange={update('title')} autoFocus />
        {!form.is_dont && (
          <>
            <Field id="link" label="Link (optional)" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="shopee.sg/…" value={form.link} onChange={update('link')} />
            <Field id="note" label="Size, colour or notes (optional)" placeholder="e.g. Size M, dark green" maxLength={200} value={form.note} onChange={update('note')} />
            <div className="flex flex-col gap-1">
              <span className="text-[15px] font-bold">How much do you want it?</span>
              <StarRating value={form.priority} onChange={(n) => setForm({ ...form, priority: n })} size={30} label="How much do you want it?" />
            </div>
          </>
        )}
        <ErrorText>{error}</ErrorText>
        <Button type="submit" loading={saving} disabled={!form.title.trim()}>{isNew ? 'Add to wishlist' : 'Save'}</Button>
      </form>
    </Sheet>
  )
}
