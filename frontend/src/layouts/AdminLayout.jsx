import React, { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Disc3,
  ExternalLink,
  HardDrive,
  LayoutDashboard,
  LogOut,
  Menu,
  Music2,
  Settings,
  Tag,
  Users,
  Waves,
  X,
} from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import { usePlayerStore } from '../store/playerStore'

const adminLinks = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/songs', label: 'Songs', icon: Music2 },
  { to: '/admin/albums', label: 'Albums', icon: Disc3 },
  { to: '/admin/artists', label: 'Artists', icon: Users },
  { to: '/admin/genres', label: 'Genres', icon: Tag },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/storage', label: 'Drive Storage', icon: HardDrive },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

export default function AdminLayout() {
  const { user, logout } = useAuthStore()
  const resetPlayer = usePlayerStore((s) => s.reset)
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    resetPlayer()
    navigate('/admin/login')
  }

  return (
    <div className="min-h-screen flex bg-bg-primary text-txt-primary">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-white/10 bg-bg-secondary/70 backdrop-blur-xl p-5 sticky top-0 h-screen">
        <Link to="/admin/dashboard" className="flex items-center gap-2.5 px-2 mb-8">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-purple to-accent-blue flex items-center justify-center shadow-glow-purple">
            <Waves className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-display font-bold text-white leading-none">Auralis</p>
            <p className="text-[10px] uppercase tracking-widest text-accent-blue mt-0.5">Admin Studio</p>
          </div>
        </Link>

        <nav className="flex-1 space-y-1">
          {adminLinks.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-accent-purple/20 text-white border border-accent-purple/35'
                    : 'text-txt-secondary hover:text-white hover:bg-white/[0.06]'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="pt-4 border-t border-white/10 space-y-2">
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-txt-secondary hover:text-white hover:bg-white/5 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View Public Site
          </Link>
          <div className="px-3 py-2 rounded-xl bg-white/[0.04] text-xs">
            <p className="font-medium text-white truncate">{user?.full_name}</p>
            <p className="text-txt-muted truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-500/10 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="absolute inset-0 bg-black/70" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 bg-bg-secondary border-r border-white/10 p-5 flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <span className="font-display font-bold text-white">Admin Studio</span>
              <button type="button" onClick={() => setSidebarOpen(false)} className="text-txt-secondary">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="space-y-1 flex-1">
              {adminLinks.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      isActive ? 'bg-accent-purple/20 text-white' : 'text-txt-secondary'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </NavLink>
              ))}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-2 text-sm text-rose-300"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-30 glass-nav px-4 py-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-white"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display font-bold text-white text-sm">Auralis Admin</span>
          <Link to="/" className="text-xs text-accent-blue">Site</Link>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
