import React, { useState } from 'react'
import { Loader2, Mail, Shield, User } from 'lucide-react'
import { apiRequest } from '../lib/api'
import { formatDate } from '../lib/format'
import { useAuthStore, useToastStore } from '../store/authStore'

export default function ProfilePage() {
  const { user, setUser } = useAuthStore()
  const toast = useToastStore((s) => s.push)
  const [fullName, setFullName] = useState(user?.full_name || '')
  const [saving, setSaving] = useState(false)

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const data = await apiRequest('/api/users/me/profile', {
        method: 'PATCH',
        body: { full_name: fullName.trim() },
      })
      setUser(data.user)
      toast('Profile updated', 'success')
    } catch (err) {
      toast(err.message || 'Could not update profile', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <h1 className="font-display text-3xl font-bold text-white">Your Profile</h1>

      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-accent-purple to-accent-blue flex items-center justify-center text-white text-2xl font-bold">
            {(user?.full_name || 'U')[0].toUpperCase()}
          </div>
          <div>
            <h2 className="text-xl font-semibold text-white">{user?.full_name}</h2>
            <p className="text-sm text-txt-secondary inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" />
              {user?.email}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4 pt-4 border-t border-white/10">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-txt-secondary">Display Name</label>
            <div className="relative">
              <User className="w-4 h-4 text-txt-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="glass-input pl-10"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5">
              <p className="text-xs text-txt-muted">Account Role</p>
              <p className="font-medium text-white inline-flex items-center gap-1.5 mt-1 capitalize">
                <Shield className="w-3.5 h-3.5 text-accent-purple" />
                {user?.role || 'user'}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5">
              <p className="text-xs text-txt-muted">Member Since</p>
              <p className="font-medium text-white mt-1">{formatDate(user?.created_at)}</p>
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  )
}
