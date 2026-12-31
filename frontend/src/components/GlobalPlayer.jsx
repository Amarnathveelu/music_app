import React from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ChevronDown,
  ChevronUp,
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import MediaImage from './MediaImage'
import { formatDuration, getArtistNames } from '../lib/format'
import { useAuthStore } from '../store/authStore'
import { usePlayerStore } from '../store/playerStore'

export default function GlobalPlayer() {
  const {
    currentTrack,
    queue,
    queueIndex,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeat,
    isExpanded,
    showQueue,
    togglePlay,
    playNext,
    playPrevious,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    playTrack,
    removeFromQueue,
    setExpanded,
    toggleQueue,
  } = usePlayerStore()

  const { favoriteIds, toggleFavorite } = useAuthStore()

  if (!currentTrack) return null

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0
  const isFav = favoriteIds.includes(currentTrack.id)
  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat

  return (
    <>
      {/* Queue Drawer */}
      <AnimatePresence>
        {showQueue && (
          <motion.aside
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ duration: 0.24 }}
            className="fixed bottom-24 right-4 z-[70] w-80 max-w-[calc(100vw-2rem)] max-h-[60vh] glass-panel rounded-3xl p-4 flex flex-col"
          >
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2">
                <ListMusic className="w-4 h-4 text-accent-purple" />
                <h3 className="text-sm font-semibold text-white">Up Next ({queue.length})</h3>
              </div>
              <button
                type="button"
                onClick={toggleQueue}
                className="p-1.5 rounded-full text-txt-secondary hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-1.5 pr-1">
              {queue.map((track, idx) => {
                const active = idx === queueIndex
                return (
                  <div
                    key={`${track.id}-${idx}`}
                    className={`flex items-center gap-2.5 p-2 rounded-xl transition ${
                      active ? 'bg-accent-purple/20 border border-accent-purple/35' : 'hover:bg-white/5'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => playTrack(track)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <MediaImage
                        driveFileId={track.cover_drive_file_id}
                        alt={track.title}
                        kind="song"
                        rounded="rounded-lg"
                        className="w-9 h-9 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className={`text-xs font-medium truncate ${active ? 'text-accent-purple' : 'text-white'}`}>
                          {track.title}
                        </p>
                        <p className="text-[11px] text-txt-secondary truncate">{getArtistNames(track)}</p>
                      </div>
                    </button>
                    {!active && (
                      <button
                        type="button"
                        onClick={() => removeFromQueue(idx)}
                        className="p-1 text-txt-muted hover:text-rose-400"
                        aria-label="Remove from queue"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Expandable Full-Screen Mobile Player */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[80] bg-bg-primary/95 backdrop-blur-2xl flex flex-col p-6 md:hidden overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-6">
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="p-2 rounded-full bg-white/10 text-white"
                aria-label="Collapse player"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
              <span className="text-xs uppercase tracking-widest text-txt-secondary font-medium">
                Now Playing
              </span>
              <button
                type="button"
                onClick={toggleQueue}
                className="p-2 rounded-full bg-white/10 text-white"
                aria-label="Toggle queue"
              >
                <ListMusic className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center gap-6">
              <MediaImage
                driveFileId={currentTrack.cover_drive_file_id}
                alt={currentTrack.title}
                kind="song"
                rounded="rounded-3xl"
                className="w-64 h-64 sm:w-80 sm:h-80 shadow-glass"
              />
              <div className="text-center w-full max-w-sm">
                <h2 className="font-display text-2xl font-bold text-white truncate">
                  {currentTrack.title}
                </h2>
                <p className="text-sm text-txt-secondary truncate mt-1">
                  {getArtistNames(currentTrack)}
                </p>
              </div>

              <div className="w-full max-w-sm">
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.5}
                  value={currentTime}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="audio-slider w-full"
                  style={{
                    background: `linear-gradient(to right, #8B5CF6 ${progress}%, rgba(255,255,255,0.16) ${progress}%)`,
                  }}
                />
                <div className="flex justify-between text-xs text-txt-secondary mt-1.5 tabular-nums">
                  <span>{formatDuration(currentTime)}</span>
                  <span>{formatDuration(duration)}</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-6">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  className={shuffle ? 'text-accent-purple' : 'text-txt-secondary'}
                  aria-label="Shuffle"
                >
                  <Shuffle className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={playPrevious}
                  className="text-white p-2"
                  aria-label="Previous"
                >
                  <SkipBack className="w-6 h-6 fill-white" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="w-16 h-16 rounded-full bg-gradient-to-br from-accent-purple to-accent-pink text-white flex items-center justify-center shadow-glow-purple"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                >
                  {isLoading ? (
                    <Loader2 className="w-7 h-7 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-7 h-7 fill-white" />
                  ) : (
                    <Play className="w-7 h-7 fill-white ml-1" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => playNext(false)}
                  className="text-white p-2"
                  aria-label="Next"
                >
                  <SkipForward className="w-6 h-6 fill-white" />
                </button>
                <button
                  type="button"
                  onClick={cycleRepeat}
                  className={repeat !== 'off' ? 'text-accent-purple' : 'text-txt-secondary'}
                  aria-label="Repeat"
                >
                  <RepeatIcon className="w-5 h-5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Persistent Floating Bottom Glass Player */}
      <div className="fixed bottom-0 inset-x-0 z-[65] px-2 pb-2 sm:px-4 sm:pb-3 pointer-events-none">
        <div className="max-w-7xl mx-auto glass-panel rounded-2xl px-3 py-2.5 sm:px-5 sm:py-3 pointer-events-auto">
          <div className="flex items-center justify-between gap-3">
            {/* Track Info */}
            <div className="flex items-center gap-3 min-w-0 flex-1 md:flex-none md:w-[280px]">
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="relative shrink-0 md:pointer-events-none"
                aria-label="Expand player"
              >
                <MediaImage
                  driveFileId={currentTrack.cover_drive_file_id}
                  alt={currentTrack.title}
                  kind="song"
                  rounded="rounded-xl"
                  className="w-11 h-11 sm:w-12 sm:h-12"
                />
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate">{currentTrack.title}</p>
                <p className="text-xs text-txt-secondary truncate">{getArtistNames(currentTrack)}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleFavorite(currentTrack.id)}
                className={`hidden sm:inline-flex p-1.5 rounded-full transition ${
                  isFav ? 'text-accent-pink' : 'text-txt-muted hover:text-white'
                }`}
                aria-label="Toggle favourite"
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-accent-pink' : ''}`} />
              </button>
            </div>

            {/* Center Transport Controls & Seekbar (Desktop) */}
            <div className="hidden md:flex flex-col items-center gap-1.5 flex-1 max-w-xl">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  className={`p-1.5 rounded-full transition ${
                    shuffle ? 'text-accent-purple' : 'text-txt-secondary hover:text-white'
                  }`}
                  aria-label="Shuffle"
                >
                  <Shuffle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={playPrevious}
                  className="p-1.5 text-txt-secondary hover:text-white transition"
                  aria-label="Previous track"
                >
                  <SkipBack className="w-4 h-4 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="w-10 h-10 rounded-full bg-white text-bg-primary flex items-center justify-center hover:scale-105 transition shadow-lg"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-4 h-4 fill-bg-primary" />
                  ) : (
                    <Play className="w-4 h-4 fill-bg-primary ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => playNext(false)}
                  className="p-1.5 text-txt-secondary hover:text-white transition"
                  aria-label="Next track"
                >
                  <SkipForward className="w-4 h-4 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={cycleRepeat}
                  className={`p-1.5 rounded-full transition ${
                    repeat !== 'off' ? 'text-accent-purple' : 'text-txt-secondary hover:text-white'
                  }`}
                  aria-label="Repeat"
                >
                  <RepeatIcon className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2.5 w-full">
                <span className="text-[11px] text-txt-secondary tabular-nums w-9 text-right">
                  {formatDuration(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.5}
                  value={currentTime}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="audio-slider flex-1"
                  aria-label="Seek track"
                  style={{
                    background: `linear-gradient(to right, #8B5CF6 ${progress}%, rgba(255,255,255,0.16) ${progress}%)`,
                  }}
                />
                <span className="text-[11px] text-txt-secondary tabular-nums w-9">
                  {formatDuration(duration)}
                </span>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2 md:w-[220px] justify-end">
              <button
                type="button"
                onClick={toggleQueue}
                className={`hidden md:inline-flex p-2 rounded-full transition ${
                  showQueue ? 'text-accent-purple bg-white/10' : 'text-txt-secondary hover:text-white'
                }`}
                aria-label="Toggle queue"
              >
                <ListMusic className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="hidden md:inline-flex p-2 text-txt-secondary hover:text-white transition"
                aria-label={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="audio-slider hidden md:block w-24"
                aria-label="Volume"
                style={{
                  background: `linear-gradient(to right, #38BDF8 ${(isMuted ? 0 : volume) * 100}%, rgba(255,255,255,0.16) ${(isMuted ? 0 : volume) * 100}%)`,
                }}
              />

              {/* Mobile Compact Controls */}
              <button
                type="button"
                onClick={togglePlay}
                className="md:hidden w-9 h-9 rounded-full bg-white text-bg-primary flex items-center justify-center"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-4 h-4 fill-bg-primary" />
                ) : (
                  <Play className="w-4 h-4 fill-bg-primary ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="md:hidden p-1.5 text-txt-secondary hover:text-white"
                aria-label="Open full player"
              >
                <ChevronUp className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Mobile mini progress strip */}
          <div className="md:hidden mt-2 h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-accent-purple to-accent-pink transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
    </>
  )
}
