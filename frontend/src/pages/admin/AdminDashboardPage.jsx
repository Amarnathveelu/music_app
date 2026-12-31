import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  Disc3,
  HardDrive,
  Music2,
  Play,
  Tag,
  Users,
} from 'lucide-react'
import { apiRequest } from '../../lib/api'
import { formatBytes, formatDate } from '../../lib/format'

export default function AdminDashboardPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiRequest('/api/admin/dashboard')
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return <div className="py-16 text-center text-txt-secondary">Loading dashboard analytics...</div>
  }

  const stats = data?.stats || {}
  const cards = [
    { label: 'Registered Users', value: stats.total_users ?? 0, icon: Users, color: 'text-accent-blue' },
    { label: 'Total Songs', value: stats.total_songs ?? 0, icon: Music2, color: 'text-accent-purple' },
    { label: 'Total Albums', value: stats.total_albums ?? 0, icon: Disc3, color: 'text-accent-pink' },
    { label: 'Total Artists', value: stats.total_artists ?? 0, icon: Users, color: 'text-emerald-400' },
    { label: 'Total Genres', value: stats.total_genres ?? 0, icon: Tag, color: 'text-amber-400' },
    { label: 'Total Streams', value: stats.total_plays ?? 0, icon: Play, color: 'text-sky-400' },
    { label: 'Audio Storage', value: formatBytes(stats.storage_bytes), icon: HardDrive, color: 'text-violet-300' },
    { label: 'Drive Status', value: stats.drive_configured ? 'Configured' : 'Pending', icon: Activity, color: stats.drive_configured ? 'text-emerald-400' : 'text-amber-400' },
  ]

  const langs = data?.songs_by_language || []
  const maxCount = Math.max(1, ...langs.map((l) => l.count))

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Dashboard Overview</h1>
          <p className="text-sm text-txt-secondary mt-1">Real-time catalogue metrics and Drive storage summary.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/songs" className="btn-primary text-xs px-4 py-2">Add Song</Link>
          <Link to="/admin/storage" className="btn-glass text-xs px-4 py-2">Test Drive</Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-txt-secondary">{label}</span>
              <Icon className={`w-4 h-4 ${color}`} />
            </div>
            <p className="font-display text-2xl font-bold text-white">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Songs by Language Bar Chart */}
        <section className="glass-panel rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-white">Songs by Language</h2>
          {langs.length === 0 ? (
            <p className="text-sm text-txt-secondary py-6">No songs uploaded yet.</p>
          ) : (
            <div className="space-y-3">
              {langs.map((l) => (
                <div key={l.language} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-white font-medium">{l.language}</span>
                    <span className="text-txt-secondary">{l.count} tracks</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-accent-purple to-accent-blue transition-all duration-500"
                      style={{ width: `${(l.count / maxCount) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Admin Activity */}
        <section className="glass-panel rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-white">Recent Admin Activity</h2>
          {(data?.recent_activities || []).length === 0 ? (
            <p className="text-sm text-txt-secondary py-6">No admin activity logged yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {data.recent_activities.map((log) => (
                <div key={log.id} className="rounded-xl bg-white/[0.04] border border-white/10 px-4 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-white truncate">
                      <span className="capitalize font-medium text-accent-purple">{log.action}</span>{' '}
                      {log.entity_type}
                    </p>
                    <p className="text-xs text-txt-secondary truncate">{log.admin_email}</p>
                  </div>
                  <span className="text-[11px] text-txt-muted shrink-0">{formatDate(log.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
