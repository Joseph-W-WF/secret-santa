import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { GroupLayout } from './context/GroupContext'
import { FestiveProvider } from './components/Festive'
import { isConfigured } from './lib/supabase'
import { Screen, Spinner, Title } from './components/ui'
import SignIn from './pages/SignIn'
import SetName from './pages/SetName'
import Home from './pages/Home'
import JoinGroup from './pages/JoinGroup'
import CreateGroup from './pages/CreateGroup'
import GroupHome from './pages/group/GroupHome'
import Wishlist from './pages/group/Wishlist'
import GifteeWishlist from './pages/group/GifteeWishlist'
import Chat from './pages/group/Chat'
import Members from './pages/group/Members'
import Rules from './pages/group/Rules'
import Settings from './pages/group/Settings'
import Reveal from './pages/group/Reveal'

// Decides which screen to show based on whether you're signed in.
function Gate({ children }) {
  const { session, profile, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Screen><Spinner /></Screen>

  if (!session) {
    // Remember a /join/CODE link so we can send them back after sign-in
    if (location.pathname.startsWith('/join/')) sessionStorage.setItem('afterLogin', location.pathname)
    return <SignIn />
  }
  if (!profile) return <Screen><Spinner /></Screen>
  if (!profile.display_name) return <SetName />

  const saved = sessionStorage.getItem('afterLogin')
  if (saved) {
    sessionStorage.removeItem('afterLogin')
    return <Navigate to={saved} replace />
  }
  return children
}

function SetupNeeded() {
  return (
    <Screen className="justify-center">
      <Title kicker="Almost there">Connect Supabase</Title>
      <p className="text-muted">
        Copy <code>.env.example</code> to <code>.env</code> and paste in your Supabase URL and anon key,
        then restart <code>npm run dev</code>.
      </p>
    </Screen>
  )
}

export default function App() {
  if (!isConfigured) return <SetupNeeded />

  return (
    <AuthProvider>
      <ToastProvider>
        <FestiveProvider>
          <BrowserRouter>
            <Gate>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/join" element={<JoinGroup />} />
                <Route path="/join/:code" element={<JoinGroup />} />
                <Route path="/create" element={<CreateGroup />} />
                <Route path="/group/:id" element={<GroupLayout />}>
                  <Route index element={<GroupHome />} />
                  <Route path="wishlist" element={<Wishlist />} />
                  <Route path="giftee" element={<GifteeWishlist />} />
                  <Route path="chat" element={<Chat />} />
                  <Route path="members" element={<Members />} />
                  <Route path="rules" element={<Rules />} />
                  <Route path="settings" element={<Settings />} />
                  <Route path="reveal" element={<Reveal />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Gate>
          </BrowserRouter>
        </FestiveProvider>
      </ToastProvider>
    </AuthProvider>
  )
}
