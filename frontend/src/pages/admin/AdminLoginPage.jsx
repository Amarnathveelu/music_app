import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Loader2, Lock, Mail, ShieldCheck } from 'lucide-react'
import { useAuthStore, useToastStore } from '../../store/authStore'

export default function AdminLoginPage() {
  const login = useAuthStore((s) => s.login)
  const logout = useAuthStore((s) => s.logout)
  const toast = useToastStore((s) => s.push)
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const data = await login({ email: email.trim(), password })
      if (data.user?.role !== 'admin') {
        await logout()
        setError('This account does not have administrator privileges.')
        return
      }
      toast('Welcome to Admin Studio', 'success')
      navigate('/admin/dashboard', { replace: true })
    } catch (err) {
      setError(err.message || 'Authentication failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-bg-primary">
      <div className="w-full max-w-md glass-panel rounded-3xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-accent-purple/20 border border-accent-purple/40 flex items-center justify-center mb-2">
            <ShieldCheck className="w-7 h-7 text-accent-purple" />
          </div>
          <h1 className="font-display text-2xl font-bold text-white">Admin Studio</h1>
          <p className="text-sm text-txt-secondary">Restricted access for Auralis catalogue administrators.</p>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Mail className="w-4 h-4 text-txt-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              className="glass-input pl-10"
            />
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-txt-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="glass-input pl-10"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Sign In to Admin Studio'}
          </button>
        </form>

        <Link to="/" className="block text-center text-xs text-txt-secondary hover:text-white transition">
          ← Return to public site
        </Link>
      </div>
    </div>
  )
}
