import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, ListMusic, Pencil, Play, X } from 'lucide-react'
import { apiRequest } from '../lib/api'
import { usePlayerStore } from '../store/playerStore'
import { useToastStore } from '../store/authStore'
import SongRow from '../components/SongRow'

export default function PlaylistDetailPage() {
  const { playlistId } = useParams()
  const playTrack = usePlayerStore((s) => s.playTrack)
  const toast = useToastStore((s) => s.push)
  const [playlist, setPlaylist] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [nameInput, setNameInput] = useState('')

  useEffect(() => {
    setLoading(true)
    apiRequest(`/api/users/me/playlists/${playlistId}`)
      .then((d) => {
        setPlaylist(d)
        setNameInput(d.name || '')
      })
      .catch(() => setPlaylist(null))
      .finally(() => setLoading(false))
  }, [playlistId])

  const handleRename = async () => {
    if (!nameInput.trim()) return
    try {
      const updated = await apiRequest(`/api/users/me/playlists/${playlistId}`, {
        method: 'PUT',
        body: { name: nameInput.trim() },
      })
      setPlaylist((prev) => ({ ...prev, name: updated.name }))
      setEditing(false)
      toast('Playlist renamed', 'success')
    } catch (err) {
      toast(err.message || 'Rename failed', 'error')
    }
  }

  const handleRemoveSong = async (song) => {
    try {
      await apiRequest(`/api/users/me/playlists/${playlistId}/songs/${song.id}`, {
        method: 'DELETE',
      })
      setPlaylist((prev) => ({
        ...prev,
        songs: (prev.songs || []).filter((s) => s.id !== song.id),
      }))
      toast(`Removed "${song.title}"`, 'info')
    } catch (err) {
      toast(err.message || 'Could not remove song', 'error')
    }
  }

  if (loading) {
    return <div className="max-w-5xl mx-auto px-4 py-12 text-center text-txt-secondary">Loading playlist...</div>
  }

  if (!playlist) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-white font-semibold mb-4">Playlist not found.</p>
        <Link to="/library" className="btn-glass">Back to Library</Link>
      </div>
    )
  }

  const songs = playlist.songs || []

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Link to="/library" className="inline-flex items-center gap-2 text-sm text-txt-secondary hover:text-white transition">
        <ArrowLeft className="w-4 h-4" />
        Back to Library
      </Link>

      <div className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-end gap-6">
        <div className="w-32 h-32 rounded-2xl bg-gradient-to-br from-accent-purple/40 via-indigo-500/30 to-accent-blue/30 flex items-center justify-center shrink-0">
          <ListMusic className="w-12 h-12 text-white" />
        </div>
        <div className="flex-1 space-y-2 w-full">
          <span className="text-xs uppercase tracking-widest text-accent-blue font-semibold">Playlist</span>
          {editing ? (
            <div className="flex items-center gap-2 max-w-md">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="glass-input"
                autoFocus
              />
              <button type="button" onClick={handleRename} className="btn-primary p-2.5" aria-label="Save name">
                <Check className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => setEditing(false)} className="btn-glass p-2.5" aria-label="Cancel">
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">{playlist.name}</h1>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="p-2 rounded-full text-txt-secondary hover:text-white hover:bg-white/10"
                aria-label="Rename playlist"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>
          )}
          <p className="text-sm text-txt-secondary">{songs.length} songs</p>
          <div className="pt-2">
            <button
              type="button"
              disabled={songs.length === 0}
              onClick={() => songs.length > 0 && playTrack(songs[0], songs)}
              className="btn-primary"
            >
              <Play className="w-4 h-4 fill-white" />
              Play All
            </button>
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-3xl p-3 sm:p-5 space-y-1">
        {songs.length === 0 ? (
          <p className="text-sm text-txt-secondary text-center py-8">
            This playlist is empty. Explore music and add tracks!
          </p>
        ) : (
          songs.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              queueList={songs}
              onRemove={handleRemoveSong}
            />
          ))
        )}
      </div>
    </div>
  )
}
