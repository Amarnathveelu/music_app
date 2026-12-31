import React from 'react'

export function CardSkeleton({ count = 6, round = false }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 sm:gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass-card rounded-2xl p-3 animate-pulse">
          <div className={`aspect-square w-full bg-white/10 ${round ? 'rounded-full' : 'rounded-xl'}`} />
          <div className="h-3.5 w-3/4 bg-white/10 rounded mt-3" />
          <div className="h-3 w-1/2 bg-white/5 rounded mt-2" />
        </div>
      ))}
    </div>
  )
}

export function RowSkeleton({ count = 5 }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass-card rounded-xl p-3 flex items-center gap-4 animate-pulse">
          <div className="w-11 h-11 rounded-lg bg-white/10 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-1/3 bg-white/10 rounded" />
            <div className="h-3 w-1/5 bg-white/5 rounded" />
          </div>
          <div className="h-3 w-10 bg-white/10 rounded" />
        </div>
      ))}
    </div>
  )
}
