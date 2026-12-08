import { NavLink, useParams } from 'react-router-dom'

const icons = {
  home: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></>,
  gift: <><rect x="3" y="8" width="18" height="13" rx="2" /><path d="M12 8v13M3 12h18" /><path d="M12 8C10 4 6 4 7 7c.5 1 3 1 5 1zM12 8c2-4 6-4 5-1-.5 1-3 1-5 1z" /></>,
  chat: <path d="M4 5h16v11H9l-5 4z" />,
}

// Bottom navigation inside a group. Kept to 3 items so it's simple for everyone.
export default function GroupNav({ unread = 0 }) {
  const { id } = useParams()
  const items = [
    { to: `/group/${id}`, label: 'Home', icon: 'home', end: true },
    { to: `/group/${id}/wishlist`, label: 'My wishlist', icon: 'gift' },
    { to: `/group/${id}/chat`, label: 'Chat', icon: 'chat', badge: unread },
  ]
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper">
      <ul className="mx-auto grid max-w-md grid-cols-3">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex min-h-16 flex-col items-center justify-center gap-1 text-[13px] ${
                  isActive ? 'font-extrabold text-berry' : 'font-bold text-muted'
                }`
              }
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {icons[item.icon]}
              </svg>
              {item.label}
              {item.badge > 0 && (
                <span className="absolute top-2 left-1/2 ml-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-berry px-1.5 text-xs font-extrabold text-white">
                  {item.badge}
                  <span className="sr-only"> unread</span>
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
