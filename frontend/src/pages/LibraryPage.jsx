import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Heart, ListMusic, Plus, Trash2 } from 'lucide-react'
import { apiRequest } from '../lib/api'
import { useToastStore } from '../store/authStore'
import SongRow from '../components/SongRow'
import PlaylistAddModal from '../components/PlaylistAddModal'

export default function LibraryPage() {
  const toast = useToastStore((s) => s.push)
  const [tab, setTab] = useState('playlists')
  const [playlists, setPlaylists] = useState([])
  const [favorites, setFavorites] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [playlistSong, setPlaylistSong] = useState(null)

  const loadAll = () => {
    setLoading(true)
    Promise.allSettled([
      apiRequest('/api/users/me/playlists'),
      apiRequest('/api/users/me/favorites'),
      apiRequest('/api/users/me/history'),
    ])
      .then(([pl, fav, hist]) => {
        if (pl.status === 'fulfilled') setPlaylists(pl.value.items || [])
        if (fav.status === 'fulfilled') setFavorites(fav.value.items || [])
        if (hist.status === 'fulfilled') setHistory(hist.value.items || [])
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadAll()
  }, [])

  const handleCreatePlaylist = async (e) => {
    e.preventDefault()
    if (!newName.trim()) return
    try {
      const created = await apiRequest('/api/users/me/playlists', {
        method: 'POST',
        body: { name: newName.trim() },
      })
      setPlaylists((prev) => [created, ...prev])
      setNewName('')
      toast(`Created playlist "${created.name}"`, 'success')
    } catch (err) {
      toast(err.message || 'Could not create playlist', 'error')
    }
  }

  const handleDeletePlaylist = async (id) => {
    try {
      await apiRequest(`/api/users/me/playlists/${id}`, { method: 'DELETE' })
      setPlaylists((prev) => prev.filter((p) => p.id !== id))
      toast('Playlist deleted', 'info')
    } catch (err) {
      toast(err.message || 'Delete failed', 'error')
    }
  }

  const tabs = [
    { id: 'playlists', label: 'Playlists', icon: ListMusic, count: playlists.length },
    { id: 'favorites', label: 'Favourites', icon: Heart, count: favorites.length },
    { id: 'history', label: 'Recently Played', icon: Clock, count: history.length },
  ]

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">Your Library</h1>
        <p className="text-sm text-txt-secondary mt-1">Manage your playlists, favourites, and listening history.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {tabs.map(({ id, label, icon: Icon, count }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium transition ${
              tab === id
                ? 'bg-gradient-to-r from-accent-purple to-indigo-500 text-white shadow-glow-purple'
                : 'bg-white/[0.06] border border-white/10 text-txt-secondary hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
            <span className="text-xs opacity-75">({count})</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="glass-panel rounded-3xl p-12 text-center text-sm text-txt-secondary">
          Loading your library...
        </div>
      ) : tab === 'playlists' ? (
        <div className="space-y-6">
          <form onSubmit={handleCreatePlaylist} className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Create a new playlist..."
              className="glass-input flex-1"
              maxLength={80}
            />
            <button type="submit" disabled={!newName.trim()} className="btn-primary shrink-0">
              <Plus className="w-4 h-4" />
              Create Playlist
            </button>
          </form>

          {playlists.length === 0 ? (
            <div className="glass-panel rounded-3xl p-12 text-center text-sm text-txt-secondary">
              No playlists yet. Create one above to organize your favourite tracks.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {playlists.map((pl) => (
                <div key={pl.id} className="glass-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <Link to={`/playlists/${pl.id}`} className="flex items-start gap-4 group">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-accent-purple/30 to-accent-blue/25 flex items-center justify-center shrink-0">
                      <ListMusic className="w-6 h-6 text-white" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base text-white truncate group-hover:text-accent-blue transition">
                        {pl.name}
                      </h3>
                      <p className="text-xs text-txt-secondary mt-0.5">{(pl.song_ids || []).length} songs</p>
                      {pl.description && (
                        <p className="text-xs text-txt-muted line-clamp-2 mt-1">{pl.description}</p>
                      )}
                    </div>
                  </Link>
                  <div className="flex items-center justify-between pt-3 border-t border-white/10">
                    <Link to={`/playlists/${pl.id}`} className="text-xs font-medium text-accent-blue hover:underline">
                      Open Playlist
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeletePlaylist(pl.id)}
                      className="p-1.5 rounded-lg text-txt-muted hover:text-rose-400 hover:bg-rose-500/10 transition"
                      aria-label={`Delete ${pl.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'favorites' ? (
        favorites.length === 0 ? (
          <div className="glass-panel rounded-3xl p-12 text-center text-sm text-txt-secondary">
            You haven&apos;t liked any songs yet. Tap the heart icon on any track to save it here.
          </div>
        ) : (
          <div className="glass-panel rounded-3xl p-3 sm:p-5 space-y-1">
            {favorites.map((song, idx) => (
              <SongRow
                key={song.id}
                song={song}
                index={idx}
                queueList={favorites}
                onAddToPlaylist={setPlaylistSong}
              />
            ))}
          </div>
        )
      ) : history.length === 0 ? (
        <div className="glass-panel rounded-3xl p-12 text-center text-sm text-txt-secondary">
          No listening history yet. Play a song to see it here.
        </div>
      ) : (
        <div className="glass-panel rounded-3xl p-3 sm:p-5 space-y-1">
          {history.map((song, idx) => (
            <SongRow
              key={`${song.id}-${idx}`}
              song={song}
              index={idx}
              queueList={history}
              onAddToPlaylist={setPlaylistSong}
            />
          ))}
        </div>
      )}

      <PlaylistAddModal song={playlistSong} onClose={() => setPlaylistSong(null)} />
    </div>
  )
}
