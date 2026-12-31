import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion } from 'framer-motion'
import { ArrowRight, Compass, Disc3, Headphones, Lock, Music2, Sparkles } from 'lucide-react'
import { apiRequest } from '../lib/api'
import { useAuthStore } from '../store/authStore'
import AlbumCard from '../components/AlbumCard'
import ArtistCard from '../components/ArtistCard'
import GenreCard from '../components/GenreCard'
import SongRow from '../components/SongRow'
import MediaImage from '../components/MediaImage'
import ScrollReveal from '../components/ScrollReveal'
import PlaylistAddModal from '../components/PlaylistAddModal'
import { CardSkeleton, RowSkeleton } from '../components/LoadingSkeleton'

gsap.registerPlugin(ScrollTrigger)

export default function HomePage() {
  const user = useAuthStore((s) => s.user)
  const heroRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [albums, setAlbums] = useState([])
  const [recentAlbums, setRecentAlbums] = useState([])
  const [trendingSongs, setTrendingSongs] = useState([])
  const [artists, setArtists] = useState([])
  const [genres, setGenres] = useState([])
  const [playlistSong, setPlaylistSong] = useState(null)

  useEffect(() => {
    let active = true
    Promise.allSettled([
      apiRequest('/api/public/albums?limit=6&sort=release'),
      apiRequest('/api/public/albums?limit=6&sort=newest'),
      apiRequest('/api/public/songs?limit=8&sort=popular'),
      apiRequest('/api/public/artists?limit=6&featured=true'),
      apiRequest('/api/public/genres'),
    ])
      .then(([alRes, recAlRes, songRes, artRes, genRes]) => {
        if (!active) return
        if (alRes.status === 'fulfilled') setAlbums(alRes.value.items || [])
        if (recAlRes.status === 'fulfilled') setRecentAlbums(recAlRes.value.items || [])
        if (songRes.status === 'fulfilled') setTrendingSongs(songRes.value.items || [])
        if (artRes.status === 'fulfilled') setArtists(artRes.value.items || [])
        if (genRes.status === 'fulfilled') setGenres(genRes.value.items || [])
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced || !heroRef.current) return

    const ctx = gsap.context(() => {
      gsap.to('.hero-parallax-orb', {
        y: -70,
        ease: 'none',
        scrollTrigger: {
          trigger: heroRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.8,
        },
      })
      gsap.to('.hero-float-card', {
        y: -14,
        duration: 3.4,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        stagger: 0.45,
      })
      gsap.to('.hero-disc-spin', {
        rotate: 360,
        duration: 28,
        ease: 'none',
        repeat: -1,
      })
    }, heroRef)

    return () => ctx.revert()
  }, [])

  const heroAlbum = albums[0] || recentAlbums[0]
  const sideSong = trendingSongs[0]
  const isCatalogueEmpty = !loading && albums.length === 0 && trendingSongs.length === 0 && artists.length === 0

  return (
    <div className="overflow-hidden">
      {/* HERO SECTION */}
      <section ref={heroRef} className="relative pt-12 pb-20 sm:pt-16 sm:pb-28">
        <div className="hero-parallax-orb absolute -top-24 left-1/4 w-[420px] h-[420px] rounded-full bg-accent-purple/20 blur-[110px] pointer-events-none" />
        <div className="hero-parallax-orb absolute top-16 right-10 w-[340px] h-[340px] rounded-full bg-accent-blue/15 blur-[100px] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-7 space-y-6"
            >
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
                Discover Music.
                <br />
                <span className="text-txt-secondary font-semibold">Feel Every Beat.</span>
              </h1>
              <p className="text-base sm:text-lg text-txt-secondary max-w-xl leading-relaxed">
                Explore your favourite artists, discover new albums and experience music like never before — with private, high-fidelity audio streaming built for registered members.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link to="/explore" className="btn-primary px-7 py-3 text-sm">
                  <Compass className="w-4 h-4" />
                  Explore Music
                </Link>
                {user ? (
                  <Link to="/library" className="btn-glass px-7 py-3 text-sm">
                    <Headphones className="w-4 h-4 text-accent-blue" />
                    Open Your Library
                  </Link>
                ) : (
                  <Link to="/register" className="btn-glass px-7 py-3 text-sm">
                    <Sparkles className="w-4 h-4 text-accent-pink" />
                    Create Free Account
                  </Link>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-6 pt-4 text-xs text-txt-secondary">
                <div className="flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-accent-blue" />
                  <span>Private Google Drive Streaming</span>
                </div>
                <div className="flex items-center gap-2">
                  <Disc3 className="w-3.5 h-3.5 text-accent-purple" />
                  <span>Lossless-Ready HTTP Range Seek</span>
                </div>
              </div>
            </motion.div>

            {/* 3D Floating Hero Artwork */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.75, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-5 relative flex items-center justify-center min-h-[340px] sm:min-h-[400px]"
              style={{ perspective: '1000px' }}
            >
              {/* Rotating decorative ring */}
              <div className="hero-disc-spin absolute w-72 h-72 sm:w-80 sm:h-80 rounded-full border border-dashed border-white/15 pointer-events-none" />

              {/* Primary floating album card */}
              <div
                className="hero-float-card relative z-20 glass-panel rounded-3xl p-4 w-64 sm:w-72"
                style={{ transform: 'rotateY(-8deg) rotateX(4deg)' }}
              >
                <div className="aspect-square rounded-2xl overflow-hidden mb-3">
                  <MediaImage
                    driveFileId={heroAlbum?.cover_drive_file_id}
                    alt={heroAlbum?.title || 'Featured Album'}
                    kind="album"
                    className="w-full h-full"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {heroAlbum?.title || 'Curated Soundscapes'}
                    </p>
                    <p className="text-xs text-txt-secondary truncate">
                      {heroAlbum?.language || 'Multi-Language Catalogue'}
                    </p>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                    <Music2 className="w-4 h-4 text-accent-purple" />
                  </span>
                </div>
              </div>

              {/* Secondary floating glass chip */}
              <div className="hero-float-card absolute -bottom-2 left-2 sm:left-0 z-30 glass-panel rounded-2xl px-4 py-3 flex items-center gap-3 max-w-[220px]">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-blue/30 to-accent-purple/30 flex items-center justify-center shrink-0">
                  <Headphones className="w-5 h-5 text-accent-blue" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {sideSong?.title || 'Members Stream Live'}
                  </p>
                  <p className="text-[11px] text-txt-secondary truncate">
                    {sideSong ? `${sideSong.language} · Track` : '206 Partial Content'}
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        {isCatalogueEmpty && (
          <div className="glass-panel rounded-3xl p-8 sm:p-10 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
              <Disc3 className="w-7 h-7 text-accent-purple" />
            </div>
            <h2 className="font-display text-xl font-bold text-white mb-2">
              Your Music Catalogue Is Ready to Be Populated
            </h2>
            <p className="text-sm text-txt-secondary max-w-lg mx-auto mb-5">
              Connect MongoDB Atlas and Google Drive, then sign in to the Admin Dashboard to upload your first artists, albums, genres, and audio tracks.
            </p>
            <Link to="/admin/login" className="btn-glass text-xs">
              Open Admin Console
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {/* Featured Albums */}
        {(loading || albums.length > 0) && (
          <ScrollReveal>
            <section>
              <div className="flex items-end justify-between mb-6 gap-4">
                <div>
                  <h2 className="section-title">Featured Albums</h2>
                  <p className="text-sm text-txt-secondary mt-1">Hand-picked collections from across the catalogue.</p>
                </div>
                <Link to="/explore" className="inline-flex items-center gap-1.5 text-sm text-accent-blue hover:text-white transition shrink-0">
                  View all <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              {loading ? (
                <CardSkeleton count={6} />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
                  {albums.map((album) => (
                    <AlbumCard key={album.id} album={album} />
                  ))}
                </div>
              )}
            </section>
          </ScrollReveal>
        )}

        {/* Trending Songs */}
        {(loading || trendingSongs.length > 0) && (
          <ScrollReveal>
            <section>
              <div className="flex items-end justify-between mb-6 gap-4">
                <div>
                  <h2 className="section-title">Trending Songs</h2>
                  <p className="text-sm text-txt-secondary mt-1">Most played tracks right now.</p>
                </div>
                <Link to="/explore?sort=popular" className="inline-flex items-center gap-1.5 text-sm text-accent-blue hover:text-white transition shrink-0">
                  See all <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              {loading ? (
                <RowSkeleton count={5} />
              ) : (
                <div className="glass-panel rounded-3xl p-3 sm:p-5 space-y-1">
                  {trendingSongs.map((song, idx) => (
                    <SongRow
                      key={song.id}
                      song={song}
                      index={idx}
                      queueList={trendingSongs}
                      onAddToPlaylist={setPlaylistSong}
                    />
                  ))}
                </div>
              )}
            </section>
          </ScrollReveal>
        )}

        {/* Popular Singers */}
        {(loading || artists.length > 0) && (
          <ScrollReveal>
            <section>
              <div className="flex items-end justify-between mb-6 gap-4">
                <div>
                  <h2 className="section-title">Popular Singers</h2>
                  <p className="text-sm text-txt-secondary mt-1">Voices defining our featured catalogue.</p>
                </div>
                <Link to="/explore?tab=artists" className="inline-flex items-center gap-1.5 text-sm text-accent-blue hover:text-white transition shrink-0">
                  All artists <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              {loading ? (
                <CardSkeleton count={6} round />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
                  {artists.map((artist) => (
                    <ArtistCard key={artist.id} artist={artist} />
                  ))}
                </div>
              )}
            </section>
          </ScrollReveal>
        )}

        {/* Recently Added Albums */}
        {!loading && recentAlbums.length > 0 && (
          <ScrollReveal>
            <section>
              <div className="flex items-end justify-between mb-6 gap-4">
                <div>
                  <h2 className="section-title">Recently Added</h2>
                  <p className="text-sm text-txt-secondary mt-1">Fresh albums added to Auralis.</p>
                </div>
                <Link to="/explore?sort=newest" className="inline-flex items-center gap-1.5 text-sm text-accent-blue hover:text-white transition shrink-0">
                  Explore <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
                {recentAlbums.map((album) => (
                  <div key={album.id} className="w-48 sm:w-52 shrink-0">
                    <AlbumCard album={album} />
                  </div>
                ))}
              </div>
            </section>
          </ScrollReveal>
        )}

        {/* Explore Genres */}
        {(loading || genres.length > 0) && (
          <ScrollReveal>
            <section>
              <div className="mb-6">
                <h2 className="section-title">Explore Genres</h2>
                <p className="text-sm text-txt-secondary mt-1">Browse music by mood and sonic style.</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {genres.map((genre) => (
                  <GenreCard key={genre.id} genre={genre} />
                ))}
              </div>
            </section>
          </ScrollReveal>
        )}

        {/* Discovery CTA */}
        <ScrollReveal>
          <section className="relative overflow-hidden glass-panel rounded-3xl p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-3">
                Ready to listen without limits?
              </h2>
              <p className="text-sm sm:text-base text-txt-secondary leading-relaxed">
                Public visitors can explore every album, artist profile, and song detail. Create a free account to unlock full audio streaming, personal playlists, favourites, and listening history.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              {user ? (
                <Link to="/library" className="btn-primary px-7 py-3">
                  Go to Library
                </Link>
              ) : (
                <Link to="/register" className="btn-primary px-7 py-3">
                  Create Free Account
                </Link>
              )}
              <Link to="/explore" className="btn-glass px-7 py-3">
                Browse Catalogue
              </Link>
            </div>
          </section>
        </ScrollReveal>
      </div>

      <PlaylistAddModal song={playlistSong} onClose={() => setPlaylistSong(null)} />
    </div>
  )
}
