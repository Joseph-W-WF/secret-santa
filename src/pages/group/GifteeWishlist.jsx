import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useGroup } from '../../context/GroupContext'
import { money } from '../../lib/helpers'
import { Screen, Title, BackLink, Spinner } from '../../components/ui'
import { ItemList } from './Wishlist'
import GroupNav from '../../components/GroupNav'

// Read-only view of the wishlist of the person I'm buying for.
export default function GifteeWishlist() {
  const { group, giftee } = useGroup()
  const [items, setItems] = useState(null)

  useEffect(() => {
    if (!giftee) return
    supabase
      .from('wishlist_items')
      .select('*')
      .eq('group_id', group.id)
      .eq('user_id', giftee.id)
      .order('priority', { ascending: false })
      .then(({ data }) => setItems(data ?? []))
  }, [group.id, giftee])

  if (!giftee) return <Navigate to={`/group/${group.id}`} replace />
  const wants = items?.filter((i) => !i.is_dont) ?? []
  const donts = items?.filter((i) => i.is_dont) ?? []

  return (
    <>
      <Screen className="pb-28">
        <BackLink to={`/group/${group.id}`}>{group.name}</BackLink>
        <Title kicker="You're buying for">{giftee.emoji} {giftee.name}</Title>
        {money(group.budget) && <p className="-mt-2 font-bold text-gold-ink">Budget: {money(group.budget)}</p>}

        {items === null && <Spinner />}
        {items?.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-line bg-paper px-6 py-8 text-center">
            <span className="text-5xl" aria-hidden="true">🤔</span>
            <p className="text-lg font-extrabold">{giftee.name} hasn't added anything yet</p>
            <p className="text-muted">Send them an anonymous message to ask what they'd like.</p>
          </div>
        )}
        {wants.length > 0 && <ItemList items={wants} />}
        {donts.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="font-extrabold text-berry-dark">Please don't get them</h2>
            <ItemList items={donts} />
          </section>
        )}

        <Link to={`/group/${group.id}/chat?with=giftee`} className="flex min-h-13 items-center justify-center rounded-2xl bg-pine text-[17px] font-extrabold text-white">
          Ask {giftee.name.split(' ')[0]} anonymously
        </Link>
      </Screen>
      <GroupNav />
    </>
  )
}
