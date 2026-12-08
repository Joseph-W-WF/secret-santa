import { Link } from 'react-router-dom'
import { createPortal } from 'react-dom'
// Small reusable building blocks, so every screen looks consistent.

// The bottom menu (GroupNav) is 64px tall plus the phone's home-bar area.
// Pages that show it need enough bottom padding to scroll their last item above it.
export const NAV_CLEARANCE = 'calc(max(env(safe-area-inset-bottom), 12px) + 88px)'
const PLAIN_BOTTOM = 'calc(max(env(safe-area-inset-bottom), 12px) + 24px)'

export function Screen({ children, className = '', withNav = false }) {
  return (
    <main
      className={`safe-top relative z-10 mx-auto flex min-h-full w-full max-w-md flex-col gap-5 px-5 ${className}`}
      style={{ paddingBottom: withNav ? NAV_CLEARANCE : PLAIN_BOTTOM }}
    >
      {children}
    </main>
  )
}

const buttonStyles = {
  primary: 'bg-berry text-white active:bg-berry-dark',
  secondary: 'bg-paper text-ink border-2 border-line active:bg-sand',
  green: 'bg-pine text-white active:opacity-90',
  ghost: 'bg-transparent text-berry underline-offset-4 hover:underline',
}

export function Button({ variant = 'primary', loading = false, className = '', children, ...props }) {
  return (
    <button
      className={`min-h-13 rounded-2xl px-5 text-[17px] font-extrabold transition disabled:opacity-50 ${buttonStyles[variant]} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? 'Just a sec…' : children}
    </button>
  )
}

// A text input with a visible label (better for accessibility and older users).
export function Field({ label, hint, id, className = '', ...props }) {
  return (
    <label htmlFor={id} className="flex flex-col gap-2">
      <span className="text-[15px] font-bold">{label}</span>
      <input
        id={id}
        className={`min-h-13 rounded-2xl border-2 border-line bg-paper px-4 text-[17px] outline-none focus:border-berry ${className}`}
        {...props}
      />
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </label>
  )
}

export function ErrorText({ children }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-2xl bg-berry-soft px-4 py-3 text-[15px] font-semibold text-berry-dark">
      {children}
    </p>
  )
}

export function Title({ kicker, children }) {
  return (
    <div className="flex flex-col gap-1">
      {kicker && <p className="text-base font-semibold text-muted">{kicker}</p>}
      <h1 className="font-display text-[32px] leading-tight font-bold">{children}</h1>
    </div>
  )
}

// The gold-ribbon gift box used for logos and the giftee card.
export function GiftBadge({ size = 72 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <rect width="512" height="512" rx="112" fill="#B3362F" />
      <rect x="236" width="40" height="512" fill="#D9A441" />
      <rect y="236" width="512" height="40" fill="#D9A441" />
      <path
        d="M256 236c-40-70-110-70-100-25 6 28 60 30 100 25zM256 236c40-70 110-70 100-25-6 28-60 30-100 25z"
        fill="none" stroke="#F3C766" strokeWidth="18" strokeLinejoin="round"
      />
    </svg>
  )
}

export function Spinner() {
  return (
    <div className="flex flex-1 items-center justify-center" role="status" aria-label="Loading">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-line border-t-berry" />
    </div>
  )
}

export function BackLink({ to, children = 'Back' }) {
  return (
    <Link to={to} className="flex min-h-11 items-center gap-1 self-start pt-1 text-[15px] font-bold text-muted">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
        <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {children}
    </Link>
  )
}

// A panel that slides up from the bottom, for confirmations and forms.
// (We never use window.confirm: it looks ugly and blocks the page.)
// Rendered with a portal straight into <body>, so it always sits above the bottom menu.
export function Sheet({ open, onClose, title, children }) {
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" className="absolute inset-0 bg-ink/40 animate-[fade_.2s_ease-out]" onClick={onClose} />
      <div className="safe-bottom relative z-10 flex max-h-[90vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-[28px] bg-cream px-5 pt-3 animate-[slideup_.25s_ease-out]">
        <div className="mx-auto h-1.5 w-12 rounded-full bg-line" aria-hidden="true" />
        {title && <h2 className="font-display text-2xl font-bold">{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function Card({ className = '', children }) {
  return <div className={`rounded-3xl border border-line bg-paper p-5 ${className}`}>{children}</div>
}

export function Chip({ tone = 'paper', children }) {
  const tones = {
    paper: 'bg-paper border border-line text-muted',
    pine: 'bg-pine-soft text-pine',
    gold: 'bg-gold-soft text-gold-ink',
    berry: 'bg-berry-soft text-berry-dark',
  }
  return <span className={`rounded-full px-3 py-1.5 text-[15px] font-extrabold ${tones[tone]}`}>{children}</span>
}
