import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { store } from '../lib/helpers'

// Remember (on this phone) when I last opened each chat thread.
export function markSeen(threadId) {
  if (threadId) store.set(`seen:${threadId}`, new Date().toISOString())
}

// Counts messages from the OTHER person that arrived after I last looked.
// threads = [{ id, myRole }] e.g. my giftee thread (I'm 'santa') and my Santa's thread (I'm 'giftee')
export function useUnread(threads) {
  const [counts, setCounts] = useState({})
  const key = threads.map((t) => `${t.id}:${t.myRole}`).join(',')

  const refresh = useCallback(async () => {
    const result = {}
    for (const t of threads) {
      if (!t.id) continue
      const since = store.get(`seen:${t.id}`, '1970-01-01T00:00:00Z')
      const { count } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('assignment_id', t.id)
        .neq('sender_role', t.myRole)
        .gt('created_at', since)
      result[t.id] = count ?? 0
    }
    setCounts(result)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    refresh()
    const ids = threads.filter((t) => t.id).map((t) => t.id)
    if (ids.length === 0) return
    const channel = supabase
      .channel(`unread-${key}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `assignment_id=in.(${ids.join(',')})` }, refresh)
      .subscribe()
    return () => supabase.removeChannel(channel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, refresh])

  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  return { counts, total, refresh }
}
