import React from 'react'
import { Link } from 'react-router-dom'
import { Disc3 } from 'lucide-react'

export default function GenreCard({ genre }) {
  const accent = genre.color || '#8B5CF6'
  return (
    <Link
      to={`/explore?genre_id=${encodeURIComponent(genre.id)}`}
      className="group relative overflow-hidden rounded-2xl p-5 min-h-[112px] flex flex-col justify-between border border-white/10 transition-all duration-300 hover:-translate-y-1 hover:border-white/25"
      style={{
        background: `linear-gradient(135deg, ${accent}38 0%, rgba(16, 22, 37, 0.85) 100%)`,
      }}
    >
      <div
        className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full blur-2xl opacity-40 group-hover:opacity-70 transition-opacity"
        style={{ backgroundColor: accent }}
      />
      <div className="relative z-10 flex items-start justify-between">
        <h3 className="font-display text-lg font-bold text-white tracking-tight">
          {genre.name}
        </h3>
        <Disc3 className="w-5 h-5 text-white/40 group-hover:text-white/80 group-hover:rotate-45 transition-all duration-500" />
      </div>
      {genre.description && (
        <p className="relative z-10 text-xs text-white/65 line-clamp-2 mt-2">
          {genre.description}
        </p>
      )}
    </Link>
  )
}
