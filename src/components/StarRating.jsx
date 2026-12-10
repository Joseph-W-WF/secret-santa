// 1–5 star rating for wishlist items.
// - With onChange: tappable stars (each one is a 44px target, so it's easy on phones).
// - Without onChange: read-only stars (used on your giftee's wishlist).

export const STAR_LABELS = ['Nice to have', 'Would be nice', 'Would like', 'Really want', 'Dream gift!']

function Star({ filled, size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.9l-5.8 3.2 1.4-6.4L2.7 9.3l6.5-.7z"
        fill={filled ? '#D9A441' : 'none'}
        stroke={filled ? '#B8862E' : '#D8C7B0'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function StarRating({ value, onChange, size = 22, showLabel = true, label = 'How much they want it' }) {
  if (!onChange) {
    return (
      <span className="flex items-center gap-1.5" role="img" aria-label={`${value} out of 5 stars, ${STAR_LABELS[value - 1]}`}>
        <span className="flex">
          {[1, 2, 3, 4, 5].map((n) => <Star key={n} filled={n <= value} size={size - 4} />)}
        </span>
        {showLabel && <span className="text-sm font-bold text-gold-ink">{STAR_LABELS[value - 1]}</span>}
      </span>
    )
  }

  return (
    <span className="flex flex-wrap items-center gap-x-1">
      <span className="-ml-2.5 flex" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={n === value}
            aria-label={`${n} star${n > 1 ? 's' : ''}: ${STAR_LABELS[n - 1]}`}
            onClick={() => onChange(n)}
            className="flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-90"
          >
            <Star filled={n <= value} size={size} />
          </button>
        ))}
      </span>
      {showLabel && <span className="text-sm font-bold text-gold-ink">{STAR_LABELS[value - 1]}</span>}
    </span>
  )
}
