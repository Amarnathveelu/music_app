import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Disc3, Music2, Search, Users } from 'lucide-react'
import { apiRequest } from '../lib/api'
import AlbumCard from '../components/AlbumCard'
import ArtistCard from '../components/ArtistCard'
import SongRow from '../components/SongRow'
import PlaylistAddModal from '../components/PlaylistAddModal'
import { CardSkeleton, RowSkeleton } from '../components/LoadingSkeleton'

const LANGUAGES = ['All', 'Tamil', 'English', 'Hindi', 'Other']
const TABS = [
  { id: 'songs', label: 'Songs', icon: Music2 },
  { id: 'albums', label: 'Albums', icon: Disc3 },
  { id: 'artists', label: 'Artists', icon: Users },
]

export default function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState(params.get('tab') || 'songs')
  const [query, setQuery] = useState(params.get('q') || '')
  const [debouncedQuery, setDebouncedQuery] = useState(params.get('q') || '')
  const [genreId, setGenreId] = useState(params.get('genre_id') || '')
  const [language, setLanguage] = useState(params.get('language') || 'All')
  const [sort, setSort] = useState(params.get('sort') || 'newest')

  const [genres, setGenres] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [playlistSong, setPlaylistSong] = useState(null)

  // Debounce search input for smooth API querying
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 280)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    apiRequest('/api/public/genres')
      .then((d) => setGenres(d.items || []))
      .catch(() => setGenres([]))
  }, [])

  useEffect(() => {
    const qs = new URLSearchParams()
    if (debouncedQuery) qs.set('q', debouncedQuery)
    if (genreId && tab !== 'artists') qs.set('genre_id', genreId)
    if (language && language !== 'All') qs.set('language', language)
    if (tab !== 'artists') qs.set('sort', sort)
    qs.set('limit', '48')

    setLoading(true)
    const endpoint =
      tab === 'albums'
        ? `/api/public/albums?${qs.toString()}`
        : tab === 'artists'
          ? `/api/public/artists?${qs.toString()}`
          : `/api/public/songs?${qs.toString()}`

    apiRequest(endpoint)
      .then((data) => setItems(data.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [tab, debouncedQuery, genreId, language, sort])

  const updateUrlTab = (nextTab) => {
    setTab(nextTab)
    const next = new URLSearchParams(params)
    next.set('tab', nextTab)
    setParams(next, { replace: true })
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
          Explore Music
        </h1>
        <p className="text-sm text-txt-secondary mt-1.5">
          Search across songs, albums, and artists. Sign in anytime to stream audio.
        </p>
      </div>

      {/* Search & Filters */}
      <div className="glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-txt-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search songs, albums, singers..."
              className="glass-input pl-11"
            />
          </div>

          {tab !== 'artists' && (
            <select
              value={genreId}
              onChange={(e) => setGenreId(e.target.value)}
              className="glass-input md:w-48"
              aria-label="Filter by genre"
            >
              <option value="" className="bg-bg-secondary">All Genres</option>
              {genres.map((g) => (
                <option key={g.id} value={g.id} className="bg-bg-secondary">
                  {g.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="glass-input md:w-40"
            aria-label="Filter by language"
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l} className="bg-bg-secondary">
                {l === 'All' ? 'All Languages' : l}
              </option>
            ))}
          </select>

          {tab !== 'artists' && (
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="glass-input md:w-40"
              aria-label="Sort results"
            >
              <option value="newest" className="bg-bg-secondary">Newest First</option>
              {tab === 'songs' && (
                <option value="popular" className="bg-bg-secondary">Most Popular</option>
              )}
              <option value="title" className="bg-bg-secondary">Title A–Z</option>
            </select>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => updateUrlTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition shrink-0 ${
                tab === id
                  ? 'bg-gradient-to-r from-accent-purple to-indigo-500 text-white shadow-glow-purple'
                  : 'bg-white/[0.05] text-txt-secondary hover:text-white hover:bg-white/[0.1]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        tab === 'songs' ? (
          <RowSkeleton count={8} />
        ) : (
          <CardSkeleton count={6} round={tab === 'artists'} />
        )
      ) : items.length === 0 ? (
        <div className="glass-panel rounded-3xl p-12 text-center">
          <p className="text-base font-medium text-white mb-1">No {tab} found</p>
          <p className="text-sm text-txt-secondary">
            Try adjusting your search or filter selections.
          </p>
        </div>
      ) : tab === 'songs' ? (
        <div className="glass-panel rounded-3xl p-3 sm:p-5 space-y-1">
          {items.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              queueList={items}
              onAddToPlaylist={setPlaylistSong}
            />
          ))}
        </div>
      ) : tab === 'albums' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
          {items.map((album) => (
            <AlbumCard key={album.id} album={album} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
          {items.map((artist) => (
            <ArtistCard key={artist.id} artist={artist} />
          ))}
        </div>
      )}

      <PlaylistAddModal song={playlistSong} onClose={() => setPlaylistSong(null)} />
    </div>
  )
}
