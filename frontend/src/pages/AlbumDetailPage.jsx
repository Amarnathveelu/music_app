import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Calendar, Disc3, Globe2, Lock, Play } from 'lucide-react'
import { apiRequest } from '../lib/api'
import { formatDate, formatDuration, getArtistNames } from '../lib/format'
import { useAuthStore } from '../store/authStore'
import { usePlayerStore } from '../store/playerStore'
import MediaImage from '../components/MediaImage'
import SongRow from '../components/SongRow'
import PlaylistAddModal from '../components/PlaylistAddModal'

export default function AlbumDetailPage() {
  const { albumId } = useParams()
  const user = useAuthStore((s) => s.user)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const [album, setAlbum] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [playlistSong, setPlaylistSong] = useState(null)

  useEffect(() => {
    setLoading(true)
    setError(null)
    apiRequest(`/api/public/albums/${albumId}`)
      .then((d) => setAlbum(d))
      .catch((e) => setError(e.message || 'Album not found'))
      .finally(() => setLoading(false))
  }, [albumId])

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="glass-panel rounded-3xl p-8 h-64 animate-pulse" />
      </div>
    )
  }

  if (error || !album) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-white mb-2">Album Unavailable</h1>
        <p className="text-sm text-txt-secondary mb-6">{error || 'This album could not be found.'}</p>
        <Link to="/explore?tab=albums" className="btn-glass">
          <ArrowLeft className="w-4 h-4" />
          Back to Albums
        </Link>
      </div>
    )
  }

  const tracks = album.tracks || []
  const totalDuration = tracks.reduce((acc, t) => acc + (Number(t.duration) || 0), 0)

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Link to="/explore?tab=albums" className="inline-flex items-center gap-2 text-sm text-txt-secondary hover:text-white transition">
        <ArrowLeft className="w-4 h-4" />
        Back to Explore
      </Link>

      {/* Album Hero Panel */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row gap-8 items-start md:items-end">
        <MediaImage
          driveFileId={album.cover_drive_file_id}
          alt={album.title}
          kind="album"
          rounded="rounded-2xl"
          className="w-48 h-48 sm:w-56 sm:h-56 shrink-0 shadow-glass"
        />

        <div className="flex-1 min-w-0 space-y-3">
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-accent-blue font-semibold">
            <Disc3 className="w-3.5 h-3.5" />
            Album
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            {album.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-txt-secondary">
            <span className="font-medium text-white">{getArtistNames(album)}</span>
            {album.release_date && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {formatDate(album.release_date)}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Globe2 className="w-3.5 h-3.5" />
              {album.language}
            </span>
            <span>{tracks.length} tracks</span>
            {totalDuration > 0 && <span>{formatDuration(totalDuration)}</span>}
          </div>
          {album.description && (
            <p className="text-sm text-txt-secondary max-w-2xl leading-relaxed pt-1">
              {album.description}
            </p>
          )}
          <div className="flex flex-wrap gap-3 pt-3">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => tracks.length > 0 && playTrack(tracks[0], tracks)}
              className="btn-primary"
            >
              {user ? <Play className="w-4 h-4 fill-white" /> : <Lock className="w-4 h-4" />}
              {user ? 'Play Album' : 'Sign In to Play'}
            </button>
          </div>
        </div>
      </section>

      {/* Tracklist */}
      <section className="glass-panel rounded-3xl p-4 sm:p-6">
        <h2 className="font-display text-xl font-bold text-white mb-4 px-2">Tracklist</h2>
        {tracks.length === 0 ? (
          <p className="text-sm text-txt-secondary px-2 py-6">No tracks have been added to this album yet.</p>
        ) : (
          <div className="space-y-1">
            {tracks.map((song, idx) => (
              <SongRow
                key={song.id}
                song={song}
                index={idx}
                queueList={tracks}
                onAddToPlaylist={setPlaylistSong}
                showCover={false}
              />
            ))}
          </div>
        )}
      </section>

      <PlaylistAddModal song={playlistSong} onClose={() => setPlaylistSong(null)} />
    </div>
  )
}
