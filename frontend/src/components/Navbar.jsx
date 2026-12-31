import React, { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Compass,
  Home,
  Library,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  User,
  Waves,
  X,
} from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import { usePlayerStore } from '../store/playerStore'

const navItems = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/library', label: 'Library', icon: Library, authOnly: true },
]

export default function Navbar() {
  const { user, logout } = useAuthStore()
  const resetPlayer = usePlayerStore((s) => s.reset)
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleSearch = (e) => {
    e.preventDefault()
    if (searchTerm.trim()) {
      navigate(`/explore?q=${encodeURIComponent(searchTerm.trim())}`)
      setMobileOpen(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    resetPlayer()
    setMobileOpen(false)
    navigate('/')
  }

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled ? 'glass-nav py-3' : 'bg-transparent py-4'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-purple via-indigo-500 to-accent-blue flex items-center justify-center shadow-glow-purple group-hover:scale-105 transition-transform">
            <Waves className="w-5 h-5 text-white" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            Auralis
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-1 bg-white/[0.04] border border-white/[0.08] rounded-full p-1 backdrop-blur-md">
          {navItems
            .filter((item) => !item.authOnly || user)
            .map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-white/15 text-white shadow-sm'
                      : 'text-txt-secondary hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
        </nav>

        <form onSubmit={handleSearch} className="hidden lg:flex items-center relative max-w-xs w-full">
          <Search className="w-4 h-4 text-txt-muted absolute left-3.5 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search songs, albums, artists..."
            className="w-full rounded-full pl-10 pr-4 py-1.5 text-sm bg-white/[0.06] border border-white/[0.1] text-white placeholder:text-txt-muted outline-none focus:border-accent-purple/60 focus:bg-white/[0.1] transition"
          />
        </form>

        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          {user ? (
            <>
              {user.role === 'admin' && (
                <Link
                  to="/admin/dashboard"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-accent-purple/20 border border-accent-purple/40 text-purple-200 hover:bg-accent-purple/30 transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin
                </Link>
              )}
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.12] transition text-sm text-white"
              >
                <User className="w-4 h-4 text-accent-blue" />
                <span className="max-w-[110px] truncate">{user.full_name}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 rounded-full text-txt-secondary hover:text-white hover:bg-white/10 transition"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-glass px-5 py-2 text-xs">
                Sign In
              </Link>
              <Link to="/register" className="btn-primary px-5 py-2 text-xs">
                Create Free Account
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="md:hidden p-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-white"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden mx-4 mt-3 glass-panel rounded-2xl p-4 space-y-3">
          <form onSubmit={handleSearch} className="relative">
            <Search className="w-4 h-4 text-txt-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search music..."
              className="glass-input pl-10"
            />
          </form>
          <div className="flex flex-col gap-1">
            {navItems
              .filter((item) => !item.authOnly || user)
              .map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      isActive ? 'bg-white/15 text-white' : 'text-txt-secondary hover:bg-white/5 hover:text-white'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </NavLink>
              ))}
          </div>
          <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
            {user ? (
              <>
                {user.role === 'admin' && (
                  <Link
                    to="/admin/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="btn-glass w-full justify-center"
                  >
                    <ShieldCheck className="w-4 h-4 text-accent-purple" />
                    Admin Dashboard
                  </Link>
                )}
                <Link
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="btn-glass w-full justify-center"
                >
                  <User className="w-4 h-4" />
                  {user.full_name}
                </Link>
                <button type="button" onClick={handleLogout} className="btn-glass w-full justify-center text-rose-300">
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-glass w-full justify-center">
                  Sign In
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary w-full justify-center">
                  Create Free Account
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
