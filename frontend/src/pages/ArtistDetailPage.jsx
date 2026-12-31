import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Globe2, Sparkles } from 'lucide-react'
import { apiRequest } from '../lib/api'
import MediaImage from '../components/MediaImage'
import AlbumCard from '../components/AlbumCard'
import ArtistCard from '../components/ArtistCard'
import SongRow from '../components/SongRow'
import PlaylistAddModal from '../components/PlaylistAddModal'

export default function ArtistDetailPage() {
  const { artistId } = useParams()
  const [artist, setArtist] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [playlistSong, setPlaylistSong] = useState(null)

  useEffect(() => {
    setLoading(true)
    setError(null)
    apiRequest(`/api/public/artists/${artistId}`)
      .then((d) => setArtist(d))
      .catch((e) => setError(e.message || 'Artist not found'))
      .finally(() => setLoading(false))
  }, [artistId])

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="glass-panel rounded-3xl p-8 h-72 animate-pulse" />
      </div>
    )
  }

  if (error || !artist) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-white mb-2">Artist Unavailable</h1>
        <p className="text-sm text-txt-secondary mb-6">{error || 'This artist profile could not be found.'}</p>
        <Link to="/explore?tab=artists" className="btn-glass">
          <ArrowLeft className="w-4 h-4" />
          Back to Artists
        </Link>
      </div>
    )
  }

  const popularSongs = artist.popular_songs || []
  const albums = artist.albums || []
  const related = artist.related_artists || []

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      <Link to="/explore?tab=artists" className="inline-flex items-center gap-2 text-sm text-txt-secondary hover:text-white transition">
        <ArrowLeft className="w-4 h-4" />
        Back to Artists
      </Link>

      {/* Artist Hero */}
      <section className="relative overflow-hidden glass-panel rounded-3xl p-6 sm:p-10 flex flex-col md:flex-row gap-8 items-center md:items-end">
        <div className="w-44 h-44 sm:w-52 sm:h-52 rounded-full p-1 bg-gradient-to-br from-accent-purple/50 to-accent-blue/40 shrink-0 shadow-glass">
          <MediaImage
            driveFileId={artist.profile_image_drive_id}
            alt={artist.name}
            kind="artist"
            rounded="rounded-full"
            className="w-full h-full"
          />
        </div>

        <div className="flex-1 text-center md:text-left space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs text-accent-blue">
            <Sparkles className="w-3.5 h-3.5" />
            {artist.is_featured ? 'Featured Artist' : 'Artist Profile'}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            {artist.name}
          </h1>
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs text-txt-secondary">
            {artist.languages?.length > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10">
                <Globe2 className="w-3.5 h-3.5" />
                {artist.languages.join(', ')}
              </span>
            )}
            {artist.genres?.map((g) => (
              <span key={g} className="px-3 py-1 rounded-full bg-accent-purple/15 border border-accent-purple/30 text-purple-200">
                {g}
              </span>
            ))}
          </div>
          {artist.bio && (
            <p className="text-sm text-txt-secondary max-w-2xl leading-relaxed pt-2">
              {artist.bio}
            </p>
          )}
        </div>
      </section>

      {/* Popular Songs */}
      {popularSongs.length > 0 && (
        <section>
          <h2 className="section-title mb-4">Popular Songs</h2>
          <div className="glass-panel rounded-3xl p-3 sm:p-5 space-y-1">
            {popularSongs.map((song, idx) => (
              <SongRow
                key={song.id}
                song={song}
                index={idx}
                queueList={popularSongs}
                onAddToPlaylist={setPlaylistSong}
              />
            ))}
          </div>
        </section>
      )}

      {/* Albums */}
      {albums.length > 0 && (
        <section>
          <h2 className="section-title mb-4">Albums</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </section>
      )}

      {/* Related Artists */}
      {related.length > 0 && (
        <section>
          <h2 className="section-title mb-4">Related Artists</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
            {related.map((r) => (
              <ArtistCard key={r.id} artist={r} />
            ))}
          </div>
        </section>
      )}

      <PlaylistAddModal song={playlistSong} onClose={() => setPlaylistSong(null)} />
    </div>
  )
}
