import React from 'react'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import MediaImage from './MediaImage'

export default function ArtistCard({ artist }) {
  return (
    <Link
      to={`/artists/${artist.id}`}
      className="group glass-card rounded-2xl p-4 flex flex-col items-center text-center hover:-translate-y-1"
    >
      <div className="relative w-full aspect-square max-w-[160px] mb-3 rounded-full p-1 bg-gradient-to-br from-white/15 to-white/5 group-hover:from-accent-purple/50 group-hover:to-accent-blue/40 transition-colors duration-300">
        <MediaImage
          driveFileId={artist.profile_image_drive_id}
          alt={artist.name}
          kind="artist"
          rounded="rounded-full"
          className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-105"
        />
        {artist.is_featured && (
          <span
            className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-bg-secondary border border-white/15 flex items-center justify-center"
            title="Featured Artist"
          >
            <Sparkles className="w-3.5 h-3.5 text-accent-blue" />
          </span>
        )}
      </div>
      <h3 className="font-semibold text-sm text-txt-primary truncate w-full group-hover:text-white">
        {artist.name}
      </h3>
      <p className="text-xs text-txt-secondary truncate w-full mt-0.5">
        {(artist.languages && artist.languages.join(' · ')) || 'Artist'}
      </p>
    </Link>
  )
}
