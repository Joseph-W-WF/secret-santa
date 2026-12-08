import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useGroup } from '../../context/GroupContext'
import { store } from '../../lib/helpers'
import { Screen } from '../../components/ui'
import Confetti from '../../components/Confetti'

// The "wow" moment: tap the gift box to unwrap it.
//   /group/:id/reveal            -> who I'm buying for
//   /group/:id/reveal?who=santa  -> who my Secret Santa was (after the big reveal)
export default function Reveal() {
  const { group, giftee, mySanta, myAssignment } = useGroup()
  const [params] = useSearchParams()
  const isSantaReveal = params.get('who') === 'santa'
  const person = isSantaReveal ? mySanta : giftee
  const [stage, setStage] = useState('closed') // closed -> shaking -> open

  if (!person) return <Navigate to={`/group/${group.id}`} replace />

  function unwrap() {
    if (stage !== 'closed') return
    navigator.vibrate?.(30)
    setStage('shaking')
    setTimeout(() => {
      setStage('open')
      navigator.vibrate?.([40, 60, 120]) // little buzz on Android
      store.set(isSantaReveal ? `santaSeen:${group.id}` : `revealSeen:${myAssignment?.id}`, true)
    }, 650)
  }

  const open = stage === 'open'

  return (
    <Screen className="items-center justify-center text-center">
      {open && <Confetti />}

      <p className="text-lg font-bold text-muted">
        {open ? (isSantaReveal ? 'Your Secret Santa was…' : "You're Secret Santa for…") : `${group.emoji} ${group.name}`}
      </p>

      {/* The gift box */}
      <button
        onClick={unwrap}
        disabled={open}
        aria-label={open ? '' : 'Tap to unwrap your gift'}
        className="relative flex h-72 w-72 items-end justify-center"
        style={{ animation: stage === 'shaking' ? 'wiggle .16s ease-in-out 4' : undefined }}
      >
        {!open ? (
          <>
            {/* lid */}
            <span className="absolute top-10 z-10 h-14 w-64 rounded-xl bg-berry-dark shadow-md">
              <span className="absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-gold" />
            </span>
            {/* bow */}
            <svg className="absolute top-0 z-20" width="120" height="60" viewBox="0 0 56 34" fill="none" stroke="#F3C766" strokeWidth="3.5" strokeLinejoin="round" aria-hidden="true">
              <path d="M28 17 C18 2 6 6 10 14 C13 20 22 19 28 17 Z" fill="#D9A441" />
              <path d="M28 17 C38 2 50 6 46 14 C43 20 34 19 28 17 Z" fill="#D9A441" />
            </svg>
            {/* box */}
            <span className="relative h-48 w-56 rounded-2xl bg-berry shadow-lg">
              <span className="absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-gold" />
            </span>
          </>
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-3 animate-[pop_.5s_ease-out]">
            <span className="flex h-28 w-28 items-center justify-center rounded-full bg-paper text-6xl shadow-md">{person.emoji}</span>
            <span className="font-display text-5xl leading-tight font-bold">{person.name}</span>
          </span>
        )}
      </button>

      {!open ? (
        <p className="text-xl font-extrabold text-berry">Tap the gift to unwrap</p>
      ) : (
        <div className="flex w-full flex-col gap-3 animate-[fade_.6s_ease-out]">
          {!isSantaReveal && (
            <>
              <p className="text-muted">Shh… keep it a secret! 🤫</p>
              <Link to={`/group/${group.id}/giftee`} className="flex min-h-13 items-center justify-center rounded-2xl bg-berry text-[17px] font-extrabold text-white">
                See {person.name}'s wishlist
              </Link>
            </>
          )}
          {isSantaReveal && <p className="text-muted">Don't forget to say thank you! 🎄</p>}
          <Link to={`/group/${group.id}`} className="flex min-h-13 items-center justify-center rounded-2xl border-2 border-line bg-paper text-[17px] font-extrabold">
            Back to group
          </Link>
        </div>
      )}
    </Screen>
  )
}
