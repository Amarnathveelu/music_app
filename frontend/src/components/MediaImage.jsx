import React, { useState } from 'react'
import { Disc3, Music2, User } from 'lucide-react'
import { getImageUrl } from '../lib/media'

export default function MediaImage({
  driveFileId,
  alt = 'Artwork',
  kind = 'album',
  className = '',
  rounded = 'rounded-xl',
}) {
  const [failed, setFailed] = useState(false)
  const src = getImageUrl(driveFileId)

  const Icon = kind === 'artist' ? User : kind === 'song' ? Music2 : Disc3

  if (!src || failed) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-accent-purple/25 via-bg-elevated to-accent-blue/20 ${rounded} ${className}`}
        aria-label={alt}
      >
        <Icon className="w-1/3 h-1/3 text-white/40" strokeWidth={1.5} />
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`object-cover ${rounded} ${className}`}
    />
  )
}
