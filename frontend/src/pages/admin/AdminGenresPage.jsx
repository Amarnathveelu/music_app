import React, { useEffect, useState } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { apiRequest } from '../../lib/api'
import { useToastStore } from '../../store/authStore'

export default function AdminGenresPage() {
  const toast = useToastStore((s) => s.push)
  const [genres, setGenres] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ name: '', description: '', color: '#8B5CF6' })
  const [saving, setSaving] = useState(false)

  const load = () => {
    setLoading(true)
    apiRequest('/api/admin/genres')
      .then((d) => setGenres(d.items || []))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await apiRequest('/api/admin/genres', { method: 'POST', body: form })
      toast('Genre created', 'success')
      setForm({ name: '', description: '', color: '#8B5CF6' })
      load()
    } catch (err) {
      toast(err.message || 'Could not create genre', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (g) => {
    if (!window.confirm(`Delete genre "${g.name}"?`)) return
    try {
      await apiRequest(`/api/admin/genres/${g.id}`, { method: 'DELETE' })
      setGenres((p) => p.filter((x) => x.id !== g.id))
      toast('Genre deleted', 'info')
    } catch (err) {
      toast(err.message || 'Delete failed', 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Genres</h1>
        <p className="text-sm text-txt-secondary">Organize music discovery cards by mood and genre.</p>
      </div>

      <form onSubmit={handleCreate} className="glass-panel rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <input
          required
          placeholder="Genre name (e.g. Melody)"
          className="glass-input sm:col-span-3"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          placeholder="Short description..."
          className="glass-input sm:col-span-5"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <input
          type="color"
          className="h-10 w-full sm:col-span-1 rounded-xl bg-transparent border border-white/15 cursor-pointer"
          value={form.color}
          onChange={(e) => setForm({ ...form, color: e.target.value })}
          title="Accent color"
        />
        <button type="submit" disabled={saving} className="btn-primary sm:col-span-3 justify-center">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Plus className="w-4 h-4" /> Add Genre</>}
        </button>
      </form>

      {loading ? (
        <div className="py-10 text-center text-txt-secondary">Loading genres...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {genres.map((g) => (
            <div
              key={g.id}
              className="glass-card rounded-2xl p-5 flex items-start justify-between gap-3"
              style={{ borderColor: `${g.color || '#8B5CF6'}44` }}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: g.color || '#8B5CF6' }} />
                  <h3 className="font-semibold text-white">{g.name}</h3>
                </div>
                {g.description && <p className="text-xs text-txt-secondary mt-1.5">{g.description}</p>}
              </div>
              <button type="button" onClick={() => handleDelete(g)} className="p-1.5 rounded-lg text-txt-muted hover:text-rose-400">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
