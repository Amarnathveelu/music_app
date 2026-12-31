import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ListMusic, Plus, X } from 'lucide-react'
import { apiRequest } from '../lib/api'
import { useAuthStore, useToastStore } from '../store/authStore'

export default function PlaylistAddModal({ song, onClose }) {
  const { user, openAuthModal } = useAuthStore()
  const toast = useToastStore((s) => s.push)
  const [playlists, setPlaylists] = useState([])
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    if (!song) return
    if (!user) {
      openAuthModal('Sign in to add songs to your playlists.')
      onClose?.()
      return
    }
    setLoading(true)
    apiRequest('/api/users/me/playlists')
      .then((d) => setPlaylists(d.items || []))
      .catch(() => setPlaylists([]))
      .finally(() => setLoading(false))
  }, [song, user])

  const handleAdd = async (playlist) => {
    try {
      await apiRequest(`/api/users/me/playlists/${playlist.id}/songs`, {
        method: 'POST',
        body: { song_id: song.id },
      })
      toast(`Added "${song.title}" to ${playlist.name}`, 'success')
      onClose?.()
    } catch (err) {
      toast(err.message || 'Could not add song', 'error')
    }
  }

  const handleCreateAndAdd = async (e) => {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true)
    try {
      const created = await apiRequest('/api/users/me/playlists', {
        method: 'POST',
        body: { name: newName.trim() },
      })
      await apiRequest(`/api/users/me/playlists/${created.id}/songs`, {
        method: 'POST',
        body: { song_id: song.id },
      })
      toast(`Created "${created.name}" and added song`, 'success')
      setNewName('')
      onClose?.()
    } catch (err) {
      toast(err.message || 'Could not create playlist', 'error')
    } finally {
      setCreating(false)
    }
  }

  return (
    <AnimatePresence>
      {song && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-md"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            className="relative z-10 w-full max-w-md glass-panel rounded-3xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-white">Add to Playlist</h3>
                <p className="text-xs text-txt-secondary truncate max-w-[260px]">{song.title}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full text-txt-secondary hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAndAdd} className="flex gap-2 mb-4">
              <input
                type="text"
                placeholder="New playlist name..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="glass-input flex-1"
                maxLength={80}
              />
              <button type="submit" disabled={creating || !newName.trim()} className="btn-primary px-4 py-2 text-xs">
                <Plus className="w-4 h-4" />
                Create
              </button>
            </form>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {loading ? (
                <p className="text-sm text-txt-secondary py-6 text-center">Loading playlists...</p>
              ) : playlists.length === 0 ? (
                <p className="text-sm text-txt-secondary py-6 text-center">No playlists yet. Create one above.</p>
              ) : (
                playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => handleAdd(pl)}
                    className="w-full glass-card rounded-xl px-4 py-3 flex items-center gap-3 text-left hover:border-accent-purple/40"
                  >
                    <div className="w-9 h-9 rounded-lg bg-accent-purple/20 flex items-center justify-center shrink-0">
                      <ListMusic className="w-4 h-4 text-accent-purple" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white truncate">{pl.name}</p>
                      <p className="text-xs text-txt-secondary">{(pl.song_ids || []).length} songs</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
