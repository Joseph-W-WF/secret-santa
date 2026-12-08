import { useMemo } from 'react'

const COLORS = ['#B3362F', '#2E5B45', '#D9A441', '#F3C766', '#FFFFFF', '#E3EDE6']

// A burst of falling paper confetti. Pure CSS, no library.
export default function Confetti({ pieces = 70 }) {
  const bits = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        w: 6 + Math.random() * 6,
        h: 10 + Math.random() * 8,
        color: COLORS[i % COLORS.length],
        duration: 2.2 + Math.random() * 1.8,
        delay: Math.random() * 0.6,
        drift: (Math.random() - 0.5) * 160,
        spin: 360 + Math.random() * 720,
      })),
    [pieces],
  )
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden motion-reduce:hidden">
      {bits.map((b) => (
        <span
          key={b.id}
          className="absolute -top-6 rounded-[2px]"
          style={{
            left: `${b.left}%`,
            width: b.w,
            height: b.h,
            background: b.color,
            '--drift': `${b.drift}px`,
            '--spin': `${b.spin}deg`,
            animation: `fall ${b.duration}s cubic-bezier(.2,.6,.4,1) ${b.delay}s forwards`,
          }}
        />
      ))}
    </div>
  )
}
