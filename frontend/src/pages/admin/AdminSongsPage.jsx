import React, { useEffect, useState } from 'react'
import { Loader2, Music2, Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import { apiRequest } from '../../lib/api'
import { formatBytes, formatDuration } from '../../lib/format'
import { useToastStore } from '../../store/authStore'
import { getStreamUrl } from '../../lib/media'

const EMPTY_FORM = {
  title: '',
  album_id: '',
  artist_ids: [],
  genre_ids: [],
  language: 'Tamil',
  duration: 0,
  release_date: '',
  audio_drive_file_id: '',
  audio_mime_type: 'audio/mpeg',
  audio_size_bytes: 0,
  cover_drive_file_id: '',
  description: '',
  lyrics: '',
  is_active: true,
}

export default function AdminSongsPage() {
  const toast = useToastStore((s) => s.push)
  const [songs, setSongs] = useState([])
  const [albums, setAlbums] = useState([])
  const [artists, setArtists] = useState([])
  const [genres, setGenres] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [uploadingAudio, setUploadingAudio] = useState(false)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [saving, setSaving] = useState(false)

  const loadAll = () => {
    setLoading(true)
    Promise.all([
      apiRequest('/api/admin/songs'),
      apiRequest('/api/admin/albums'),
      apiRequest('/api/admin/artists'),
      apiRequest('/api/admin/genres'),
    ])
      .then(([s, al, ar, g]) => {
        setSongs(s.items || [])
        setAlbums(al.items || [])
        setArtists(ar.items || [])
        setGenres(g.items || [])
      })
      .catch((err) => toast(err.message || 'Failed to load songs', 'error'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadAll()
  }, [])

  const openCreate = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  const openEdit = (song) => {
    setEditingId(song.id)
    setForm({
      ...EMPTY_FORM,
      ...song,
      album_id: song.album_id || '',
      artist_ids: song.artist_ids || [],
      genre_ids: song.genre_ids || [],
    })
    setModalOpen(true)
  }

  const handleAudioUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingAudio(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('language', form.language)
      const res = await apiRequest('/api/admin/upload/audio', { method: 'POST', body: fd })
      setForm((prev) => ({
        ...prev,
        audio_drive_file_id: res.drive_file_id,
        audio_mime_type: res.mime_type,
        audio_size_bytes: res.size_bytes,
      }))
      toast('Audio uploaded to Google Drive', 'success')
    } catch (err) {
      toast(err.message || 'Audio upload failed', 'error')
    } finally {
      setUploadingAudio(false)
    }
  }

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingCover(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('kind', 'album_cover')
      const res = await apiRequest('/api/admin/upload/image', { method: 'POST', body: fd })
      setForm((prev) => ({ ...prev, cover_drive_file_id: res.drive_file_id }))
      toast('Cover uploaded to Google Drive', 'success')
    } catch (err) {
      toast(err.message || 'Cover upload failed', 'error')
    } finally {
      setUploadingCover(false)
    }
  }

  const toggleArrayId = (field, id) => {
    setForm((prev) => {
      const list = prev[field] || []
      return {
        ...prev,
        [field]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
      }
    })
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!form.audio_drive_file_id.trim()) {
      toast('Please upload an audio file or enter a Google Drive audio file ID.', 'error')
      return
    }
    setSaving(true)
    try {
      const body = {
        ...form,
        album_id: form.album_id || null,
        duration: Number(form.duration) || 0,
        audio_size_bytes: Number(form.audio_size_bytes) || 0,
        cover_drive_file_id: form.cover_drive_file_id || null,
        release_date: form.release_date || null,
      }
      if (editingId) {
        await apiRequest(`/api/admin/songs/${editingId}`, { method: 'PUT', body })
        toast('Song updated & synced', 'success')
      } else {
        await apiRequest('/api/admin/songs', { method: 'POST', body })
        toast('Song published & synced', 'success')
      }
      setModalOpen(false)
      loadAll()
    } catch (err) {
      toast(err.message || 'Could not save song', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (song) => {
    if (!window.confirm(`Delete "${song.title}"?`)) return
    try {
      await apiRequest(`/api/admin/songs/${song.id}`, { method: 'DELETE' })
      toast('Song deleted', 'info')
      setSongs((prev) => prev.filter((s) => s.id !== song.id))
    } catch (err) {
      toast(err.message || 'Delete failed', 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Songs</h1>
          <p className="text-sm text-txt-secondary">Upload MP3/WAV tracks to private Google Drive and manage metadata.</p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="w-4 h-4" /> Add Song
        </button>
      </div>

      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase text-txt-secondary">
              <tr>
                <th className="px-5 py-3.5">Title</th>
                <th className="px-5 py-3.5">Language</th>
                <th className="px-5 py-3.5">Duration</th>
                <th className="px-5 py-3.5">Size</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-txt-secondary">Loading songs...</td></tr>
              ) : songs.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-txt-secondary">No songs added yet. Click &ldquo;Add Song&rdquo; to upload.</td></tr>
              ) : (
                songs.map((song) => (
                  <tr key={song.id} className="hover:bg-white/[0.03] transition">
                    <td className="px-5 py-3.5 font-medium text-white flex items-center gap-2.5">
                      <Music2 className="w-4 h-4 text-accent-purple shrink-0" />
                      <span className="truncate max-w-[220px]">{song.title}</span>
                    </td>
                    <td className="px-5 py-3.5 text-txt-secondary">{song.language}</td>
                    <td className="px-5 py-3.5 text-txt-secondary tabular-nums">{formatDuration(song.duration)}</td>
                    <td className="px-5 py-3.5 text-txt-secondary tabular-nums">{formatBytes(song.audio_size_bytes)}</td>
                    <td className="px-5 py-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs ${song.is_active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/10 text-txt-muted'}`}>
                        {song.is_active ? 'Active' : 'Hidden'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-1 whitespace-nowrap">
                      <button type="button" onClick={() => openEdit(song)} className="p-2 rounded-lg text-txt-secondary hover:text-white hover:bg-white/10" aria-label="Edit">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => handleDelete(song)} className="p-2 rounded-lg text-txt-secondary hover:text-rose-400 hover:bg-rose-500/10" aria-label="Delete">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create/Edit Song Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
          <form onSubmit={handleSave} className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">{editingId ? 'Edit Song' : 'Add New Song'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-2 rounded-full hover:bg-white/10 text-txt-secondary">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-txt-secondary">Song Title *</label>
                <input required className="glass-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-txt-secondary">Language</label>
                <select className="glass-input" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
                  {['Tamil', 'English', 'Hindi', 'Other'].map((l) => (
                    <option key={l} value={l} className="bg-bg-secondary">{l}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-txt-secondary">Album</label>
                <select className="glass-input" value={form.album_id} onChange={(e) => setForm({ ...form, album_id: e.target.value })}>
                  <option value="" className="bg-bg-secondary">Single / None</option>
                  {albums.map((a) => (
                    <option key={a.id} value={a.id} className="bg-bg-secondary">{a.title}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-txt-secondary">Duration (seconds)</label>
                <input type="number" min={0} className="glass-input" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-txt-secondary">Release Date</label>
                <input type="date" className="glass-input" value={form.release_date || ''} onChange={(e) => setForm({ ...form, release_date: e.target.value })} />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-sm text-white cursor-pointer">
                  <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                  Active (visible &amp; streamable)
                </label>
              </div>
            </div>

            {/* Audio Upload */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-white">Audio File (MP3/WAV/FLAC/OGG) *</label>
                <label className="btn-glass px-4 py-1.5 text-xs cursor-pointer">
                  {uploadingAudio ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {uploadingAudio ? 'Uploading...' : 'Upload to Drive'}
                  <input type="file" accept="audio/*" hidden onChange={handleAudioUpload} disabled={uploadingAudio} />
                </label>
              </div>
              <input
                required
                placeholder="Google Drive Audio File ID"
                className="glass-input text-xs"
                value={form.audio_drive_file_id}
                onChange={(e) => setForm({ ...form, audio_drive_file_id: e.target.value })}
              />
              {editingId && (
                <audio controls className="w-full h-9 mt-2" src={getStreamUrl(editingId)} crossOrigin="use-credentials" />
              )}
            </div>

            {/* Cover Upload */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-white">Track Cover Image (Optional)</label>
                <label className="btn-glass px-4 py-1.5 text-xs cursor-pointer">
                  {uploadingCover ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  Upload Cover
                  <input type="file" accept="image/*" hidden onChange={handleCoverUpload} disabled={uploadingCover} />
                </label>
              </div>
              <input
                placeholder="Google Drive Cover File ID"
                className="glass-input text-xs"
                value={form.cover_drive_file_id || ''}
                onChange={(e) => setForm({ ...form, cover_drive_file_id: e.target.value })}
              />
            </div>

            {/* Artists multi-select */}
            <div className="space-y-1.5">
              <label className="text-xs text-txt-secondary">Artists</label>
              <div className="flex flex-wrap gap-2">
                {artists.map((a) => {
                  const selected = form.artist_ids.includes(a.id)
                  return (
                    <button
                      type="button"
                      key={a.id}
                      onClick={() => toggleArrayId('artist_ids', a.id)}
                      className={`px-3 py-1 rounded-full text-xs border transition ${
                        selected ? 'bg-accent-purple/30 border-accent-purple text-white' : 'bg-white/5 border-white/10 text-txt-secondary'
                      }`}
                    >
                      {a.name}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Genres multi-select */}
            <div className="space-y-1.5">
              <label className="text-xs text-txt-secondary">Genres</label>
              <div className="flex flex-wrap gap-2">
                {genres.map((g) => {
                  const selected = form.genre_ids.includes(g.id)
                  return (
                    <button
                      type="button"
                      key={g.id}
                      onClick={() => toggleArrayId('genre_ids', g.id)}
                      className={`px-3 py-1 rounded-full text-xs border transition ${
                        selected ? 'bg-accent-blue/30 border-accent-blue text-white' : 'bg-white/5 border-white/10 text-txt-secondary'
                      }`}
                    >
                      {g.name}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-txt-secondary">Description</label>
              <textarea rows={2} className="glass-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-glass">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : editingId ? 'Save Changes' : 'Publish Song'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
