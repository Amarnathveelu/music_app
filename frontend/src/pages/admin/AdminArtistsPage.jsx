import React, { useEffect, useState } from 'react'
import { Loader2, Pencil, Plus, Sparkles, Trash2, Upload, X } from 'lucide-react'
import { apiRequest } from '../../lib/api'
import { useToastStore } from '../../store/authStore'
import MediaImage from '../../components/MediaImage'

const EMPTY = {
  name: '',
  bio: '',
  profile_image_drive_id: '',
  date_of_birth: '',
  languagesText: 'Tamil',
  genresText: '',
  is_featured: false,
}

export default function AdminArtistsPage() {
  const toast = useToastStore((s) => s.push)
  const [artists, setArtists] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  const loadAll = () => {
    setLoading(true)
    apiRequest('/api/admin/artists')
      .then((d) => setArtists(d.items || []))
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadAll() }, [])

  const openCreate = () => { setEditingId(null); setForm(EMPTY); setModalOpen(true) }
  const openEdit = (a) => {
    setEditingId(a.id)
    setForm({
      name: a.name || '',
      bio: a.bio || '',
      profile_image_drive_id: a.profile_image_drive_id || '',
      date_of_birth: a.date_of_birth || '',
      languagesText: (a.languages || []).join(', '),
      genresText: (a.genres || []).join(', '),
      is_featured: !!a.is_featured,
    })
    setModalOpen(true)
  }

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('kind', 'artist_image')
      const res = await apiRequest('/api/admin/upload/image', { method: 'POST', body: fd })
      setForm((p) => ({ ...p, profile_image_drive_id: res.drive_file_id }))
      toast('Artist portrait uploaded', 'success')
    } catch (err) {
      toast(err.message || 'Upload failed', 'error')
    } finally {
      setUploading(false)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const body = {
        name: form.name.trim(),
        bio: form.bio.trim(),
        profile_image_drive_id: form.profile_image_drive_id || null,
        date_of_birth: form.date_of_birth || null,
        languages: form.languagesText.split(',').map((s) => s.trim()).filter(Boolean),
        genres: form.genresText.split(',').map((s) => s.trim()).filter(Boolean),
        is_featured: form.is_featured,
      }
      if (editingId) {
        await apiRequest(`/api/admin/artists/${editingId}`, { method: 'PUT', body })
        toast('Artist updated', 'success')
      } else {
        await apiRequest('/api/admin/artists', { method: 'POST', body })
        toast('Artist added', 'success')
      }
      setModalOpen(false)
      loadAll()
    } catch (err) {
      toast(err.message || 'Save failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (a) => {
    if (!window.confirm(`Delete artist "${a.name}"?`)) return
    try {
      await apiRequest(`/api/admin/artists/${a.id}`, { method: 'DELETE' })
      setArtists((p) => p.filter((x) => x.id !== a.id))
      toast('Artist deleted', 'info')
    } catch (err) {
      toast(err.message || 'Delete failed', 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Artists &amp; Singers</h1>
          <p className="text-sm text-txt-secondary">Manage artist profiles, portraits, and featured status.</p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="w-4 h-4" /> Add Artist
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-txt-secondary">Loading artists...</div>
      ) : artists.length === 0 ? (
        <div className="glass-panel rounded-3xl p-12 text-center text-sm text-txt-secondary">No artists added yet.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {artists.map((a) => (
            <div key={a.id} className="glass-card rounded-2xl p-4 text-center space-y-3">
              <div className="w-24 h-24 mx-auto rounded-full overflow-hidden">
                <MediaImage driveFileId={a.profile_image_drive_id} alt={a.name} kind="artist" rounded="rounded-full" className="w-full h-full" />
              </div>
              <div>
                <h3 className="font-semibold text-white inline-flex items-center gap-1.5">
                  {a.name}
                  {a.is_featured && <Sparkles className="w-3.5 h-3.5 text-accent-blue" />}
                </h3>
                <p className="text-xs text-txt-secondary">{(a.languages || []).join(' · ') || 'Artist'}</p>
              </div>
              <div className="flex gap-2 pt-2 border-t border-white/10">
                <button type="button" onClick={() => openEdit(a)} className="btn-glass flex-1 py-1.5 text-xs">
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <button type="button" onClick={() => handleDelete(a)} className="p-2 rounded-full bg-white/5 hover:bg-rose-500/15 text-txt-secondary hover:text-rose-400">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
          <form onSubmit={handleSave} className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">{editingId ? 'Edit Artist' : 'Add Artist'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-2 rounded-full hover:bg-white/10 text-txt-secondary">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input required placeholder="Artist Name *" className="glass-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-white">Profile Portrait</label>
                <label className="btn-glass px-4 py-1.5 text-xs cursor-pointer">
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  Upload Image
                  <input type="file" accept="image/*" hidden onChange={handleImageUpload} disabled={uploading} />
                </label>
              </div>
              <input placeholder="Google Drive Image File ID" className="glass-input text-xs" value={form.profile_image_drive_id} onChange={(e) => setForm({ ...form, profile_image_drive_id: e.target.value })} />
            </div>
            <input placeholder="Languages (comma separated, e.g. Tamil, Hindi)" className="glass-input" value={form.languagesText} onChange={(e) => setForm({ ...form, languagesText: e.target.value })} />
            <input placeholder="Genres (comma separated, e.g. Melody, Pop)" className="glass-input" value={form.genresText} onChange={(e) => setForm({ ...form, genresText: e.target.value })} />
            <input type="date" className="glass-input" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} />
            <textarea rows={3} placeholder="Artist biography..." className="glass-input" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            <label className="inline-flex items-center gap-2 text-sm text-white cursor-pointer">
              <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
              Featured Artist on Home Page
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-glass">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Artist'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
