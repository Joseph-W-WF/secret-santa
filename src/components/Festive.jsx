import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { store } from '../lib/helpers'

// Snow + music settings, remembered on this phone.
const FestiveContext = createContext(null)

export function FestiveProvider({ children }) {
  const [snow, setSnow] = useState(() => store.get('snow', true))
  const [music, setMusic] = useState(false) // never auto-plays; phones block that anyway
  const player = useRef(null)

  useEffect(() => store.set('snow', snow), [snow])

  useEffect(() => {
    if (music) {
      player.current = playJingle()
    } else {
      player.current?.stop()
    }
    return () => player.current?.stop()
  }, [music])

  return (
    <FestiveContext.Provider value={{ snow, setSnow, music, setMusic }}>
      {children}
      {snow && <Snowfall />}
    </FestiveContext.Provider>
  )
}

export function useFestive() {
  return useContext(FestiveContext)
}

// Gentle snowflakes drifting down behind everything. Hidden if the phone
// has "reduce motion" switched on.
function Snowfall() {
  const flakes = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 4 + Math.random() * 6,
        duration: 9 + Math.random() * 10,
        delay: -Math.random() * 18,
        drift: (Math.random() - 0.5) * 80,
        opacity: 0.35 + Math.random() * 0.4,
      })),
    [],
  )
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden motion-reduce:hidden">
      {flakes.map((f) => (
        <span
          key={f.id}
          className="absolute -top-4 rounded-full bg-[#E8DCCB]"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            '--drift': `${f.drift}px`,
            animation: `snow ${f.duration}s linear ${f.delay}s infinite`,
          }}
        />
      ))}
    </div>
  )
}

// A soft music-box "Jingle Bells" (public domain, 1857) made with the
// Web Audio API, so we don't need any audio files.
function playJingle() {
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return { stop() {} }
  const ctx = new Ctx()
  const N = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99, g: 392.0 }
  // [note, beats]
  const tune = [
    ['E',1],['E',1],['E',2], ['E',1],['E',1],['E',2], ['E',1],['G',1],['C',1.5],['D',.5],['E',4],
    ['F',1],['F',1],['F',1.5],['F',.5], ['F',1],['E',1],['E',1],['E',.5],['E',.5],
    ['E',1],['D',1],['D',1],['E',1], ['D',2],['G',2],
    ['E',1],['E',1],['E',2], ['E',1],['E',1],['E',2], ['E',1],['G',1],['C',1.5],['D',.5],['E',4],
    ['F',1],['F',1],['F',1.5],['F',.5], ['F',1],['E',1],['E',1],['E',.5],['E',.5],
    ['G',1],['G',1],['F',1],['D',1], ['C',4],
  ]
  const beat = 0.28
  const loopLength = tune.reduce((sum, [, b]) => sum + b, 0) * beat + 1.5
  let stopped = false
  let timer = null

  function schedule(start) {
    let t = start
    for (const [note, beats] of tune) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.value = N[note]
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + beats * beat * 0.95)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + beats * beat)
      t += beats * beat
    }
  }

  function loop() {
    if (stopped) return
    schedule(ctx.currentTime + 0.05)
    timer = setTimeout(loop, loopLength * 1000)
  }
  ctx.resume().then(loop)

  return {
    stop() {
      stopped = true
      clearTimeout(timer)
      ctx.close().catch(() => {})
    },
  }
}

// The two little toggle buttons shown on the group home.
export function FestiveToggles() {
  const { snow, setSnow, music, setMusic } = useFestive()
  const base = 'flex h-11 w-11 items-center justify-center rounded-full border transition'
  return (
    <div className="flex gap-2">
      <button
        className={`${base} ${snow ? 'border-pine bg-pine-soft text-pine' : 'border-line bg-paper text-muted'}`}
        aria-pressed={snow}
        aria-label={snow ? 'Turn snow off' : 'Turn snow on'}
        onClick={() => setSnow(!snow)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 2v20M4 7l16 10M20 7L4 17M9 4l3 3 3-3M9 20l3-3 3 3" />
        </svg>
      </button>
      <button
        className={`${base} ${music ? 'border-berry bg-berry-soft text-berry' : 'border-line bg-paper text-muted'}`}
        aria-pressed={music}
        aria-label={music ? 'Stop music' : 'Play music'}
        onClick={() => setMusic(!music)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" />
        </svg>
      </button>
    </div>
  )
}
