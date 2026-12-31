import React from 'react'
import { Heart, ListPlus, Lock, Pause, Play, Plus, Trash2 } from 'lucide-react'
import MediaImage from './MediaImage'
import { formatDuration, getArtistNames } from '../lib/format'
import { useAuthStore } from '../store/authStore'
import { usePlayerStore } from '../store/playerStore'

export default function SongRow({
  song,
  index,
  queueList = null,
  onAddToPlaylist = null,
  onRemove = null,
  showCover = true,
}) {
  const { user, favoriteIds, toggleFavorite } = useAuthStore()
  const { currentTrack, isPlaying, playTrack, togglePlay, addToQueue } = usePlayerStore()

  const isCurrent = currentTrack?.id === song.id
  const isFav = favoriteIds.includes(song.id)

  const handlePlay = () => {
    if (isCurrent) {
      togglePlay()
    } else {
      playTrack(song, queueList)
    }
  }

  return (
    <div
      className={`group flex items-center gap-3 sm:gap-4 px-3 py-2.5 rounded-xl border transition-all duration-200 ${
        isCurrent
          ? 'bg-accent-purple/15 border-accent-purple/35'
          : 'bg-white/[0.02] border-transparent hover:bg-white/[0.06] hover:border-white/10'
      }`}
    >
      <button
        type="button"
        onClick={handlePlay}
        className="w-8 h-8 flex items-center justify-center shrink-0 rounded-full text-txt-secondary hover:text-white transition"
        aria-label={isCurrent && isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
      >
        {isCurrent && isPlaying ? (
          <Pause className="w-4 h-4 text-accent-purple fill-accent-purple" />
        ) : !user ? (
          <>
            <span className="text-xs font-medium group-hover:hidden">{index !== undefined ? index + 1 : '♪'}</span>
            <Lock className="w-3.5 h-3.5 hidden group-hover:block text-accent-blue" />
          </>
        ) : (
          <>
            <span className={`text-xs font-medium group-hover:hidden ${isCurrent ? 'text-accent-purple' : ''}`}>
              {index !== undefined ? index + 1 : '♪'}
            </span>
            <Play className="w-4 h-4 hidden group-hover:block fill-white ml-0.5" />
          </>
        )}
      </button>

      {showCover && (
        <MediaImage
          driveFileId={song.cover_drive_file_id}
          alt={song.title}
          kind="song"
          rounded="rounded-lg"
          className="w-11 h-11 shrink-0"
        />
      )}

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={handlePlay}
          className={`block text-left text-sm font-medium truncate w-full transition ${
            isCurrent ? 'text-accent-purple' : 'text-txt-primary group-hover:text-white'
          }`}
        >
          {song.title}
        </button>
        <p className="text-xs text-txt-secondary truncate">
          {getArtistNames(song)}
          {song.album?.title ? ` · ${song.album.title}` : ''}
        </p>
      </div>

      <span className="hidden md:inline-flex text-[11px] px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-txt-secondary">
        {song.language}
      </span>

      <div className="flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={() => toggleFavorite(song.id)}
          className={`p-1.5 rounded-full transition ${
            isFav ? 'text-accent-pink' : 'text-txt-muted opacity-70 hover:opacity-100 hover:text-white'
          }`}
          aria-label={isFav ? 'Remove from favourites' : 'Add to favourites'}
        >
          <Heart className={`w-4 h-4 ${isFav ? 'fill-accent-pink' : ''}`} />
        </button>

        {user && (
          <button
            type="button"
            onClick={() => addToQueue(song)}
            className="hidden sm:inline-flex p-1.5 rounded-full text-txt-muted opacity-0 group-hover:opacity-100 hover:text-white transition"
            title="Add to queue"
            aria-label="Add to queue"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}

        {onAddToPlaylist && (
          <button
            type="button"
            onClick={() => onAddToPlaylist(song)}
            className="hidden sm:inline-flex p-1.5 rounded-full text-txt-muted opacity-0 group-hover:opacity-100 hover:text-white transition"
            title="Add to playlist"
            aria-label="Add to playlist"
          >
            <ListPlus className="w-4 h-4" />
          </button>
        )}

        {onRemove && (
          <button
            type="button"
            onClick={() => onRemove(song)}
            className="p-1.5 rounded-full text-txt-muted hover:text-rose-400 transition"
            title="Remove song"
            aria-label="Remove song"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}

        <span className="text-xs text-txt-secondary tabular-nums w-11 text-right">
          {song.duration ? formatDuration(song.duration) : '—'}
        </span>
      </div>
    </div>
  )
}
