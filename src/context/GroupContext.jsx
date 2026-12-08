import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Outlet, useParams, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import { Screen, Spinner } from '../components/ui'

// Loads everything about ONE group once, and shares it with all the
// group screens (home, wishlist, chat, host tools...).
const GroupContext = createContext(null)

export function GroupLayout() {
  const { id } = useParams()
  const { user } = useAuth()
  const [state, setState] = useState({ loading: true })

  const load = useCallback(async () => {
    const [groupRes, membersRes, assignmentRes, progressRes, santaThreadRes] = await Promise.all([
      supabase.from('groups').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('group_members')
        .select('user_id, joined_at, profiles(id, display_name, avatar_emoji)')
        .eq('group_id', id)
        .order('joined_at'),
      // RLS only returns rows I'm allowed to see: my own pairing (+ who my Santa was, after the reveal)
      supabase
        .from('assignments')
        .select('id, giver_id, receiver_id, gift_status')
        .eq('group_id', id),
      supabase.rpc('group_progress', { p_group: id }),
      supabase.rpc('my_santa_thread', { p_group: id }),
    ])

    const group = groupRes.data
    if (!group) {
      setState({ loading: false, notFound: true })
      return
    }

    const members = (membersRes.data ?? []).map((m) => ({
      id: m.user_id,
      name: m.profiles?.display_name ?? 'New member',
      emoji: m.profiles?.avatar_emoji ?? '🎄',
    }))
    const byId = Object.fromEntries(members.map((m) => [m.id, m]))
    const rows = assignmentRes.data ?? []
    const mine = rows.find((a) => a.giver_id === user.id) ?? null
    const santaRow = rows.find((a) => a.receiver_id === user.id) ?? null

    setState({
      loading: false,
      group,
      members,
      isHost: group.host_id === user.id,
      myAssignment: mine,
      giftee: mine ? byId[mine.receiver_id] ?? null : null,
      santaThreadId: santaThreadRes.data ?? null,
      // Only filled after the big reveal (RLS hides it before that)
      mySanta: santaRow ? byId[santaRow.giver_id] ?? null : null,
      progress: progressRes.data?.[0] ?? { total: 0, not_started: 0, bought: 0, wrapped: 0, ready: 0 },
    })
  }, [id, user.id])

  useEffect(() => {
    load()
  }, [load])

  // Refresh when the group changes (e.g. host draws names, someone joins)
  useEffect(() => {
    const channel = supabase
      .channel(`group-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'groups', filter: `id=eq.${id}` }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_members', filter: `group_id=eq.${id}` }, () => load())
      .subscribe()
    // Also refresh when the app comes back to the foreground
    const onFocus = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [id, load])

  if (state.loading) return <Screen><Spinner /></Screen>
  if (state.notFound) return <Navigate to="/" replace />

  return (
    <GroupContext.Provider value={{ ...state, reload: load }}>
      <Outlet />
    </GroupContext.Provider>
  )
}

export function useGroup() {
  return useContext(GroupContext)
}
