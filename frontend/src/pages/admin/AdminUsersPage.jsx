import React, { useEffect, useState } from 'react'
import { Search, Shield, UserCheck, UserX } from 'lucide-react'
import { apiRequest } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { useToastStore } from '../../store/authStore'

export default function AdminUsersPage() {
  const toast = useToastStore((s) => s.push)
  const [users, setUsers] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)

  const load = (q = '') => {
    setLoading(true)
    apiRequest(`/api/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`)
      .then((d) => setUsers(d.items || []))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const toggleActive = async (u) => {
    try {
      const updated = await apiRequest(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        body: { is_active: !u.is_active },
      })
      setUsers((p) => p.map((x) => (x.id === u.id ? updated : x)))
      toast(`${u.email} ${updated.is_active ? 'activated' : 'deactivated'}`, 'success')
    } catch (err) {
      toast(err.message || 'Update failed', 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Users</h1>
        <p className="text-sm text-txt-secondary">Manage registered accounts and access status. Passwords are never exposed.</p>
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); load(query.trim()) }}
        className="flex gap-2 max-w-md"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-txt-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or email..."
            className="glass-input pl-10"
          />
        </div>
        <button type="submit" className="btn-glass px-5">Search</button>
      </form>

      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase text-txt-secondary">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Joined</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-txt-secondary">Loading users...</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-txt-secondary">No users found.</td></tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-white">{u.full_name}</p>
                      <p className="text-xs text-txt-secondary">{u.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1 text-xs capitalize text-purple-200">
                        <Shield className="w-3.5 h-3.5 text-accent-purple" />
                        {u.role}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-txt-secondary text-xs">{formatDate(u.created_at)}</td>
                    <td className="px-5 py-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs ${u.is_active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
                        {u.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleActive(u)}
                        className="btn-glass px-3.5 py-1.5 text-xs"
                      >
                        {u.is_active ? <><UserX className="w-3.5 h-3.5" /> Disable</> : <><UserCheck className="w-3.5 h-3.5" /> Enable</>}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
