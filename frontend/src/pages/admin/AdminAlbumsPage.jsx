import React, { useEffect, useState } from 'react'
import { Disc3, Loader2, Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import { apiRequest } from '../../lib/api'
import { useToastStore } from '../../store/authStore'
import MediaImage from '../../components/MediaImage'

const EMPTY = {
  title: '',
  artist_ids: [],
  genre_ids: [],
  cover_drive_file_id: '',
  release_date: '',
  language: 'Tamil',
  description: '',
  is_published: true,
}

export default function AdminAlbumsPage() {
  const toast = useToastStore((s) => s.push)
  const [albums, setAlbums] = useState([])
  const [artists, setArtists] = useState([])
  const [genres, setGenres] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  const loadAll = () => {
    setLoading(true)
    Promise.all([
      apiRequest('/api/admin/albums'),
      apiRequest('/api/admin/artists'),
      apiRequest('/api/admin/genres'),
    ])
      .then(([al, ar, g]) => {
        setAlbums(al.items || [])
        setArtists(ar.items || [])
        setGenres(g.items || [])
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadAll() }, [])

  const openCreate = () => { setEditingId(null); setForm(EMPTY); setModalOpen(true) }
  const openEdit = (al) => {
    setEditingId(al.id)
    setForm({ ...EMPTY, ...al, cover_drive_file_id: al.cover_drive_file_id || '', artist_ids: al.artist_ids || [], genre_ids: al.genre_ids || [] })
    setModalOpen(true)
  }

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('kind', 'album_cover')
      const res = await apiRequest('/api/admin/upload/image', { method: 'POST', body: fd })
      setForm((p) => ({ ...p, cover_drive_file_id: res.drive_file_id }))
      toast('Album cover uploaded to Drive', 'success')
    } catch (err) {
      toast(err.message || 'Upload failed', 'error')
    } finally {
      setUploading(false)
    }
  }

  const toggleArr = (field, id) =>
    setForm((p) => ({
      ...p,
      [field]: p[field].includes(id) ? p[field].filter((x) => x !== id) : [...p[field], id],
    }))

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const body = { ...form, cover_drive_file_id: form.cover_drive_file_id || null, release_date: form.release_date || null }
      if (editingId) {
        await apiRequest(`/api/admin/albums/${editingId}`, { method: 'PUT', body })
        toast('Album updated', 'success')
      } else {
        await apiRequest('/api/admin/albums', { method: 'POST', body })
        toast('Album created', 'success')
      }
      setModalOpen(false)
      loadAll()
    } catch (err) {
      toast(err.message || 'Save failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (al) => {
    if (!window.confirm(`Delete album "${al.title}"?`)) return
    try {
      await apiRequest(`/api/admin/albums/${al.id}`, { method: 'DELETE' })
      setAlbums((p) => p.filter((x) => x.id !== al.id))
      toast('Album deleted', 'info')
    } catch (err) {
      toast(err.message || 'Delete failed', 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Albums</h1>
          <p className="text-sm text-txt-secondary">Create and publish album collections with Drive-hosted covers.</p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="w-4 h-4" /> Create Album
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-txt-secondary">Loading albums...</div>
      ) : albums.length === 0 ? (
        <div className="glass-panel rounded-3xl p-12 text-center text-sm text-txt-secondary">
          No albums yet. Click &ldquo;Create Album&rdquo; to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {albums.map((al) => (
            <div key={al.id} className="glass-card rounded-2xl p-4 space-y-3">
              <MediaImage driveFileId={al.cover_drive_file_id} alt={al.title} kind="album" className="aspect-square w-full" />
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-semibold text-white truncate">{al.title}</h3>
                  <p className="text-xs text-txt-secondary">{al.language} · {(al.song_ids || []).length} tracks</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] ${al.is_published ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/10 text-txt-muted'}`}>
                  {al.is_published ? 'Published' : 'Draft'}
                </span>
              </div>
              <div className="flex gap-2 pt-2 border-t border-white/10">
                <button type="button" onClick={() => openEdit(al)} className="btn-glass flex-1 py-1.5 text-xs">
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <button type="button" onClick={() => handleDelete(al)} className="p-2 rounded-full bg-white/5 hover:bg-rose-500/15 text-txt-secondary hover:text-rose-400">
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
          <form onSubmit={handleSave} className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                <Disc3 className="w-5 h-5 text-accent-purple" />
                {editingId ? 'Edit Album' : 'Create Album'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-2 rounded-full hover:bg-white/10 text-txt-secondary">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs text-txt-secondary">Title *</label>
                <input required className="glass-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-txt-secondary">Language</label>
                <select className="glass-input" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
                  {['Tamil', 'English', 'Hindi', 'Other'].map((l) => <option key={l} value={l} className="bg-bg-secondary">{l}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-txt-secondary">Release Date</label>
                <input type="date" className="glass-input" value={form.release_date || ''} onChange={(e) => setForm({ ...form, release_date: e.target.value })} />
              </div>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-white">Cover Image</label>
                <label className="btn-glass px-4 py-1.5 text-xs cursor-pointer">
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  Upload Cover
                  <input type="file" accept="image/*" hidden onChange={handleCoverUpload} disabled={uploading} />
                </label>
              </div>
              <input placeholder="Google Drive Cover File ID" className="glass-input text-xs" value={form.cover_drive_file_id} onChange={(e) => setForm({ ...form, cover_drive_file_id: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-txt-secondary">Artists</label>
              <div className="flex flex-wrap gap-2">
                {artists.map((a) => (
                  <button type="button" key={a.id} onClick={() => toggleArr('artist_ids', a.id)} className={`px-3 py-1 rounded-full text-xs border ${form.artist_ids.includes(a.id) ? 'bg-accent-purple/30 border-accent-purple text-white' : 'bg-white/5 border-white/10 text-txt-secondary'}`}>
                    {a.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-txt-secondary">Genres</label>
              <div className="flex flex-wrap gap-2">
                {genres.map((g) => (
                  <button type="button" key={g.id} onClick={() => toggleArr('genre_ids', g.id)} className={`px-3 py-1 rounded-full text-xs border ${form.genre_ids.includes(g.id) ? 'bg-accent-blue/30 border-accent-blue text-white' : 'bg-white/5 border-white/10 text-txt-secondary'}`}>
                    {g.name}
                  </button>
                ))}
              </div>
            </div>
            <textarea rows={2} placeholder="Album description..." className="glass-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <label className="inline-flex items-center gap-2 text-sm text-white cursor-pointer">
              <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
              Published (visible in public catalogue)
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-glass">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Album'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
