import React from 'react'
import { Link } from 'react-router-dom'
import { Play } from 'lucide-react'
import MediaImage from './MediaImage'
import { getArtistNames } from '../lib/format'

export default function AlbumCard({ album }) {
  return (
    <Link
      to={`/albums/${album.id}`}
      className="group glass-card rounded-2xl p-3 flex flex-col hover:-translate-y-1"
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-xl mb-3">
        <MediaImage
          driveFileId={album.cover_drive_file_id}
          alt={album.title}
          kind="album"
          className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        <span
          className="absolute bottom-3 right-3 w-11 h-11 rounded-full bg-gradient-to-br from-accent-purple to-accent-pink text-white flex items-center justify-center shadow-glow-purple translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300"
          aria-hidden="true"
        >
          <Play className="w-5 h-5 fill-white ml-0.5" />
        </span>
      </div>
      <h3 className="font-semibold text-sm text-txt-primary truncate group-hover:text-white transition-colors">
        {album.title}
      </h3>
      <p className="text-xs text-txt-secondary truncate mt-0.5">
        {getArtistNames(album)}
      </p>
      <div className="flex items-center gap-2 mt-2 text-[11px] text-txt-muted">
        <span>{album.language || 'Music'}</span>
        {album.release_date && (
          <>
            <span>•</span>
            <span>{String(album.release_date).slice(0, 4)}</span>
          </>
        )}
      </div>
    </Link>
  )
}
