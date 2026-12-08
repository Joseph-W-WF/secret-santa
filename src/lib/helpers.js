// Small helpers shared across screens.

// Days from today until a 'YYYY-MM-DD' date (negative = in the past).
export function daysUntil(dateString) {
  if (!dateString) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(dateString + 'T00:00:00')
  return Math.round((target - today) / 86400000)
}

// 'YYYY-MM-DD' -> 'Thu 24 Dec'
export function prettyDate(dateString) {
  if (!dateString) return ''
  return new Date(dateString + 'T00:00:00').toLocaleDateString('en-SG', {
    weekday: 'short', day: 'numeric', month: 'short',
  })
}

export function money(n) {
  if (n === null || n === undefined || n === '') return null
  return `$${Number(n).toLocaleString('en-SG', { maximumFractionDigits: 2 })}`
}

// localStorage can throw in private mode, so always wrap it.
export const store = {
  get(key, fallback = null) {
    try {
      const v = localStorage.getItem(key)
      return v === null ? fallback : JSON.parse(v)
    } catch {
      return fallback
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* ignore */
    }
  },
}

export const GIFT_STATUSES = [
  { id: 'not_started', label: 'Not yet' },
  { id: 'bought', label: 'Bought' },
  { id: 'wrapped', label: 'Wrapped' },
  { id: 'ready', label: 'Ready' },
]

// Make sure a user-typed link is safe to open (http/https only).
export function safeUrl(link) {
  if (!link) return null
  const withProtocol = /^https?:\/\//i.test(link) ? link : `https://${link}`
  try {
    const u = new URL(withProtocol)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

export function shortHost(link) {
  try {
    return new URL(link).hostname.replace(/^www\./, '')
  } catch {
    return link
  }
}
